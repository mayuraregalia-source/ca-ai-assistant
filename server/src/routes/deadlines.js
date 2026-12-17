const router = require('express').Router();
const { auth } = require('../middleware/auth');
const { upcoming, DISCLAIMER } = require('../services/deadlines');

router.get('/', auth, (req, res) => {
  const days = Math.min(Number(req.query.days) || 90, 365);
  res.json({ note: DISCLAIMER, deadlines: upcoming(new Date(), days) });
});

module.exports = router;
