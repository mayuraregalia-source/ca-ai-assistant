const router = require('express').Router();
const { auth } = require('../middleware/auth');
const { handle } = require('../services/assistant');

// POST /api/chat  { message, channel? }
router.post('/', auth, async (req, res) => {
  const message = (req.body.message || '').trim();
  if (!message) return res.status(400).json({ message: 'Type a question to get started.' });
  try {
    res.json(await handle(req.user, message, req.body.channel === 'whatsapp' ? 'whatsapp' : 'web', req.body.language || 'en'));
  } catch (e) {
    res.status(500).json({ message: 'The assistant hit a problem. Please try again.', detail: e.message });
  }
});

module.exports = router;
