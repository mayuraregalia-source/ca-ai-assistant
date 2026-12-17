const router = require('express').Router();
const { auth, adminOnly, team } = require('../middleware/auth');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const { generateTasks } = require('../services/automation');

router.use(auth, team);

const populate = (q) => q.populate('client', 'name company').populate('assignee', 'name role');

router.get('/', async (req, res) => {
  const f = {};
  if (req.query.assignee) f.assignee = req.query.assignee;
  if (req.query.client) f.client = req.query.client;
  res.json(await populate(Task.find(f).sort('dueDate')).lean());
});

router.post('/', async (req, res) => {
  const { title, client, assignee, dueDate, form, priority } = req.body;
  if (!title || !client || !dueDate) return res.status(400).json({ message: 'Title, client and due date are required.' });
  const t = await Task.create({ title, client, assignee: assignee || undefined, dueDate, form, priority, source: 'manual', checklist: [{ label: 'Complete work' }, { label: 'Review' }] });
  res.status(201).json(t);
});

router.post('/generate', async (req, res) => res.json(await generateTasks()));

router.patch('/:id', async (req, res) => {
  const t = await Task.findById(req.params.id);
  if (!t) return res.status(404).json({ message: 'Task not found.' });
  const { status, assignee, toggle } = req.body;
  if (status) {
    if (status === 'done') return res.status(400).json({ message: 'Tasks are completed through approval by a CA admin.' });
    t.status = status;
  }
  if (assignee !== undefined) t.assignee = assignee || undefined;
  if (Number.isInteger(toggle) && t.checklist[toggle]) {
    t.checklist[toggle].done = !t.checklist[toggle].done;
    if (t.status === 'todo') t.status = 'in_progress';
  }
  await t.save();
  res.json(await populate(Task.findById(t._id)).lean());
});

router.post('/:id/approve', adminOnly, async (req, res) => {
  const t = await Task.findById(req.params.id);
  if (!t) return res.status(404).json({ message: 'Task not found.' });
  t.status = 'done';
  t.checklist.forEach((c) => (c.done = true));
  t.approvedBy = req.user._id;
  t.approvedAt = new Date();
  await t.save();
  await Notification.create({ user: t.client, kind: 'task', title: `${t.form || 'Your filing'} for ${t.period || 'this period'} is complete`, body: 'Your CA has reviewed and completed this work.' });
  res.json(await populate(Task.findById(t._id)).lean());
});

module.exports = router;
