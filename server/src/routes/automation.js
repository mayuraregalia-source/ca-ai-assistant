const router = require('express').Router();
const { auth, adminOnly, team } = require('../middleware/auth');
const AutomationLog = require('../models/AutomationLog');
const { runAll } = require('../services/automation');

router.get('/log', auth, team, async (req, res) => res.json(await AutomationLog.find().sort('-createdAt').limit(15).lean()));
router.post('/run', auth, adminOnly, async (req, res) => res.json(await runAll('manual')));

module.exports = router;
