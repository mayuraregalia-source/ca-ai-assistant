const router = require('express').Router();
const { auth, adminOnly } = require('../middleware/auth');
const Billing = require('../models/Billing');
const Notification = require('../models/Notification');

router.get('/mine', auth, async (req, res) => res.json(await Billing.find({ client: req.user._id }).sort('-dueDate').lean()));

router.use(auth, adminOnly);

router.get('/', async (req, res) => res.json(await Billing.find().sort('status dueDate').populate('client', 'name company').lean()));

router.post('/', async (req, res) => {
  const { client, description, amount, dueDate } = req.body;
  if (!client || !description || !amount || !dueDate) return res.status(400).json({ message: 'Client, description, amount and due date are required.' });
  const b = await Billing.create({ client, description, amount: Number(amount), dueDate });
  await Notification.create({ user: client, kind: 'fee', title: `New invoice: ${description}`, body: `Rs ${Number(amount).toLocaleString('en-IN')}, due ${new Date(dueDate).toLocaleDateString('en-IN')}.` });
  res.status(201).json(b);
});

router.post('/:id/paid', async (req, res) => {
  const b = await Billing.findByIdAndUpdate(req.params.id, { status: 'paid', paidAt: new Date() }, { new: true });
  if (!b) return res.status(404).json({ message: 'Invoice not found.' });
  await Notification.create({ user: b.client, kind: 'fee', title: 'Payment received', body: `Thank you. ${b.description} is marked paid.` });
  res.json(b);
});

module.exports = router;
