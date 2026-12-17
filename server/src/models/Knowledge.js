const mongoose = require('mongoose');

const knowledgeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    category: { type: String, enum: ['GST', 'Income Tax', 'TDS', 'Accounting', 'ROC', 'General'], default: 'General' },
    content: { type: String, required: true },
    reference: { type: String, default: '' },
    tags: [String],
    firm: { type: mongoose.Schema.Types.ObjectId, ref: 'Firm' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Knowledge', knowledgeSchema);
