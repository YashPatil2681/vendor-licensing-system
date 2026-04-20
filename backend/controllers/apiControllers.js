const Vendor     = require('../models/Vendor');
const License    = require('../models/License');
const Inspection = require('../models/Inspection');

// ─── Vendor Controllers ────────────────────────────────────────────────────

exports.createVendor = async (req, res) => {
  try {
    const { walletAddress, name, businessName, vendorType, location } = req.body;
    if (!walletAddress) return res.status(400).json({ error: 'walletAddress required' });

    const vendor = await Vendor.findOneAndUpdate(
      { walletAddress: walletAddress.toLowerCase() },
      { walletAddress: walletAddress.toLowerCase(), name, businessName, vendorType, location },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return res.status(201).json(vendor);
  } catch (err) {
    console.error('createVendor error:', err);
    return res.status(500).json({ error: err.message });
  }
};

exports.getAllVendors = async (_req, res) => {
  try {
    const vendors = await Vendor.find().sort({ createdAt: -1 });
    return res.json(vendors);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.getVendorByWallet = async (req, res) => {
  try {
    const vendor = await Vendor.findOne({ walletAddress: req.params.wallet.toLowerCase() });
    if (!vendor) return res.status(404).json({ error: 'Vendor not found' });
    return res.json(vendor);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// ─── License Controllers ───────────────────────────────────────────────────

exports.getAllLicenses = async (_req, res) => {
  try {
    const licenses = await License.find().sort({ licenseId: 1 });
    return res.json(licenses);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.getLicenseById = async (req, res) => {
  try {
    const license = await License.findOne({ licenseId: Number(req.params.id) });
    if (!license) return res.status(404).json({ error: 'License not found' });
    return res.json(license);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.getLicenseByWallet = async (req, res) => {
  try {
    const license = await License.findOne({ vendorWallet: req.params.wallet.toLowerCase() });
    if (!license) return res.status(404).json({ error: 'License not found' });
    return res.json(license);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

// ─── Inspection Controllers ────────────────────────────────────────────────

exports.getAllInspections = async (_req, res) => {
  try {
    const inspections = await Inspection.find().sort({ inspectedAt: -1 });
    return res.json(inspections);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.createInspection = async (req, res) => {
  try {
    const { licenseId, rating, notes } = req.body;
    const inspection = await Inspection.create({ licenseId, rating, notes });
    return res.status(201).json(inspection);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
