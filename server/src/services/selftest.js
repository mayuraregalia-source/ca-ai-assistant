// Offline sanity tests for the AI services (no database needed): npm test
const assert = require('assert');
const { search } = require('./rag');
const { shouldEscalate, classify } = require('./escalation');
const { parseInvoice, validate, classify: docClass } = require('./extractor');
const { upcoming, filterByQuestion, WANTS_DEADLINES } = require('./deadlines');
const kb = require('../kb.seed');

const ask = (q) => { const r = search(q, kb, 3); return { top: r[0], conf: r[0] ? r[0].coverage : 0 }; };

let { top, conf } = ask('What is the late fee for filing GSTR-3B after the due date?');
assert(top.doc.title.toLowerCase().includes('late'), 'late fee retrieval');
assert(conf >= 0.45 && !shouldEscalate('What is the late fee for filing GSTR-3B after the due date?', conf).escalate);

({ top, conf } = ask('Can I claim input tax credit on a car purchased for the business?'));
assert(/17\(5\)|blocked/i.test(top.doc.reference + top.doc.title), 'blocked credit retrieval');

({ top, conf } = ask('How do I make biryani for 20 people'));
assert(shouldEscalate('How do I make biryani for 20 people', conf).escalate, 'off-topic escalates');

assert(shouldEscalate('I received a GST notice for FY 2022-23, what should I do?', 0.9).escalate, 'notice escalates');
assert.strictEqual(classify('When is GSTR-1 due?'), 'GST');
assert(WANTS_DEADLINES.test('What are the upcoming compliance deadlines?'));
assert(upcoming(new Date(2026, 11, 17)).some((d) => d.form === 'GSTR-3B' && /^2026-12-(19|20)$/.test(d.dueDate)));
assert(filterByQuestion(upcoming(new Date(2026, 11, 17)), 'when is gstr-3b due').every((d) => d.form === 'GSTR-3B'));

const fs = require('fs');
const text = fs.readFileSync(require('path').join(__dirname, '../../samples/sample-invoice.txt'), 'utf8');
const f = parseInvoice(text);
assert.strictEqual(f.invoiceNumber, 'INV/2026-27/0457');
assert.strictEqual(f.totalAmount, 118000);
assert.strictEqual(f.taxableValue, 100000);
assert.strictEqual(f.cgst, 9000);
assert.strictEqual(docClass(text), 'Tax Invoice');
assert.strictEqual(f.gstRate, 18);
assert.deepStrictEqual(validate(f), [], 'clean invoice has no warnings');
const bad = parseInvoice(fs.readFileSync(require('path').join(__dirname, '../../samples/sample-invoice-with-errors.txt'), 'utf8'));
const badW = validate(bad);
assert(badW.length >= 3, 'error invoice flagged: ' + badW.join(' | '));
console.log('Bad invoice warnings:', badW);
console.log('Extracted:', f);
console.log('Warnings:', validate(f));

const { planTasks, planReminders } = require('./automation');
const clients = [{ id: 'c1', name: 'A', company: 'Alpha', gstin: '29AAACB2894G1ZJ' }, { id: 'c2', name: 'B', company: 'Beta', gstin: '' }];
const dl = upcoming(new Date(2026, 11, 17), 30);
const keys = new Set();
const plan = planTasks({ clients, deadlines: dl, existingKeys: keys, staff: ['s1', 's2'], load: {}, today: new Date(2026, 11, 17) });
assert(plan.tasks.some((t) => t.client === 'c1' && t.form === 'GSTR-3B'), 'GST client gets GSTR-3B task');
assert(!plan.tasks.some((t) => t.client === 'c2' && t.form === 'GSTR-3B'), 'non-GST client gets no GST task');
assert(plan.requests.some((r) => r.client === 'c1' && /Purchase invoices/.test(r.title)), 'document request created');
assert(new Set(plan.tasks.map((t) => t.assignee)).size === 2, 'work is spread across staff');
const again = planTasks({ clients, deadlines: dl, existingKeys: keys, staff: ['s1', 's2'], load: {}, today: new Date(2026, 11, 17) });
assert.strictEqual(again.tasks.length, 0, 'running twice creates no duplicates');
const now = new Date(2026, 11, 17);
const rem = planReminders({ now,
  requests: [{ _id: 'r1', client: 'c1', status: 'requested', title: 'Sales invoices', dueDate: new Date(2026, 11, 16) }, { _id: 'r2', client: 'c1', status: 'requested', title: 'Later', dueDate: new Date(2027, 0, 30) }],
  fees: [{ _id: 'f1', client: 'c1', status: 'pending', amount: 4500, description: 'Fees', dueDate: new Date(2026, 11, 10) }],
  tasks: [{ _id: 't1', assignee: 's1', status: 'todo', title: 'GSTR-3B', form: 'GSTR-3B', period: 'Nov 2026', dueDate: new Date(2026, 11, 19) }] });
assert.strictEqual(rem.notifications.length, 3, 'overdue doc, overdue fee and due-soon task are chased');
console.log('Automation planning OK:', plan.tasks.length, 'tasks,', plan.requests.length, 'requests');
const { toWhatsApp } = require('./assistant');
const wa = toWhatsApp({ type: 'answer', answer: 'Late fee is Rs 50 per day.', references: [{ reference: 'CGST Act - Section 47' }], disclaimer: 'Confirm with your CA.' });
assert(/Ref: CGST Act/.test(wa) && wa.startsWith('Late fee'), 'whatsapp formatting');
console.log('All self-tests passed.');
