// Reads uploaded documents (PDF, text, image via OCR) and pulls out invoice fields.

const fs = require('fs');

const GSTIN_RE = /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g;
const num = (s) => (s == null ? null : parseFloat(String(s).replace(/[,\s₹]|Rs\.?|INR/gi, '')));
const money = '(?:Rs\\.?|INR|₹)?\\s*([\\d,]+(?:\\.\\d{1,2})?)';

async function readPdf(buffer) {
  const warn = console.log;
  console.log = () => {}; // pdfjs prints harmless canvas polyfill notices on load
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
  console.log = warn;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), useSystemFonts: true, disableFontFace: true, verbosity: 0 }).promise;
  let out = '';
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent();
    let lastY = null;
    for (const it of content.items) {
      const y = Math.round(it.transform[5]);
      if (lastY !== null && Math.abs(y - lastY) > 2) out += '\n';
      else if (lastY !== null) out += ' ';
      out += it.str;
      lastY = y;
    }
    out += '\n';
  }
  return out;
}

async function readText(filePath, mimeType, originalName = '') {
  const lower = originalName.toLowerCase();
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    return readPdf(fs.readFileSync(filePath));
  }
  if (mimeType.startsWith('image/')) {
    try {
      const { recognize } = require('tesseract.js');
      const { data } = await recognize(filePath, 'eng');
      return data.text || '';
    } catch {
      return '';
    }
  }
  return fs.readFileSync(filePath, 'utf8');
}

function grab(text, patterns) {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) return m[1].trim();
  }
  return null;
}

function parseInvoice(text) {
  const t = text.replace(/\r/g, '');
  const gstins = [...new Set(t.match(GSTIN_RE) || [])];

  const invoiceNo = grab(t, [/invoice\s*(?:no\.?|number|#)\s*[:\-]?\s*([A-Z0-9\/\-]+)/i, /bill\s*(?:no\.?|number)\s*[:\-]?\s*([A-Z0-9\/\-]+)/i]);
  const date = grab(t, [/(?:invoice\s*)?date\s*[:\-]?\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|\d{4}-\d{2}-\d{2})/i]);
  const vendor = grab(t, [/(?:from|seller|supplier|vendor|sold by)\s*[:\-]\s*([^\n]+)/i]) || (t.split('\n').map((l) => l.trim()).find((l) => l.length > 2 && !/invoice/i.test(l)) || null);
  const buyer = grab(t, [/(?:bill(?:ed)? to|buyer|customer|ship to)\s*[:\-]\s*([^\n]+)/i]);
  const hsn = grab(t, [/(?:hsn|sac)(?:\s*code)?\s*[:\-]?\s*(\d{4,8})/i]);
  const rate = grab(t, [/(?<![A-Za-z])(?:gst|igst)\s*(?:rate)?\s*@?\s*[:\-]?\s*(\d{1,2}(?:\.\d+)?)\s*%/i, /(\d{1,2}(?:\.\d+)?)\s*%\s*gst/i]);

  const taxable = num(grab(t, [new RegExp(`(?:taxable\\s*(?:value|amount)|sub\\s*total|net amount)\\s*[:\\-]?\\s*${money}`, 'i')]));
  const cgst = num(grab(t, [new RegExp(`cgst[^\\n\\d]*(?:\\d+(?:\\.\\d+)?\\s*%)?[^\\n\\d]*${money}`, 'i')]));
  const sgst = num(grab(t, [new RegExp(`sgst[^\\n\\d]*(?:\\d+(?:\\.\\d+)?\\s*%)?[^\\n\\d]*${money}`, 'i')]));
  const igst = num(grab(t, [new RegExp(`igst[^\\n\\d]*(?:\\d+(?:\\.\\d+)?\\s*%)?[^\\n\\d]*${money}`, 'i')]));
  const total = num(grab(t, [new RegExp(`(?:grand\\s*total|total\\s*(?:invoice\\s*)?(?:value|amount)|invoice\\s*total|amount\\s*payable|total)\\s*[:\\-]?\\s*${money}`, 'i')]));

  return {
    invoiceNumber: invoiceNo,
    invoiceDate: date,
    vendorName: vendor,
    vendorGstin: gstins[0] || null,
    buyerName: buyer,
    buyerGstin: gstins[1] || null,
    hsnSac: hsn,
    gstRate: rate ? Number(rate) : null,
    taxableValue: taxable,
    cgst,
    sgst,
    igst,
    totalAmount: total,
  };
}

function gstinChecksumOk(g) {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = chars.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(v / 36) + (v % 36);
  }
  return chars[(36 - (sum % 36)) % 36] === g[14];
}

function validate(f) {
  const w = [];
  if (!f.invoiceNumber) w.push('Invoice number not found.');
  if (!f.vendorGstin) w.push('Supplier GSTIN not found - input tax credit cannot be claimed without it.');
  else if (!gstinChecksumOk(f.vendorGstin)) w.push(`Supplier GSTIN ${f.vendorGstin} fails the checksum - please verify on the GST portal.`);
  if (f.taxableValue != null && f.totalAmount != null) {
    const tax = (f.cgst || 0) + (f.sgst || 0) + (f.igst || 0);
    if (Math.abs(f.taxableValue + tax - f.totalAmount) > 1) {
      w.push(`Total (${f.totalAmount}) does not equal taxable value plus taxes (${(f.taxableValue + tax).toFixed(2)}).`);
    }
    if (f.gstRate && Math.abs((f.taxableValue * f.gstRate) / 100 - tax) > 1) {
      w.push(`Tax charged does not match the ${f.gstRate}% rate on the taxable value.`);
    }
  }
  if ((f.cgst || f.sgst) && f.igst) w.push('Both CGST/SGST and IGST are charged - only one set should apply.');
  if (f.vendorGstin && f.buyerGstin && f.vendorGstin.slice(0, 2) === f.buyerGstin.slice(0, 2) && f.igst) {
    w.push('Supplier and buyer are in the same state but IGST is charged - CGST + SGST should apply.');
  }
  return w;
}

function parseBankStatement(text) {
  const t = text.replace(/\r/g, '');
  const bankName = grab(t, [/(?:bank\s*name|bank)\s*[:\-]\s*([^\n]+)/i]) || (t.split('\n').map((l) => l.trim()).find((l) => /bank/i.test(l)) || null);
  const accountNumber = grab(t, [/(?:account\s*(?:no\.?|number)|a\/c\s*no\.?)\s*[:\-]?\s*([X*\d\-]{6,22})/i]);
  const ifsc = grab(t, [/ifsc(?:\s*code)?\s*[:\-]?\s*([A-Z]{4}0[A-Z0-9]{6})/i]);
  const statementPeriod = grab(t, [/(?:statement\s*period|period|from)\s*[:\-]\s*([^\n]+)/i]);
  const openingBalance = num(grab(t, [new RegExp(`opening\\s*balance\\s*[:\\-]?\\s*${money}`, 'i')]));
  const totalCredits = num(grab(t, [new RegExp(`(?:total\\s*credits?|deposits?)\\s*[:\\-]?\\s*${money}`, 'i')]));
  const totalDebits = num(grab(t, [new RegExp(`(?:total\\s*debits?|withdrawals?)\\s*[:\\-]?\\s*${money}`, 'i')]));
  const closingBalance = num(grab(t, [new RegExp(`closing\\s*balance\\s*[:\\-]?\\s*${money}`, 'i')]));

  return { bankName, accountNumber, ifsc, statementPeriod, openingBalance, totalCredits, totalDebits, closingBalance };
}

function validateBankStatement(f) {
  const w = [];
  if (!f.accountNumber) w.push('Account number not found.');
  if (f.openingBalance != null && f.totalCredits != null && f.totalDebits != null && f.closingBalance != null) {
    const expected = f.openingBalance + f.totalCredits - f.totalDebits;
    if (Math.abs(expected - f.closingBalance) > 1) {
      w.push(`Closing balance (${f.closingBalance}) does not reconcile with Opening + Credits - Debits (${expected.toFixed(2)}).`);
    }
  }
  return w;
}

function parseTdsDocument(text) {
  const t = text.replace(/\r/g, '');
  const tan = grab(t, [/tan(?:\s*of\s*deductor)?\s*[:\-]?\s*([A-Z]{4}\d{5}[A-Z])/i]);
  const pan = grab(t, [/pan(?:\s*of\s*employee|\/deductee)?\s*[:\-]?\s*([A-Z]{5}\d{4}[A-Z])/i]);
  const assessmentYear = grab(t, [/assessment\s*year\s*[:\-]?\s*(\d{4}\s*-\s*\d{2,4})/i]);
  const deductor = grab(t, [/(?:name\s*of\s*(?:employer|deductor)|deductor)\s*[:\-]\s*([^\n]+)/i]);
  const totalTds = num(grab(t, [new RegExp(`(?:total\\s*tax\\s*deducted|total\\s*tds)\\s*[:\\-]?\\s*${money}`, 'i')]));
  return { deductor, tan, pan, assessmentYear, totalTds };
}

function parseFinancialStatement(text) {
  const t = text.replace(/\r/g, '');
  const period = grab(t, [/(?:for\s*the\s*year\s*ended|period|fy)\s*[:\-]?\s*([^\n]+)/i]);
  const revenue = num(grab(t, [new RegExp(`(?:total\\s*revenue|revenue\\s*from\\s*operations|turnover)\\s*[:\\-]?\\s*${money}`, 'i')]));
  const netProfit = num(grab(t, [new RegExp(`(?:net\\s*profit|profit\\s*after\\s*tax|pat)\\s*[:\\-]?\\s*${money}`, 'i')]));
  const totalAssets = num(grab(t, [new RegExp(`total\\s*assets\\s*[:\\-]?\\s*${money}`, 'i')]));
  const totalLiabilities = num(grab(t, [new RegExp(`total\\s*liabilities\\s*[:\\-]?\\s*${money}`, 'i')]));
  return { period, revenue, netProfit, totalAssets, totalLiabilities };
}

function classify(text) {
  if (/tax invoice|invoice no|invoice number/i.test(text)) return 'Tax Invoice';
  if (/bank statement|statement of account|opening balance/i.test(text)) return 'Bank Statement';
  if (/form\s*16|form\s*26as|tds certificate/i.test(text)) return 'TDS Document';
  if (/balance sheet|profit and loss|trial balance/i.test(text)) return 'Financial Statement';
  if (/purchase order/i.test(text)) return 'Purchase Order';
  return 'Other';
}

async function analyse(filePath, mimeType, originalName) {
  const text = await readText(filePath, mimeType, originalName);
  const docType = classify(text);
  let extracted = {};
  let warnings = [];
  if (docType === 'Tax Invoice') {
    extracted = parseInvoice(text);
    warnings = validate(extracted);
  } else if (docType === 'Bank Statement') {
    extracted = parseBankStatement(text);
    warnings = validateBankStatement(extracted);
  } else if (docType === 'TDS Document') {
    extracted = parseTdsDocument(text);
  } else if (docType === 'Financial Statement') {
    extracted = parseFinancialStatement(text);
  }
  if (!text.trim()) warnings.push('No readable text found. Upload a text-based PDF or a clear image.');
  return { docType, extracted, warnings, rawText: text.slice(0, 6000) };
}

module.exports = { analyse, parseInvoice, parseBankStatement, parseTdsDocument, parseFinancialStatement, validate, classify, readText };
