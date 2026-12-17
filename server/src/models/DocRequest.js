const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['requested', 'received'], default: 'requested' },
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
    autoKey: { type: String, index: true },
    reminderCount: { type: Number, default: 0 },
    lastReminderAt: Date,
    receivedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('DocRequest', schema);
