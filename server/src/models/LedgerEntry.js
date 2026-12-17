const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    entryType: { type: String, default: 'purchase' },
    invoiceDate: String,
    invoiceNumber: String,
    party: String,
    partyGstin: String,
    hsnSac: String,
    taxable: { type: Number, default: 0 },
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    igst: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    itcEligible: { type: Boolean, default: true },
    holdReason: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LedgerEntry', schema);
