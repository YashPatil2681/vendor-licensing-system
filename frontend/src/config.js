import { ethers } from 'ethers';

// Contract config
export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || '';
export const ADMIN_WALLET     = (import.meta.env.VITE_ADMIN_WALLET_ADDRESS || '').toLowerCase();
export const API_BASE         = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

// Polygon Amoy requires minimum 25 Gwei priority fee.
// Pass this as the last argument to every contract write call.
export const GAS_OVERRIDES = {
  maxPriorityFeePerGas: ethers.parseUnits('35', 'gwei'),
  maxFeePerGas:         ethers.parseUnits('70', 'gwei'),
};


export const ABI = [
  // State Variables
  "function admin() view returns (address)",
  "function licenseCounter() view returns (uint256)",

  // Write Functions
  "function registerVendor(string name, string businessName, string vendorType, string location)",
  "function approveLicense(uint256 licenseId)",
  "function rejectLicense(uint256 licenseId, string reason)",
  "function revokeLicense(uint256 licenseId)",
  "function updateFoodSafetyRating(uint256 licenseId, uint8 rating)",
  "function checkAndExpireLicense(uint256 licenseId)",

  // View Functions
  "function getLicenseByWallet(address wallet) view returns (tuple(uint256 licenseId, address vendorWallet, string licenseNumber, uint8 status, uint256 issueDate, uint256 expiryDate, uint8 foodSafetyRating, string rejectionReason))",
  "function getLicenseById(uint256 id) view returns (tuple(uint256 licenseId, address vendorWallet, string licenseNumber, uint8 status, uint256 issueDate, uint256 expiryDate, uint8 foodSafetyRating, string rejectionReason))",
  "function getVendorDetails(address wallet) view returns (tuple(address wallet, string name, string businessName, string vendorType, string location, bool isRegistered))",
  "function getAllLicenses() view returns (uint256[])",
  "function vendors(address) view returns (address wallet, string name, string businessName, string vendorType, string location, bool isRegistered)",
  "function licenses(uint256) view returns (uint256 licenseId, address vendorWallet, string licenseNumber, uint8 status, uint256 issueDate, uint256 expiryDate, uint8 foodSafetyRating, string rejectionReason)",
  "function vendorLicenseId(address) view returns (uint256)",

  // Events
  "event VendorRegistered(address indexed wallet, string businessName, uint256 licenseId)",
  "event LicenseApproved(uint256 indexed licenseId, address vendor, uint256 expiryDate)",
  "event LicenseRevoked(uint256 indexed licenseId, address vendor)",
  "event LicenseRejected(uint256 indexed licenseId, string reason)",
  "event LicenseExpired(uint256 indexed licenseId)",
  "event FoodSafetyRatingUpdated(uint256 indexed licenseId, uint8 rating)",
];

export const STATUS_LABELS = ['Pending', 'Active', 'Expired', 'Revoked'];

export const POLYGON_AMOY_CHAIN_ID = '0x13882'; // 80002 decimal

export const POLYGON_AMOY_NETWORK = {
  chainId:          POLYGON_AMOY_CHAIN_ID,
  chainName:        'Polygon Amoy Testnet',
  nativeCurrency:   { name: 'MATIC', symbol: 'MATIC', decimals: 18 },
  rpcUrls:          ['https://rpc-amoy.polygon.technology'],
  blockExplorerUrls:['https://www.oklink.com/amoy'],
};
