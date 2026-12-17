require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Knowledge = require('./models/Knowledge');
const Query = require('./models/Query');
const Task = require('./models/Task');
const DocRequest = require('./models/DocRequest');
const Billing = require('./models/Billing');
const LedgerEntry = require('./models/LedgerEntry');
const Notification = require('./models/Notification');
const AutomationLog = require('./models/AutomationLog');
const Firm = require('./models/Firm');
const WhatsAppMessage = require('./models/WhatsAppMessage');
const IntegrationLog = require('./models/IntegrationLog');
const { generateTasks } = require('./services/automation');
const kb = require('./kb.seed');

const daysAgo = (d, h = 0) => new Date(Date.now() - d * 86400000 - h * 3600000);

async function seed({ force = false } = {}) {
  if (force) await Promise.all([User, Knowledge, Query, Task, DocRequest, Billing, LedgerEntry, Notification, AutomationLog, Firm, WhatsAppMessage, IntegrationLog].map((m) => m.deleteMany({})));

  if (!(await Knowledge.countDocuments())) await Knowledge.insertMany(kb);

  if (!(await User.countDocuments())) {
    const hash = (p) => bcrypt.hashSync(p, 10);
    const admin = await User.create({ name: 'CA Meera Iyer', email: 'admin@carsr.com', password: hash('Admin@123'), role: 'admin', company: 'Iyer & Associates, Chartered Accountants' });
    await User.insertMany([
      { name: 'Rohit Kumar', email: 'staff@carsr.com', password: hash('Staff@123'), role: 'staff', company: 'Iyer & Associates, Chartered Accountants' },
      { name: 'Divya S', email: 'divya@carsr.com', password: hash('Staff@123'), role: 'staff', company: 'Iyer & Associates, Chartered Accountants' },
    ]);
    const clients = await User.insertMany([
      { name: 'Arjun Mehta', email: 'client@carsr.com', password: hash('Client@123'), company: 'Sunrise Traders', phone: '+91 98450 11122', gstin: '29AAACB2894G1ZJ', pan: 'AAACB2894G', onboardedAt: daysAgo(40) },
      { name: 'Priya Nair', email: 'priya@bluelotus.in', password: hash('Client@123'), company: 'Blue Lotus Exports', phone: '+91 98860 22233', gstin: '29AABCT1332L1ZA', onboardedAt: daysAgo(31) },
      { name: 'Karthik Rao', email: 'karthik@rao-clinic.in', password: hash('Client@123'), company: 'Rao Diagnostics', phone: '+91 90080 44556', onboardedAt: daysAgo(18) },
      { name: 'Sana Sheikh', email: 'sana@craftcorner.in', password: hash('Client@123'), company: 'Craft Corner LLP', phone: '+91 99001 77889', onboardedAt: daysAgo(9) },
    ]);

    const [arjun, priya, karthik, sana] = clients;
    const ref = (i) => ({ title: kb[i].title, reference: kb[i].reference });
    const queries = await Query.insertMany([
      { client: arjun._id, question: 'What is the late fee if I file GSTR-3B late?', answer: kb[0].content, category: 'GST', status: 'answered', confidence: 0.92, references: [ref(0)], responseTimeMs: 640, createdAt: daysAgo(6), channel: 'web' },
      { client: priya._id, question: 'Can I claim ITC on a car bought for my business?', answer: kb[2].content, category: 'GST', status: 'answered', confidence: 0.81, references: [ref(2)], responseTimeMs: 710, createdAt: daysAgo(5), channel: 'whatsapp' },
      { client: karthik._id, question: 'Is TDS applicable on payments to my visiting doctors?', answer: kb[8].content, category: 'TDS', status: 'answered', confidence: 0.66, references: [ref(8)], responseTimeMs: 820, createdAt: daysAgo(4), channel: 'web' },
      { client: sana._id, question: 'When is advance tax due this quarter?', answer: kb[10].content, category: 'Income Tax', status: 'answered', confidence: 0.88, references: [ref(10)], responseTimeMs: 590, createdAt: daysAgo(3), channel: 'whatsapp' },
      { client: priya._id, question: 'I received a GST notice for FY 2023-24 asking about ITC mismatch. What should I do?', answer: 'This looks like a notice or departmental matter. I have passed it to our CA team.', category: 'GST', status: 'escalated', priority: 'high', escalationReason: 'Involves a tax notice or departmental proceeding', confidence: 0.4, responseTimeMs: 450, createdAt: daysAgo(2), channel: 'web' },
      { client: karthik._id, question: 'Can you advise on restructuring my clinic into a private limited company?', answer: 'This needs personalised advice. I have passed it to our CA team.', category: 'General', status: 'escalated', escalationReason: 'Needs personalised advisory from a CA', confidence: 0.3, responseTimeMs: 400, createdAt: daysAgo(1, 4), channel: 'web' },
      { client: arjun._id, question: 'My GST refund has been pending for 3 months, can someone check?', answer: 'This needs a review of your own filings. I have passed it to our CA team.', category: 'GST', status: 'resolved', escalationReason: 'Needs review of the client\'s own filings', caReply: 'Hi Arjun, we checked the portal: the refund application had a missing bank validation. We have corrected it and re-submitted today. It should be sanctioned in 7 working days.', repliedAt: daysAgo(1), confidence: 0.35, responseTimeMs: 430, createdAt: daysAgo(3), channel: 'web' },
    ]);

    // Workflow demo data: tasks generated from the compliance calendar, plus a mix of states
    await generateTasks(45);
    const tasks = await Task.find().sort('dueDate').populate('client', 'name');
    const pickTask = (i, status, doneCount) => {
      const t = tasks[i];
      if (!t) return;
      t.status = status;
      t.checklist.forEach((c, k) => (c.done = k < doneCount));
      return t.save();
    };
    await Promise.all([pickTask(0, 'review', 4), pickTask(1, 'in_progress', 2), pickTask(2, 'in_progress', 1), pickTask(3, 'review', 3)]);
    const staffUsers = await User.find({ role: 'staff' });
    for (const q of queries.filter((x) => x.status !== 'answered')) {
      await Task.create({
        title: `Reply to client query: ${q.question.slice(0, 60)}`, client: q.client, assignee: staffUsers[0]._id, query: q._id, source: 'query', form: 'Client query',
        category: q.category, dueDate: new Date(Date.now() + 86400000), priority: q.priority, status: q.status === 'resolved' ? 'done' : 'todo', approvedAt: q.status === 'resolved' ? new Date() : undefined, createdAt: q.status === 'resolved' ? daysAgo(3) : undefined,
        checklist: [{ label: 'Review the question', done: q.status === 'resolved' }, { label: 'Reply to client', done: q.status === 'resolved' }],
      });
    }
    const overdueReq = await DocRequest.findOne({ status: 'requested' }).sort('dueDate');
    if (overdueReq) { overdueReq.dueDate = daysAgo(1); await overdueReq.save(); }

    await Billing.insertMany([
      { client: arjun._id, description: 'GST compliance, November 2026', amount: 4500, dueDate: daysAgo(6), status: 'pending' },
      { client: priya._id, description: 'GST compliance, November 2026', amount: 6000, dueDate: daysAgo(8), status: 'paid', paidAt: daysAgo(5) },
      { client: karthik._id, description: 'Bookkeeping and TDS, December 2026', amount: 7500, dueDate: new Date(Date.now() + 9 * 86400000), status: 'pending' },
      { client: sana._id, description: 'LLP annual filing support', amount: 12000, dueDate: new Date(Date.now() + 20 * 86400000), status: 'pending' },
    ]);
    await LedgerEntry.insertMany([
      { client: arjun._id, invoiceDate: '12/12/2026', invoiceNumber: 'INV/2026-27/0457', party: 'Bharat Office Supplies Pvt Ltd', partyGstin: '29AABCT1332L1ZA', hsnSac: '9401', taxable: 100000, cgst: 9000, sgst: 9000, igst: 0, total: 118000, itcEligible: true },
      { client: arjun._id, invoiceDate: '08/12/2026', invoiceNumber: 'KP/2209', party: 'Kaveri Paper Mills', partyGstin: '29AAACK4411M1ZP', hsnSac: '4802', taxable: 42000, cgst: 3780, sgst: 3780, igst: 0, total: 49560, itcEligible: true },
      { client: arjun._id, invoiceDate: '05/12/2026', invoiceNumber: 'SP/0099', party: 'Sharma Packaging Works', partyGstin: '29AABCT1332L1ZB', hsnSac: '4819', taxable: 50000, cgst: 4500, sgst: 0, igst: 9000, total: 62000, itcEligible: false, holdReason: 'Supplier GSTIN fails the checksum. Tax arithmetic does not add up.' },
    ]);
    await Notification.insertMany([
      { user: arjun._id, kind: 'reply', title: 'Your CA replied to your question', body: 'We checked the portal: the refund application had a missing bank validation...' },
    ]);

    console.log('Seeded demo data. Admin: admin@carsr.com / Admin@123 | Staff: staff@carsr.com / Staff@123 | Client: client@carsr.com / Client@123');
  }

  if (!(await Firm.countDocuments())) {
    const primaryFirm = await Firm.create({
      name: 'Iyer & Associates, Chartered Accountants',
      slug: 'iyer-associates',
      partnerName: 'CA Meera Iyer',
      email: 'admin@carsr.com',
      phone: '+91 98450 10001',
      city: 'Bengaluru',
      gstin: '29AABCI1234F1Z5',
      plan: 'Growth',
      status: 'active',
    });
    await Firm.create({
      name: 'Mehta & Co. Chartered Accountants',
      slug: 'mehta-co',
      partnerName: 'CA Vikram Mehta',
      email: 'vikram@mehtaca.in',
      phone: '+91 98201 55443',
      city: 'Mumbai',
      gstin: '27AABCM9988K1Z2',
      plan: 'Enterprise',
      status: 'trial',
      commercial: { aiDevelopmentFee: 225000, customIntegrationFee: 110000, deploymentFee: 50000, apiUsageModel: 'Actual usage / agreed plan', monthlyAmc: 35000, monthlyRetainer: 45000 },
      referral: { partnerName: 'Ashishji', revenueSharePct: 15, agreementStatus: 'active', notes: 'Referred by Ashishji — Enterprise multi-branch rollout.' },
    });
    await User.updateMany({ firm: { $exists: false } }, { $set: { firm: primaryFirm._id } });

    const arjun = await User.findOne({ email: 'client@carsr.com' });
    const priya = await User.findOne({ email: 'priya@bluelotus.in' });
    if (arjun && priya) {
      await WhatsAppMessage.insertMany([
        { client: priya._id, phone: priya.phone, direction: 'inbound', message: 'Can I claim ITC on a car bought for my business?', status: 'delivered', createdAt: daysAgo(5) },
        { client: priya._id, phone: priya.phone, direction: 'outbound', message: 'Under Section 17(5) of CGST Act, ITC on motor vehicles for passenger transport (seating capacity <= 13) is generally blocked unless used for further supply or training.', templateName: 'ai_assistant_reply', status: 'delivered', createdAt: daysAgo(5) },
        { client: arjun._id, phone: arjun.phone, direction: 'outbound', message: 'Reminder from Iyer & Associates: Please upload your GSTR-3B purchase invoices before the 20th.', templateName: 'doc_reminder', status: 'simulated', createdAt: daysAgo(1) },
      ]);
      await IntegrationLog.insertMany([
        { type: 'tally_xml', summary: 'Generated TallyPrime XML (2 purchase vouchers)', details: 'Company: Sunrise Traders', createdAt: daysAgo(2) },
        { type: 'whatsapp_dispatch', summary: 'Sent WhatsApp (doc_reminder) to Sunrise Traders', createdAt: daysAgo(1) },
      ]);
    }
  }
  return true;
}

module.exports = seed;

if (require.main === module) {
  connectDB()
    .then(() => seed({ force: true }))
    .then(() => mongoose.disconnect())
    .catch((e) => { console.error(e); process.exit(1); });
}
