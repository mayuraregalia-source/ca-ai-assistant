const router = require('express').Router();
const { auth } = require('../middleware/auth');
const Notification = require('../models/Notification');

router.use(auth);
router.get('/', async (req, res) => {
  const items = await Notification.find({ user: req.user._id }).sort('-createdAt').limit(30).lean();
  res.json({ items, unread: items.filter((n) => !n.read).length });
});
router.post('/read-all', async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ ok: true });
});

module.exports = router;
