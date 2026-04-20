const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema(
  {
    walletAddress:  { type: String, required: true, unique: true, lowercase: true },
    name:           { type: String, required: true },
    businessName:   { type: String, required: true },
    vendorType:     { type: String, required: true },
    location:       { type: String, required: true },
    isRegistered:   { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Vendor', vendorSchema);
