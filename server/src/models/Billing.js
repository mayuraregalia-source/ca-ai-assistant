const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    description: { type: String, required: true },
    amount: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
    paidAt: Date,
    reminderCount: { type: Number, default: 0 },
    lastReminderAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Billing', schema);
