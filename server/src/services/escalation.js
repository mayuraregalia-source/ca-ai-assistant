// Decides when a question needs a human CA, and classifies the topic.

const RULES = [
  { re: /\b(notice|scrutiny|show[- ]cause|demand order|assessment order|intimation|raid|search and seizure|survey|summons)\b/i, reason: 'Involves a tax notice or departmental proceeding', priority: 'high' },
  { re: /\b(penalty waiver|prosecution|litigation|appeal|tribunal|writ|court|dispute|adjudication)\b/i, reason: 'Involves litigation, appeal or penalty matters', priority: 'high' },
  { re: /\b(refund (is )?(stuck|pending|rejected|not received)|itc mismatch|2a|2b mismatch|gstr[- ]?2b mismatch|cancel(l)?ation of (gst )?registration)\b/i, reason: 'Needs review of the client\'s own filings', priority: 'normal' },
  { re: /\b(tax planning|tax saving strategy|structure my|restructur|merger|demerger|transfer pricing|fema|nri|foreign remittance|capital gain(s)? on (sale|property))\b/i, reason: 'Needs personalised advisory from a CA', priority: 'normal' },
  { re: /\b(talk|speak|connect|call)\b.*\b(ca|chartered accountant|human|expert|advisor|person|team)\b/i, reason: 'Client asked to speak to a CA', priority: 'normal' },
  { re: /\b(my case|my return|my notice|for my company|advise me|what should i do)\b/i, reason: 'Personalised advice requested', priority: 'normal' },
];

const LOW_CONFIDENCE = 0.45;

function shouldEscalate(message, confidence) {
  for (const r of RULES) {
    if (r.re.test(message)) return { escalate: true, reason: r.reason, priority: r.priority };
  }
  if (confidence < LOW_CONFIDENCE) {
    return { escalate: true, reason: 'Not enough approved knowledge to answer confidently', priority: 'normal' };
  }
  return { escalate: false };
}

const CATEGORY_WORDS = {
  GST: /\b(gst|gstr|gstin|itc|input tax|e-?invoice|e-?way|hsn|sac|igst|cgst|sgst|reverse charge|composition)\b/i,
  TDS: /\b(tds|tcs|194[a-z]*|form ?(16|24q|26q)|deduct(ed|ion) at source)\b/i,
  'Income Tax': /\b(income tax|itr|advance tax|80c|80d|capital gain|assessment year|form 26as|ais|pan|old regime|new regime)\b/i,
  ROC: /\b(roc|mca|annual return|aoc-?4|mgt-?7|director|din|llp|company law)\b/i,
  Accounting: /\b(books|ledger|balance sheet|p&l|profit and loss|depreciation|bookkeeping|accounting|audit)\b/i,
};

function classify(message) {
  for (const [cat, re] of Object.entries(CATEGORY_WORDS)) if (re.test(message)) return cat;
  return 'General';
}

module.exports = { shouldEscalate, classify };
