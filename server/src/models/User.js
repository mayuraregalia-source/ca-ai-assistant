const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['admin', 'staff', 'client'], default: 'client' },
    company: { type: String, default: '' },
    phone: { type: String, default: '' },
    gstin: { type: String, default: '' },
    pan: { type: String, default: '' },
    firm: { type: mongoose.Schema.Types.ObjectId, ref: 'Firm' },
    onboardedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
