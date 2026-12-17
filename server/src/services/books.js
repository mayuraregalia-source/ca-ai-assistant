// Auto bookkeeping: every analysed tax invoice is posted to the client's purchase register.
const LedgerEntry = require('../models/LedgerEntry');

function toEntry(doc) {
  const f = doc.extracted || {};
  const hold = (doc.warnings || []).filter((w) => !/Invoice number not found/.test(w));
  return {
    client: doc.client, document: doc._id, invoiceDate: f.invoiceDate, invoiceNumber: f.invoiceNumber,
    party: f.vendorName, partyGstin: f.vendorGstin, hsnSac: f.hsnSac,
    taxable: f.taxableValue || 0, cgst: f.cgst || 0, sgst: f.sgst || 0, igst: f.igst || 0, total: f.totalAmount || 0,
    itcEligible: hold.length === 0, holdReason: hold.join(' '),
  };
}

async function postToBooks(doc) {
  if (doc.docType !== 'Tax Invoice' || !doc.extracted?.totalAmount) return null;
  const e = toEntry(doc);
  const dup = e.invoiceNumber && (await LedgerEntry.findOne({ client: e.client, invoiceNumber: e.invoiceNumber, partyGstin: e.partyGstin }));
  if (dup) return dup;
  return LedgerEntry.create(e);
}

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
function toCsv(entries) {
  const head = ['Date', 'Invoice No', 'Supplier', 'Supplier GSTIN', 'HSN/SAC', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total', 'ITC', 'Remark'];
  const rows = entries.map((e) => [e.invoiceDate, e.invoiceNumber, e.party, e.partyGstin, e.hsnSac, e.taxable, e.cgst, e.sgst, e.igst, e.total, e.itcEligible ? 'Eligible' : 'On hold', e.holdReason]);
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

const xmlEsc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tallyDate = (d = '') => {
  const m = String(d).match(/(\d{2})[\/-](\d{2})[\/-](\d{4})/);
  return m ? `${m[3]}${m[2]}${m[1]}` : new Date().toISOString().slice(0, 10).replace(/-/g, '');
};

function toTallyXml(entries, companyName = 'Sunrise Traders') {
  const vouchers = entries
    .filter((e) => e.itcEligible)
    .map((e) => {
      const dt = tallyDate(e.invoiceDate);
      const party = xmlEsc(e.party || 'Sundry Creditor');
      const ref = xmlEsc(e.invoiceNumber || 'PUR-INV');
      const gstLedgers = [
        e.cgst ? `<ALLLEDGERENTRIES.LIST><LEDGERNAME>Input CGST</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-${e.cgst.toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>` : '',
        e.sgst ? `<ALLLEDGERENTRIES.LIST><LEDGERNAME>Input SGST</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-${e.sgst.toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>` : '',
        e.igst ? `<ALLLEDGERENTRIES.LIST><LEDGERNAME>Input IGST</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-${e.igst.toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>` : '',
      ].join('');
      return `<TALLYMESSAGE xmlns:UDF="TallyUDF"><VOUCHER VCHTYPE="Purchase" ACTION="Create"><DATE>${dt}</DATE><VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME><VOUCHERNUMBER>${ref}</VOUCHERNUMBER><REFERENCE>${ref}</REFERENCE><PARTYLEDGERNAME>${party}</PARTYLEDGERNAME><PARTYGSTIN>${xmlEsc(e.partyGstin || '')}</PARTYGSTIN><NARRATION>Imported via RSR CA AI Assistant (HSN ${xmlEsc(e.hsnSac || 'N/A')})</NARRATION><ALLLEDGERENTRIES.LIST><LEDGERNAME>${party}</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${Number(e.total || 0).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST><ALLLEDGERENTRIES.LIST><LEDGERNAME>Purchase Account</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-${Number(e.taxable || 0).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>${gstLedgers}</VOUCHER></TALLYMESSAGE>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<ENVELOPE>\n  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>\n  <BODY>\n    <IMPORTDATA>\n      <REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${xmlEsc(companyName)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC>\n      <REQUESTDATA>\n        ${vouchers}\n      </REQUESTDATA>\n    </IMPORTDATA>\n  </BODY>\n</ENVELOPE>`;
}

module.exports = { postToBooks, toCsv, toTallyXml };
