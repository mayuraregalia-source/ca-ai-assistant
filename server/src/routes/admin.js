const router = require('express').Router();
const { auth, team } = require('../middleware/auth');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Query = require('../models/Query');
const Document = require('../models/Document');
const Task = require('../models/Task');
const DocRequest = require('../models/DocRequest');
const Billing = require('../models/Billing');
const LedgerEntry = require('../models/LedgerEntry');

router.use(auth, team);

// Scenario 5: dashboard numbers
router.get('/stats', async (req, res) => {
  const days = Math.min(60, Math.max(3, parseInt(req.query.days, 10) || 7));
  const since = new Date(Date.now() - (days - 1) * 86400000);
  since.setHours(0, 0, 0, 0);

  const [totalQueries, totalClients, escalated, resolved, answered, docs, avg, byCategory, daily, recent] = await Promise.all([
    Query.countDocuments({ createdAt: { $gte: since } }),
    User.countDocuments({ role: 'client' }),
    Query.countDocuments({ status: 'escalated' }),
    Query.countDocuments({ status: 'resolved', createdAt: { $gte: since } }),
    Query.countDocuments({ status: 'answered', createdAt: { $gte: since } }),
    Document.countDocuments(),
    Query.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: null, ms: { $avg: '$responseTimeMs' } } }]),
    Query.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Query.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
    Query.find({ status: 'escalated' }).sort('-createdAt').limit(5).populate('client', 'name company').lean(),
  ]);

  const dayMap = Object.fromEntries(daily.map((d) => [d._id, d.count]));
  const series = Array.from({ length: days }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400000);
    const key = d.toISOString().slice(0, 10);
    return { date: key, count: dayMap[key] || 0 };
  });

  res.json({
    days,
    totalQueries, totalClients, unresolved: escalated, resolved, answeredByAI: answered, documentsProcessed: docs,
    avgResponseMs: Math.round(avg[0]?.ms || 0),
    aiResolutionRate: totalQueries ? Math.round((answered / totalQueries) * 100) : 0,
    byCategory: byCategory.map((c) => ({ category: c._id, count: c.count })),
    last7: series,
    recentEscalations: recent,
  });
});

router.get('/team', async (req, res) => res.json(await User.find({ role: { $in: ['admin', 'staff'] } }).select('name role email').lean()));

router.get('/workflow-stats', async (req, res) => {
  const now = new Date();
  const [byStatus, overdue, pendingDocs, fees, ledger] = await Promise.all([
    Task.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Task.countDocuments({ status: { $ne: 'done' }, dueDate: { $lt: now } }),
    DocRequest.countDocuments({ status: 'requested' }),
    Billing.find({ status: 'pending' }).lean(),
    LedgerEntry.find().lean(),
  ]);
  const st = Object.fromEntries(byStatus.map((x) => [x._id, x.n]));
  const itc = ledger.filter((e) => e.itcEligible).reduce((s, e) => s + e.cgst + e.sgst + e.igst, 0);
  res.json({
    openTasks: (st.todo || 0) + (st.in_progress || 0) + (st.review || 0), inReview: st.review || 0, doneTasks: st.done || 0,
    overdueTasks: overdue, pendingDocs, feesPending: fees.reduce((s, f) => s + f.amount, 0),
    feesOverdue: fees.filter((f) => new Date(f.dueDate) < now).length, itcTracked: Math.round(itc), booksEntries: ledger.length,
  });
});

// Team performance: who is carrying what, and how fast work gets completed
router.get('/team-performance', async (req, res) => {
  const staff = await User.find({ role: { $in: ['staff', 'admin'] } }).select('name role').lean();
  const tasks = await Task.find({ assignee: { $in: staff.map((s) => s._id) } }).lean();
  const now = new Date();
  res.json(staff.map((s) => {
    const mine = tasks.filter((t) => String(t.assignee) === String(s._id));
    const done = mine.filter((t) => t.status === 'done');
    const hrs = done.filter((t) => t.approvedAt).map((t) => (new Date(t.approvedAt) - new Date(t.createdAt)) / 3600000);
    return {
      id: s._id, name: s.name, role: s.role, open: mine.length - done.length, completed: done.length,
      overdue: mine.filter((t) => t.status !== 'done' && new Date(t.dueDate) < now).length,
      avgHours: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null,
    };
  }).filter((r) => r.open + r.completed > 0));
});

// Onboard a client: creates the account, a temporary password, and the standard KYC document requests
router.post('/clients', async (req, res) => {
  const { name, email, company, phone, gstin, pan } = req.body;
  if (!name || !email) return res.status(400).json({ message: 'Name and email are required.' });
  if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ message: 'A client with this email already exists.' });
  const tempPassword = crypto.randomBytes(4).toString('hex');
  const client = await User.create({ name, email, company, phone, gstin, pan, firm: req.user?.firm, role: 'client', password: await bcrypt.hash(tempPassword, 10) });
  const due = new Date(Date.now() + 7 * 86400000);
  await DocRequest.insertMany([
    { client: client._id, title: 'PAN card copy', description: 'Needed to complete your onboarding.', dueDate: due },
    ...(gstin ? [{ client: client._id, title: 'GST registration certificate', description: 'Needed to complete your onboarding.', dueDate: due }] : []),
    { client: client._id, title: 'Last 3 months bank statements', description: 'Needed to set up your books.', dueDate: due },
  ]);
  await Notification.create({ user: client._id, kind: 'info', title: 'Welcome. Your CA firm has set up your account', body: 'Open To do to share your onboarding documents.' });
  res.status(201).json({ client: { _id: client._id, name, email, company }, tempPassword });
});

router.get('/clients', async (req, res) => {
  const filter = req.user?.firm ? { role: 'client', $or: [{ firm: req.user.firm }, { firm: null }, { firm: { $exists: false } }] } : { role: 'client' };
  const clients = await User.find(filter).select('-password').sort('-createdAt').lean();
  const counts = await Query.aggregate([
    { $group: { _id: '$client', total: { $sum: 1 }, open: { $sum: { $cond: [{ $eq: ['$status', 'escalated'] }, 1, 0] } }, last: { $max: '$createdAt' } } },
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c]));
  res.json(clients.map((c) => ({ ...c, totalQueries: map[c._id]?.total || 0, openQueries: map[c._id]?.open || 0, lastActive: map[c._id]?.last || null })));
});

module.exports = router;
