const mongoose = require('mongoose');

const licenseSchema = new mongoose.Schema(
  {
    licenseId:       { type: Number, required: true, unique: true },
    vendorWallet:    { type: String, required: true, lowercase: true },
    licenseNumber:   { type: String, default: '' },
    status:          {
      type: String,
      enum: ['Pending', 'Active', 'Expired', 'Revoked'],
      default: 'Pending',
    },
    issueDate:       { type: Date,   default: null },
    expiryDate:      { type: Date,   default: null },
    foodSafetyRating:{ type: Number, default: 0, min: 0, max: 5 },
    rejectionReason: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('License', licenseSchema);
