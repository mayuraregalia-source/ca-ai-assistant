const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { auth, adminOnly, team } = require('../middleware/auth');
const Firm = require('../models/Firm');
const User = require('../models/User');
const Query = require('../models/Query');
const Document = require('../models/Document');
const Knowledge = require('../models/Knowledge');
const Task = require('../models/Task');
const DocRequest = require('../models/DocRequest');
const AutomationLog = require('../models/AutomationLog');
const LedgerEntry = require('../models/LedgerEntry');
const WhatsAppMessage = require('../models/WhatsAppMessage');
const IntegrationLog = require('../models/IntegrationLog');
const AuditLog = require('../models/AuditLog');
const { handle, toWhatsApp } = require('../services/assistant');
const { sendWhatsAppMessage } = require('../services/whatsappSender');

router.use(auth, team);

// 5-Agent Portfolio live telemetry (matches RSR's 5-solution enterprise offering)
router.get('/agents', async (req, res) => {
  const [
    totalQueries, aiAnswered, waQueries,
    docsProcessed, ledgerCount, heldInvoices,
    kbCount, tasksAuto, pendingReqs, autoRuns,
    firmsCount, clientsCount, unresolved,
  ] = await Promise.all([
    Query.countDocuments(),
    Query.countDocuments({ status: 'answered' }),
    Query.countDocuments({ channel: 'whatsapp' }),
    Document.countDocuments(),
    LedgerEntry.countDocuments(),
    LedgerEntry.countDocuments({ itcEligible: false }),
    Knowledge.countDocuments(),
    Task.countDocuments({ source: 'auto' }),
    DocRequest.countDocuments({ status: 'requested' }),
    AutomationLog.countDocuments(),
    Firm.countDocuments(),
    User.countDocuments({ role: 'client' }),
    Query.countDocuments({ status: 'escalated' }),
  ]);

  const firms = await Firm.find().lean();
  const mrr = firms.reduce((s, f) => s + (f.commercial?.monthlyAmc || 0) + (f.commercial?.monthlyRetainer || 0), 0);

  res.json([
    {
      id: 'client-support',
      name: '1. AI Client Support Agent',
      description: 'Answer client queries, provide information, collect documents and route complex queries to employees.',
      status: 'active',
      metrics: [
        ['Total queries', totalQueries],
        ['AI resolution rate', `${totalQueries ? Math.round((aiAnswered / totalQueries) * 100) : 0}%`],
        ['WhatsApp queries', waQueries],
      ],
    },
    {
      id: 'doc-intelligence',
      name: '2. AI Document Intelligence Agent',
      description: 'Read invoices, financial statements and uploaded documents; extract and organize information.',
      status: 'active',
      metrics: [
        ['Documents read', docsProcessed],
        ['Posted to books', ledgerCount],
        ['Held for review', heldInvoices],
      ],
    },
    {
      id: 'firm-knowledge',
      name: '3. Firm Knowledge AI Agent',
      description: 'Search firm policies, internal documents, SOPs, FAQs and approved reference materials.',
      status: 'active',
      metrics: [
        ['Approved KB entries', kbCount],
        ['Grounding mode', `Ollama (${process.env.OLLAMA_MODEL || 'llama3.2:3b'}) + RAG`],
        ['Escalation guard', 'Active'],
      ],
    },
    {
      id: 'workflow-automation',
      name: '4. Workflow Automation Agents',
      description: 'Automate task assignments, reminders, follow-ups, approvals and routine administrative activities.',
      status: 'active',
      metrics: [
        ['Auto-created tasks', tasksAuto],
        ['Pending doc requests', pendingReqs],
        ['Automation runs', autoRuns],
      ],
    },
    {
      id: 'management-dashboard',
      name: '5. Enterprise AI Management Dashboard',
      description: 'Monitor agents, usage, interactions, performance, access and operational metrics.',
      status: 'active',
      metrics: [
        ['CA firms on platform', firmsCount],
        ['Client accounts', clientsCount],
        ['Monthly AMC + Retainer', `₹ ${mrr.toLocaleString('en-IN')}`],
        ['Waiting for CA', unresolved],
      ],
    },
  ]);
});

// Multi-tenant CA Firms, Commercial Model, Partner Referral & 5-Question Discovery
router.get('/firms', async (req, res) => {
  const firms = await Firm.find().sort('createdAt').lean();
  res.json(firms);
});

router.post('/firms', adminOnly, async (req, res) => {
  const { name, partnerName, email, phone, city, gstin, plan } = req.body;
  if (!name) return res.status(400).json({ message: 'Firm name is required.' });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + crypto.randomBytes(2).toString('hex');
  const firm = await Firm.create({ name, slug, partnerName, email, phone, city, gstin, plan: plan || 'Growth', status: 'onboarding' });

  let tempPassword = null;
  if (email && !(await User.findOne({ email: email.toLowerCase() }))) {
    tempPassword = crypto.randomBytes(4).toString('hex') + 'A1!';
    await User.create({
      name: partnerName || name,
      email: email.toLowerCase(),
      password: bcrypt.hashSync(tempPassword, 10),
      role: 'admin',
      company: name,
      phone: phone || '',
      firm: firm._id,
    });
  }
  res.status(201).json({ firm, tempPassword });
});

router.patch('/firms/:id', adminOnly, async (req, res) => {
  const firm = await Firm.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
  if (!firm) return res.status(404).json({ message: 'Firm not found.' });
  await AuditLog.create({
    actor: req.user._id,
    actorEmail: req.user.email,
    actorRole: req.user.role,
    action: 'UPDATE_FIRM',
    resource: `Firm:${firm.slug}`,
    details: `Updated ${Object.keys(req.body).join(', ')}`,
  });
  res.json(firm);
});

router.get('/audit-logs', adminOnly, async (req, res) => {
  const logs = await AuditLog.find().sort('-createdAt').limit(50).lean();
  res.json(logs);
});

// WhatsApp Omnichannel Console (logs, outbound template dispatch, inbound simulator)
router.get('/whatsapp/logs', async (req, res) => {
  const logs = await WhatsAppMessage.find().sort('-createdAt').limit(40).populate('client', 'name company phone').lean();
  res.json(logs);
});

router.post('/whatsapp/send', async (req, res) => {
  const { clientId, message, templateName } = req.body;
  if (!clientId || !message?.trim()) return res.status(400).json({ message: 'Client and message are required.' });
  const client = await User.findById(clientId);
  if (!client) return res.status(404).json({ message: 'Client not found.' });
  const dispatch = await sendWhatsAppMessage({ to: client.phone, body: message.trim() });
  const msg = await WhatsAppMessage.create({
    client: client._id,
    phone: client.phone || '+91 00000 00000',
    direction: 'outbound',
    message: message.trim(),
    templateName: templateName || 'custom_reminder',
    status: dispatch.status,
  });
  await IntegrationLog.create({
    type: 'whatsapp_dispatch',
    summary: `Sent WhatsApp (${templateName || 'reminder'}) to ${client.company || client.name}`,
    triggeredBy: req.user._id,
  });
  res.status(201).json(await msg.populate('client', 'name company phone'));
});

router.post('/whatsapp/simulate', async (req, res) => {
  const { clientId, message } = req.body;
  if (!clientId || !message?.trim()) return res.status(400).json({ message: 'Client and message are required.' });
  const client = await User.findById(clientId);
  if (!client) return res.status(404).json({ message: 'Client not found.' });

  const inbound = await WhatsAppMessage.create({
    client: client._id,
    phone: client.phone || '+91 98450 11122',
    direction: 'inbound',
    message: message.trim(),
    status: 'delivered',
  });
  const result = await handle(client, message.trim(), 'whatsapp');
  const replyText = toWhatsApp(result);
  const outbound = await WhatsAppMessage.create({
    client: client._id,
    phone: client.phone || '+91 98450 11122',
    direction: 'outbound',
    message: replyText,
    templateName: 'ai_assistant_reply',
    status: 'delivered',
  });
  res.status(201).json({ inbound, outbound, result });
});

// Integration Logs & ERP Sync
router.get('/integrations/logs', async (req, res) => {
  res.json(await IntegrationLog.find().sort('-createdAt').limit(30).populate('triggeredBy', 'name').lean());
});

router.post('/integrations/erp-sync', async (req, res) => {
  const { provider } = req.body;
  const count = await LedgerEntry.countDocuments({ itcEligible: true });
  const log = await IntegrationLog.create({
    type: 'erp_sync',
    summary: `Synced ${count} eligible purchase vouchers with ${provider || 'TallyPrime'}`,
    details: 'Mapped Supplier GSTIN, Taxable Value, CGST/SGST/IGST ledgers.',
    triggeredBy: req.user._id,
  });
  await Firm.updateMany({}, { $set: { 'integrations.erp.lastSyncAt': new Date(), 'integrations.tally.lastSyncAt': new Date() } });
  res.status(201).json(log);
});

module.exports = router;
