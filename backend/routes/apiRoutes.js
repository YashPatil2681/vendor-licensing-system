const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/apiControllers');

// ── Vendor routes ─────────────────────────────────────────────────────────────
router.post  ('/vendors',              ctrl.createVendor);
router.get   ('/vendors',              ctrl.getAllVendors);
router.get   ('/vendors/:wallet',      ctrl.getVendorByWallet);

// ── License routes ────────────────────────────────────────────────────────────
router.get   ('/licenses',             ctrl.getAllLicenses);
router.get   ('/licenses/wallet/:wallet', ctrl.getLicenseByWallet);
router.get   ('/licenses/:id',         ctrl.getLicenseById);

// ── Inspection routes ─────────────────────────────────────────────────────────
router.get   ('/inspections',          ctrl.getAllInspections);
router.post  ('/inspections',          ctrl.createInspection);

module.exports = router;
