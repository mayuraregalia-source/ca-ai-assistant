const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { sign, auth } = require('../middleware/auth');

const safe = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, company: u.company, phone: u.phone, gstin: u.gstin });

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, company, phone, gstin } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email and password are required.' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({ name, email, company, phone, gstin, password: await bcrypt.hash(password, 10), role: 'client' });
    res.status(201).json({ token: sign(user), user: safe(user) });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: (email || '').toLowerCase() });
  if (!user || !(await bcrypt.compare(password || '', user.password))) {
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  }
  AuditLog.create({ actor: user._id, actorEmail: user.email, actorRole: user.role, action: 'LOGIN', resource: 'Auth', details: 'User signed in' }).catch(() => {});
  res.json({ token: sign(user), user: safe(user) });
});

router.get('/me', auth, (req, res) => res.json({ user: safe(req.user) }));

module.exports = router;
