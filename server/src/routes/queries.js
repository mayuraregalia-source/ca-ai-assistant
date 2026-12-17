const router = require('express').Router();
const { auth, team } = require('../middleware/auth');
const Query = require('../models/Query');
const Task = require('../models/Task');
const Notification = require('../models/Notification');

router.get('/mine', auth, async (req, res) => {
  res.json(await Query.find({ client: req.user._id }).sort('-createdAt').limit(100).lean());
});

// Admin: list all queries, optional ?status=escalated
router.get('/', auth, team, async (req, res) => {
  const filter = {};
  if (req.query.status === 'unresolved') filter.status = 'escalated';
  else if (req.query.status) filter.status = req.query.status;
  res.json(await Query.find(filter).sort('-createdAt').limit(200).populate('client', 'name company email phone').lean());
});

// Admin: reply to an escalated query and resolve it
router.patch('/:id', auth, team, async (req, res) => {
  const { caReply, status } = req.body;
  const q = await Query.findById(req.params.id);
  if (!q) return res.status(404).json({ message: 'Query not found.' });
  if (caReply !== undefined) { q.caReply = caReply; q.repliedAt = new Date(); }
  q.status = status || (caReply ? 'resolved' : q.status);
  await q.save();
  if (caReply) {
    await Task.updateMany({ query: q._id }, { status: 'done', approvedBy: req.user._id, approvedAt: new Date() });
    await Notification.create({ user: q.client, kind: 'reply', title: 'Your CA replied to your question', body: caReply.slice(0, 140) });
  }
  res.json(q);
});

module.exports = router;
