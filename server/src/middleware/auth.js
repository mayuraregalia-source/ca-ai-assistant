const jwt = require('jsonwebtoken');
const User = require('../models/User');

const secret = () => process.env.JWT_SECRET || 'dev-secret';

exports.sign = (user) => jwt.sign({ id: user._id, role: user.role }, secret(), { expiresIn: '7d' });

exports.auth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
    const payload = jwt.verify(token, secret());
    const user = await User.findById(payload.id).select('-password');
    if (!user) return res.status(401).json({ message: 'Account not found. Please sign in again.' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Your session expired. Please sign in again.' });
  }
};

exports.adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'This area is for CA administrators only.' });
  next();
};

// CA admins and staff share the working console; admins alone approve, bill and configure.
exports.team = (req, res, next) => {
  if (!['admin', 'staff'].includes(req.user?.role)) return res.status(403).json({ message: 'This area is for the CA team only.' });
  next();
};
