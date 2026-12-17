const router = require('express').Router();
const { auth, team } = require('../middleware/auth');
const LedgerEntry = require('../models/LedgerEntry');
const IntegrationLog = require('../models/IntegrationLog');
const { toCsv, toTallyXml } = require('../services/books');

router.use(auth, team);

const find = (q) => LedgerEntry.find(q.client ? { client: q.client } : {}).sort('-createdAt').populate('client', 'name company').lean();

router.get('/', async (req, res) => {
  const entries = await find(req.query);
  const ok = entries.filter((e) => e.itcEligible);
  const sum = (arr, k) => Math.round(arr.reduce((s, e) => s + (e[k] || 0), 0) * 100) / 100;
  res.json({
    entries,
    totals: {
      taxable: sum(entries, 'taxable'), total: sum(entries, 'total'),
      itcAvailable: sum(ok, 'cgst') + sum(ok, 'sgst') + sum(ok, 'igst'),
      itcOnHold: ['cgst', 'sgst', 'igst'].reduce((s, k) => s + sum(entries.filter((e) => !e.itcEligible), k), 0),
    },
  });
});

router.get('/export.csv', async (req, res) => {
  const entries = await find(req.query);
  await IntegrationLog.create({ type: 'csv_export', summary: `Exported ${entries.length} purchase entries to CSV`, triggeredBy: req.user._id });
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="purchase-register.csv"');
  res.send(toCsv(entries));
});

router.get('/export.xml', async (req, res) => {
  const entries = await find(req.query);
  const eligible = entries.filter((e) => e.itcEligible);
  await IntegrationLog.create({ type: 'tally_xml', summary: `Generated TallyPrime XML (${eligible.length} purchase vouchers)`, triggeredBy: req.user._id });
  res.setHeader('Content-Type', 'application/xml');
  res.setHeader('Content-Disposition', 'attachment; filename="tally-purchase-vouchers.xml"');
  res.send(toTallyXml(entries, req.query.company || 'Sunrise Traders'));
});

module.exports = router;
