const mongoose = require('mongoose');

const querySchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    question: { type: String, required: true },
    answer: { type: String, default: '' },
    category: { type: String, default: 'General' },
    // answered = AI resolved, escalated = waiting for CA, resolved = CA replied/closed
    status: { type: String, enum: ['answered', 'escalated', 'resolved'], default: 'answered' },
    priority: { type: String, enum: ['normal', 'high'], default: 'normal' },
    confidence: { type: Number, default: 0 },
    references: [{ title: String, reference: String }],
    escalationReason: { type: String, default: '' },
    caReply: { type: String, default: '' },
    repliedAt: Date,
    responseTimeMs: { type: Number, default: 0 },
    channel: { type: String, enum: ['web', 'whatsapp'], default: 'web' },
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Query', querySchema);
