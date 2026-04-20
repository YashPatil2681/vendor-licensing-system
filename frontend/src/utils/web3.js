import { ethers } from 'ethers';
import { ABI, CONTRACT_ADDRESS, POLYGON_AMOY_CHAIN_ID, POLYGON_AMOY_NETWORK } from '../config';

/**
 * Returns a read-only provider for public queries (no wallet)
 */
export function getReadProvider() {
  return new ethers.JsonRpcProvider('https://rpc-amoy.polygon.technology');
}

/**
 * Returns a read-only contract instance
 */
export function getReadContract() {
  return new ethers.Contract(CONTRACT_ADDRESS, ABI, getReadProvider());
}

/**
 * Ensures MetaMask is on Polygon Amoy Testnet; switches/adds if needed.
 */
export async function ensureAmoyNetwork() {
  const chainId = await window.ethereum.request({ method: 'eth_chainId' });
  if (chainId !== POLYGON_AMOY_CHAIN_ID) {
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: POLYGON_AMOY_CHAIN_ID }],
      });
    } catch (switchErr) {
      if (switchErr.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [POLYGON_AMOY_NETWORK],
        });
      } else {
        throw switchErr;
      }
    }
  }
}

/**
 * Connect wallet, return { signer, address, provider }
 */
export async function connectWallet() {
  if (!window.ethereum) throw new Error('MetaMask not detected. Please install MetaMask.');

  await window.ethereum.request({ method: 'eth_requestAccounts' });
  await ensureAmoyNetwork();

  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer   = await provider.getSigner();
  const address  = await signer.getAddress();

  return { signer, address, provider };
}


/**
 * Returns a signer-connected contract (write operations)
 */
export async function getSignerContract(signer) {
  return new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
}

/**
 * Abbreviated wallet address
 */
export function shortAddr(addr) {
  if (!addr) return '';
  return addr.slice(0, 6) + '...' + addr.slice(-4);
}

/**
 * Format unix timestamp to readable date
 */
export function formatDate(ts) {
  if (!ts || ts === 0n || ts === 0) return '—';
  const ms = typeof ts === 'bigint' ? Number(ts) * 1000 : Number(ts) * 1000;
  return new Date(ms).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
}

/**
 * Map numeric OR string status to string label.
 * MongoDB stores status as a string ("Pending"), chain returns a number (0).
 */
export function statusLabel(n) {
  const VALID = ['Pending', 'Active', 'Expired', 'Revoked'];
  if (typeof n === 'string' && VALID.includes(n)) return n;   // already a string
  return VALID[Number(n)] || 'Unknown';                        // numeric → string
}

/**
 * Map status string/number to badge CSS class
 */
export function statusClass(s) {
  const str = typeof s === 'number' ? statusLabel(s) : s;
  return {
    Active:  'badge-active',
    Pending: 'badge-pending',
    Expired: 'badge-expired',
    Revoked: 'badge-revoked',
  }[str] || 'badge-pending';
}
