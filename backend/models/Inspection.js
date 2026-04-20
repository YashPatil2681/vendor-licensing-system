const mongoose = require('mongoose');

const inspectionSchema = new mongoose.Schema(
  {
    licenseId:   { type: Number, required: true },
    rating:      { type: Number, required: true, min: 1, max: 5 },
    inspectedAt: { type: Date,   default: Date.now },
    notes:       { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Inspection', inspectionSchema);
