const mongoose = require('mongoose');

module.exports = mongoose.model(
  'AutomationLog',
  new mongoose.Schema({ trigger: String, summary: String, tasksCreated: Number, requestsCreated: Number, remindersSent: Number }, { timestamps: true })
);
