const mongoose = require('mongoose');

const firmSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    partnerName: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    city: { type: String, default: '' },
    gstin: { type: String, default: '' },
    plan: { type: String, enum: ['Starter', 'Growth', 'Enterprise'], default: 'Growth' },
    status: { type: String, enum: ['active', 'trial', 'onboarding'], default: 'active' },
    commercial: {
      aiDevelopmentFee: { type: Number, default: 150000 },
      customIntegrationFee: { type: Number, default: 75000 },
      deploymentFee: { type: Number, default: 40000 },
      apiUsageModel: { type: String, default: 'Actual usage / agreed plan' },
      monthlyAmc: { type: Number, default: 25000 },
      monthlyRetainer: { type: Number, default: 30000 },
    },
    referral: {
      partnerName: { type: String, default: 'Ashishji' },
      revenueSharePct: { type: Number, default: 15 },
      agreementStatus: { type: String, enum: ['active', 'proposed', 'pending'], default: 'active' },
      notes: { type: String, default: 'Structured BD referral & revenue-sharing partnership for CA firm onboarding.' },
    },
    integrations: {
      whatsapp: {
        enabled: { type: Boolean, default: true },
        provider: { type: String, default: 'Twilio WhatsApp Sandbox' },
        senderNumber: { type: String, default: '+14155238886' },
      },
      tally: {
        enabled: { type: Boolean, default: true },
        companyName: { type: String, default: 'Sunrise Traders' },
        format: { type: String, default: 'TallyPrime XML' },
        lastSyncAt: Date,
      },
      erp: {
        provider: { type: String, enum: ['None', 'Zoho Books', 'TallyPrime', 'SAP Business One'], default: 'TallyPrime' },
        status: { type: String, enum: ['connected', 'ready', 'disconnected'], default: 'connected' },
        lastSyncAt: Date,
      },
    },
    discovery: {
      existingSoftware: { type: String, default: 'TallyPrime, Excel compliance trackers, WhatsApp Web' },
      manualProcesses: { type: String, default: 'Chasing clients for GST invoices, manual purchase entry, partner review tracking' },
      repetitiveWork: { type: String, default: 'Answering GSTR-3B / TDS due date FAQs and sending payment/document reminders' },
      targetAudience: { type: String, enum: ['employees', 'customers', 'both'], default: 'both' },
      integrationNeeds: { type: String, default: 'TallyPrime XML voucher import and WhatsApp Business notifications' },
      workflowDemoNotes: { type: String, default: 'Demonstrated current Excel tracker and WhatsApp follow-ups during discovery call.' },
      identifiedGaps: { type: String, default: 'No central client portal, no automated GSTIN/tax math validation, high manual follow-up load.' },
    },
    boq: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Firm', firmSchema);
