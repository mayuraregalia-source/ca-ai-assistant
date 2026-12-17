// Generates upcoming compliance dates from a rule table. Dates are indicative:
// extensions notified by CBIC / CBDT / MCA can change them, so the UI shows a note.

const DISCLAIMER = 'Dates are indicative statutory due dates. Extensions notified by CBIC/CBDT/MCA may apply - your CA will confirm.';

const MONTHLY = [
  { day: 7, form: 'TDS/TCS payment', category: 'TDS', title: 'TDS / TCS deposit for previous month', note: 'For March deductions the due date is 30 April.' },
  { day: 11, form: 'GSTR-1', category: 'GST', title: 'GSTR-1 (outward supplies) - monthly filers' },
  { day: 15, form: 'PF / ESI', category: 'Accounting', title: 'PF and ESI contribution deposit' },
  { day: 20, form: 'GSTR-3B', category: 'GST', title: 'GSTR-3B (summary return and tax payment)', note: 'QRMP taxpayers: 22nd or 24th depending on state.' },
];

const YEARLY = [
  { month: 6, day: 15, form: 'Advance tax', category: 'Income Tax', title: 'Advance tax - 1st instalment (15%)' },
  { month: 9, day: 15, form: 'Advance tax', category: 'Income Tax', title: 'Advance tax - 2nd instalment (45% cumulative)' },
  { month: 12, day: 15, form: 'Advance tax', category: 'Income Tax', title: 'Advance tax - 3rd instalment (75% cumulative)' },
  { month: 3, day: 15, form: 'Advance tax', category: 'Income Tax', title: 'Advance tax - final instalment (100%)' },
  { month: 7, day: 31, form: 'TDS return Q1', category: 'TDS', title: 'TDS return (24Q/26Q) - Q1' },
  { month: 10, day: 31, form: 'TDS return Q2', category: 'TDS', title: 'TDS return (24Q/26Q) - Q2' },
  { month: 1, day: 31, form: 'TDS return Q3', category: 'TDS', title: 'TDS return (24Q/26Q) - Q3' },
  { month: 5, day: 31, form: 'TDS return Q4', category: 'TDS', title: 'TDS return (24Q/26Q) - Q4' },
  { month: 7, day: 31, form: 'ITR', category: 'Income Tax', title: 'Income tax return - individuals / non-audit cases' },
  { month: 9, day: 30, form: 'Tax audit report', category: 'Income Tax', title: 'Tax audit report (Form 3CA/3CB-3CD)' },
  { month: 10, day: 31, form: 'ITR (audit)', category: 'Income Tax', title: 'Income tax return - audit cases' },
  { month: 12, day: 31, form: 'GSTR-9', category: 'GST', title: 'GSTR-9 annual return (previous financial year)' },
  { month: 10, day: 31, form: 'AOC-4', category: 'ROC', title: 'AOC-4 financial statements filing (typical, 30 days from AGM)' },
];

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function upcoming(from = new Date(), horizonDays = 75) {
  const today = startOfDay(from);
  const end = new Date(today.getTime() + horizonDays * 86400000);
  const items = [];

  for (let y = today.getFullYear(); y <= end.getFullYear(); y++) {
    for (let m = 0; m < 12; m++) {
      MONTHLY.forEach((r) => items.push({ ...r, due: new Date(y, m, r.day) }));
    }
    YEARLY.forEach((r) => items.push({ ...r, due: new Date(y, r.month - 1, r.day) }));
  }

  return items
    .filter((i) => i.due >= today && i.due <= end)
    .sort((a, b) => a.due - b.due)
    .map((i) => ({
      form: i.form,
      title: i.title,
      category: i.category,
      note: i.note || '',
      dueDate: i.due.toISOString().slice(0, 10),
      daysLeft: Math.round((i.due - today) / 86400000),
    }));
}

const WANTS_DEADLINES = /\b(deadline|due date|last date|due on|upcoming|when (is|do|should|to) .*(file|pay|due)|compliance calendar|what.*due|filing dates?)\b/i;

function filterByQuestion(list, q) {
  const text = q.toLowerCase();
  const rules = [
    [/gstr[- ]?1\b/, (i) => i.form === 'GSTR-1'],
    [/gstr[- ]?3b/, (i) => i.form === 'GSTR-3B'],
    [/gstr[- ]?9/, (i) => i.form === 'GSTR-9'],
    [/\bgst\b/, (i) => i.category === 'GST'],
    [/\btds|tcs\b/, (i) => i.category === 'TDS'],
    [/advance tax/, (i) => i.form === 'Advance tax'],
    [/\bitr|income tax\b/, (i) => i.category === 'Income Tax'],
    [/\bpf\b|\besi\b/, (i) => i.form === 'PF / ESI'],
    [/\broc|aoc/, (i) => i.category === 'ROC'],
  ];
  for (const [re, fn] of rules) {
    if (re.test(text)) {
      const f = list.filter(fn);
      if (f.length) return f;
    }
  }
  return list;
}

module.exports = { upcoming, filterByQuestion, WANTS_DEADLINES, DISCLAIMER };
