const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    originalName: String,
    storedName: String,
    mimeType: String,
    size: Number,
    docType: { type: String, default: 'Other' },
    extracted: { type: mongoose.Schema.Types.Mixed, default: {} },
    rawText: { type: String, default: '' },
    warnings: [String],
    escalated: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Document', documentSchema);
