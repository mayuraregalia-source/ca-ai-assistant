const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    form: { type: String, default: '' },
    category: { type: String, default: 'General' },
    period: { type: String, default: '' },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['todo', 'in_progress', 'review', 'done'], default: 'todo' },
    priority: { type: String, enum: ['normal', 'high'], default: 'normal' },
    checklist: [{ label: String, done: { type: Boolean, default: false } }],
    source: { type: String, enum: ['auto', 'manual', 'query'], default: 'manual' },
    autoKey: { type: String, index: true },
    query: { type: mongoose.Schema.Types.ObjectId, ref: 'Query' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date,
    lastReminderAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Task', taskSchema);
