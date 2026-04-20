require('dotenv').config();
const { ethers }  = require('ethers');
const Vendor      = require('../models/Vendor');
const License     = require('../models/License');
const Inspection  = require('../models/Inspection');

// Minimal ABI — only the events + view functions we need
const ABI = [
  // Events
  "event VendorRegistered(address indexed wallet, string businessName, uint256 licenseId)",
  "event LicenseApproved(uint256 indexed licenseId, address vendor, uint256 expiryDate)",
  "event LicenseRevoked(uint256 indexed licenseId, address vendor)",
  "event LicenseRejected(uint256 indexed licenseId, string reason)",
  "event LicenseExpired(uint256 indexed licenseId)",
  "event FoodSafetyRatingUpdated(uint256 indexed licenseId, uint8 rating)",
  // View functions
  "function getLicenseById(uint256 id) view returns (tuple(uint256 licenseId, address vendorWallet, string licenseNumber, uint8 status, uint256 issueDate, uint256 expiryDate, uint8 foodSafetyRating, string rejectionReason))",
  "function getVendorDetails(address wallet) view returns (tuple(address wallet, string name, string businessName, string vendorType, string location, bool isRegistered))",
  "function licenseCounter() view returns (uint256)"
];

const STATUS_MAP = ['Pending', 'Active', 'Expired', 'Revoked'];

let provider;
let contract;
let lastPolledBlock = 0;

// Try each RPC URL in order; return the first that successfully reports a block number.
async function createProvider() {
  const urls = [
    process.env.RPC_URL,
    process.env.RPC_URL_FALLBACK1,
    process.env.RPC_URL_FALLBACK2,
  ].filter(Boolean);

  for (const url of urls) {
    try {
      const p = new ethers.JsonRpcProvider(url, undefined, {
        staticNetwork: true,        // skip eth_chainId probe
        polling: false,
      });
      // Quick connectivity test — 15 s timeout
      const blockNum = await Promise.race([
        p.getBlockNumber(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timeout')), 15_000)
        ),
      ]);
      console.log(`🔗  Connected to RPC: ${url}  (block ${blockNum})`);
      return { provider: p, blockNum };
    } catch (err) {
      console.warn(`⚠️  RPC failed (${url}): ${err.message} — trying next…`);
    }
  }
  throw new Error('All RPC endpoints failed. Check your network / .env RPC_URL values.');
}

async function init() {
  const { provider: p, blockNum } = await createProvider();
  provider = p;
  contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, ABI, provider);
  lastPolledBlock = blockNum;
  console.log(`🔗  Blockchain sync started. Current block: ${lastPolledBlock}`);
}

// ── Upsert helpers ─────────────────────────────────────────────────────────────

async function upsertVendor(wallet) {
  try {
    const v = await contract.getVendorDetails(wallet);
    await Vendor.findOneAndUpdate(
      { walletAddress: wallet.toLowerCase() },
      {
        walletAddress: wallet.toLowerCase(),
        name:          v.name,
        businessName:  v.businessName,
        vendorType:    v.vendorType,
        location:      v.location,
        isRegistered:  v.isRegistered,
      },
      { upsert: true, new: true }
    );
    console.log(`  ✅ Vendor upserted: ${wallet}`);
  } catch (err) {
    console.error(`  ❌ upsertVendor(${wallet}):`, err.message);
  }
}

async function upsertLicense(licenseId) {
  try {
    const l = await contract.getLicenseById(licenseId);
    await License.findOneAndUpdate(
      { licenseId: Number(licenseId) },
      {
        licenseId:        Number(l.licenseId),
        vendorWallet:     l.vendorWallet.toLowerCase(),
        licenseNumber:    l.licenseNumber,
        status:           STATUS_MAP[Number(l.status)] || 'Pending',
        issueDate:        Number(l.issueDate) > 0 ? new Date(Number(l.issueDate) * 1000) : null,
        expiryDate:       Number(l.expiryDate) > 0 ? new Date(Number(l.expiryDate) * 1000) : null,
        foodSafetyRating: Number(l.foodSafetyRating),
        rejectionReason:  l.rejectionReason,
      },
      { upsert: true, new: true }
    );
    console.log(`  ✅ License upserted: #${licenseId}`);
  } catch (err) {
    console.error(`  ❌ upsertLicense(${licenseId}):`, err.message);
  }
}

// ── Poll cycle ─────────────────────────────────────────────────────────────────

async function poll() {
  try {
    const currentBlock = await provider.getBlockNumber();
    if (currentBlock <= lastPolledBlock) return;

    const fromBlock = lastPolledBlock + 1;
    const toBlock   = currentBlock;

    console.log(`🔄  Polling blocks ${fromBlock} → ${toBlock}`);

    // VendorRegistered
    const vendorEvts = await contract.queryFilter(
      contract.filters.VendorRegistered(), fromBlock, toBlock
    );
    for (const evt of vendorEvts) {
      console.log(`  📋 VendorRegistered: ${evt.args.wallet}`);
      await upsertVendor(evt.args.wallet);
      await upsertLicense(evt.args.licenseId);
    }

    // LicenseApproved
    const approvedEvts = await contract.queryFilter(
      contract.filters.LicenseApproved(), fromBlock, toBlock
    );
    for (const evt of approvedEvts) {
      console.log(`  ✅ LicenseApproved: #${evt.args.licenseId}`);
      await upsertLicense(evt.args.licenseId);
    }

    // LicenseRevoked
    const revokedEvts = await contract.queryFilter(
      contract.filters.LicenseRevoked(), fromBlock, toBlock
    );
    for (const evt of revokedEvts) {
      console.log(`  🚫 LicenseRevoked: #${evt.args.licenseId}`);
      await upsertLicense(evt.args.licenseId);
    }

    // LicenseRejected
    const rejectedEvts = await contract.queryFilter(
      contract.filters.LicenseRejected(), fromBlock, toBlock
    );
    for (const evt of rejectedEvts) {
      console.log(`  ❌ LicenseRejected: #${evt.args.licenseId}`);
      await upsertLicense(evt.args.licenseId);
    }

    // LicenseExpired
    const expiredEvts = await contract.queryFilter(
      contract.filters.LicenseExpired(), fromBlock, toBlock
    );
    for (const evt of expiredEvts) {
      console.log(`  ⏰ LicenseExpired: #${evt.args.licenseId}`);
      await upsertLicense(evt.args.licenseId);
    }

    // FoodSafetyRatingUpdated
    const ratingEvts = await contract.queryFilter(
      contract.filters.FoodSafetyRatingUpdated(), fromBlock, toBlock
    );
    for (const evt of ratingEvts) {
      console.log(`  ⭐ FoodSafetyRatingUpdated: #${evt.args.licenseId} → ${evt.args.rating}`);
      await upsertLicense(evt.args.licenseId);

      // Also write inspection record
      await Inspection.create({
        licenseId:   Number(evt.args.licenseId),
        rating:      Number(evt.args.rating),
        inspectedAt: new Date(),
        notes:       'Updated via blockchain event',
      });
    }

    lastPolledBlock = toBlock;
  } catch (err) {
    console.error('⚠️  Poll error:', err.message);
  }
}

// ── Bootstrap ──────────────────────────────────────────────────────────────────

async function startSync() {
  if (!process.env.CONTRACT_ADDRESS || process.env.CONTRACT_ADDRESS.includes('Your')) {
    console.warn('⚠️  CONTRACT_ADDRESS not set — blockchain sync skipped.');
    return;
  }

  await init();
  // Initial full sync from block 0
  await fullSync();
  // Then poll every 15 seconds
  setInterval(poll, 15_000);
}

/**
 * On start: sync all historical events so MongoDB is up-to-date.
 */
async function fullSync() {
  try {
    console.log('🔄  Full sync from genesis…');

    // Verify the contract is actually deployed at the configured address
    const code = await provider.getCode(process.env.CONTRACT_ADDRESS);
    if (code === '0x' || code === '0x0') {
      console.error(
        `❌  No contract deployed at ${process.env.CONTRACT_ADDRESS} on this network.\n` +
        `    → Redeploy the contract and update CONTRACT_ADDRESS in backend/.env`
      );
      return;
    }

    const count = await contract.licenseCounter();
    for (let i = 1; i <= Number(count); i++) {
      await upsertLicense(i);
      const lic = await contract.getLicenseById(i);
      await upsertVendor(lic.vendorWallet);
    }
    console.log(`✅  Full sync complete — ${count} licenses synced.`);
  } catch (err) {
    console.error('❌  Full sync error:', err.message);
  }
}

module.exports = { startSync };
