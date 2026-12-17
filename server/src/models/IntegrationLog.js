const mongoose = require('mongoose');

const integrationLogSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['tally_xml', 'erp_sync', 'whatsapp_dispatch', 'csv_export'], required: true },
    summary: { type: String, required: true },
    details: { type: String, default: '' },
    triggeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('IntegrationLog', integrationLogSchema);
