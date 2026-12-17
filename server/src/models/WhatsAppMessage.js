const mongoose = require('mongoose');

const whatsAppMessageSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    phone: { type: String, required: true },
    direction: { type: String, enum: ['inbound', 'outbound'], required: true },
    message: { type: String, required: true },
    templateName: { type: String, default: '' },
    status: { type: String, enum: ['delivered', 'queued', 'simulated'], default: 'delivered' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WhatsAppMessage', whatsAppMessageSchema);
