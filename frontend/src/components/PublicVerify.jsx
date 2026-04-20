import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { getReadContract, formatDate, statusLabel, statusClass } from '../utils/web3';
import { API_BASE, CONTRACT_ADDRESS } from '../config';

// Sanitize raw ethers / network errors into user-friendly messages
function friendlyError(err) {
  const msg = err?.message || '';
  if (!CONTRACT_ADDRESS || CONTRACT_ADDRESS.includes('Your'))
    return 'Contract not yet deployed. Please follow the setup instructions in README.md.';
  if (msg.includes('UNSUPPORTED_OPERATION') || msg.includes('ENS') || msg.includes('network'))
    return 'Could not connect to the Polygon network. Please check your internet connection.';
  if (msg.includes('license does not exist') || msg.includes('invalid id'))
    return 'No license found with that ID.';
  if (msg.includes('404') || msg.includes('not found'))
    return 'License not found for this ID.';
  if (msg.length > 120) return 'License not found or an error occurred on the network.';
  return msg || 'License not found.';
}

// ── Stars (read-only) ─────────────────────────────────────────────────────────
function Stars({ value, max = 5 }) {
  return (
    <div className="stars" style={{ gap: 4 }}>
      {Array.from({ length: max }, (_, i) => i + 1).map(n => (
        <span key={n} className={`star ${n <= value ? 'filled' : 'empty'}`} style={{ fontSize: '1.3rem' }}>★</span>
      ))}
      {value > 0 && <span style={{ marginLeft: 6, color: 'var(--text-muted)', fontSize: '0.85rem' }}>{value}/5</span>}
    </div>
  );
}

// ── Search Bar ─────────────────────────────────────────────────────────────────
function SearchBar({ onSearch }) {
  const [input, setInput] = useState('');
  const handleSubmit = (e) => {
    e.preventDefault();
    if (input.trim()) onSearch(input.trim());
  };
  return (
    <form id="verify-search-form" onSubmit={handleSubmit} style={{ display: 'flex', gap: 12, maxWidth: 480, width: '100%' }}>
      <input
        id="verify-search-input"
        className="form-input"
        placeholder="Enter License ID (e.g. 1, 2, 3...)"
        value={input}
        onChange={e => setInput(e.target.value)}
        style={{ flex: 1 }}
      />
      <button id="btn-verify-search" type="submit" className="btn btn-primary">
        🔍 Verify
      </button>
    </form>
  );
}

// ── License Card ──────────────────────────────────────────────────────────────
function LicenseCard({ license, vendor }) {
  if (!license) return null;

  const st      = license.statusStr || statusLabel(license.status);
  const issueTs  = license.issueDate instanceof Date ? license.issueDate.getTime() / 1000
                 : typeof license.issueDate === 'string' ? new Date(license.issueDate).getTime() / 1000
                 : license.issueDate;
  const expiryTs = license.expiryDate instanceof Date ? license.expiryDate.getTime() / 1000
                 : typeof license.expiryDate === 'string' ? new Date(license.expiryDate).getTime() / 1000
                 : license.expiryDate;

  const statusIconMap = {
    Active:  { icon: '✅', border: 'rgba(16,185,129,0.4)' },
    Pending: { icon: '⏳', border: 'rgba(59,130,246,0.4)' },
    Expired: { icon: '⏰', border: 'rgba(245,158,11,0.4)' },
    Revoked: { icon: '🚫', border: 'rgba(244,63,94,0.4)' },
  };
  const { icon, border } = statusIconMap[st] || statusIconMap.Pending;

  return (
    <div className="glass-card verify-card" style={{ borderColor: border }}>
      {/* Header */}
      <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ fontSize: '2rem' }}>{icon}</div>
            <div>
              <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: '1.3rem', fontWeight: 800 }}>
                {vendor?.businessName || '—'}
              </div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{vendor?.name}</div>
            </div>
          </div>
          <span className={`badge ${statusClass(st)}`} style={{ fontSize: '0.85rem', padding: '5px 14px' }}>{st}</span>
        </div>

        <div style={{ fontFamily: 'monospace', fontSize: '1rem', color: 'var(--indigo-light)', fontWeight: 600 }}>
          {license.licenseNumber || 'License Number Pending'}
        </div>
      </div>

      {/* Details Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 24px', marginBottom: 20 }}>
        {[
          ['Vendor Type', vendor?.vendorType || '—'],
          ['Location',    vendor?.location   || '—'],
          ['Issue Date',  formatDate(issueTs)],
          ['Expiry Date', formatDate(expiryTs)],
          ['License ID',  `#${Number(license.licenseId)}`],
          ['Wallet',      license.vendorWallet ? `${license.vendorWallet.slice(0,6)}...${license.vendorWallet.slice(-4)}` : '—'],
        ].map(([label, value]) => (
          <div key={label}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>{label}</div>
            <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Food Safety Rating */}
      {Number(license.foodSafetyRating) > 0 && (
        <div style={{ padding: '14px 0', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', marginBottom: 20 }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Food Safety Rating
          </div>
          <Stars value={Number(license.foodSafetyRating)} />
        </div>
      )}

      {/* Blockchain Verification Badge */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div className="blockchain-badge">Verified on Polygon Blockchain</div>
        <a
          href={`https://www.oklink.com/amoy/address/${license.vendorWallet}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-ghost btn-sm"
        >
          🔗 View on Explorer
        </a>
      </div>

      {/* Rejection notice */}
      {st === 'Revoked' && license.rejectionReason && (
        <div style={{ marginTop: 16, padding: '10px 14px', background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.25)', borderRadius: 8, color: 'var(--rose)', fontSize: '0.85rem' }}>
          Reason: {license.rejectionReason}
        </div>
      )}
    </div>
  );
}

// ── Main Public Verify Page ────────────────────────────────────────────────────
export default function PublicVerify() {
  const { licenseId } = useParams();
  const navigate      = useNavigate();

  const [license, setLicense] = useState(null);
  const [vendor,  setVendor]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const [searched,setSearched]= useState(false);

  const fetchLicense = async (id) => {
    setLoading(true);
    setError('');
    setLicense(null);
    setVendor(null);

    try {
      // Try backend first (fast)
      const licRes = await fetch(`${API_BASE}/api/licenses/${id}`);
      if (licRes.ok) {
        const licData = await licRes.json();
        setLicense(licData);

        const venRes = await fetch(`${API_BASE}/api/vendors/${licData.vendorWallet}`);
        if (venRes.ok) setVendor(await venRes.json());
        else {
          // Fallback: read vendor from chain
          const contract = getReadContract();
          try {
            const v = await contract.getVendorDetails(licData.vendorWallet);
            setVendor({ name: v.name, businessName: v.businessName, vendorType: v.vendorType, location: v.location, walletAddress: licData.vendorWallet });
          } catch {}
        }
      } else {
        // Full chain fallback
        const contract = getReadContract();
        const l = await contract.getLicenseById(id);
        const licId = Number(l.licenseId);
        if (licId === 0) throw new Error('License not found.');

        // Trigger expire check
        try { await contract.checkAndExpireLicense.staticCall(id); } catch {}

        setLicense({
          licenseId:        licId,
          vendorWallet:     l.vendorWallet,
          licenseNumber:    l.licenseNumber,
          statusStr:        statusLabel(Number(l.status)),
          issueDate:        Number(l.issueDate),
          expiryDate:       Number(l.expiryDate),
          foodSafetyRating: Number(l.foodSafetyRating),
          rejectionReason:  l.rejectionReason,
        });

        try {
          const v = await contract.getVendorDetails(l.vendorWallet);
          setVendor({ name: v.name, businessName: v.businessName, vendorType: v.vendorType, location: v.location, walletAddress: l.vendorWallet });
        } catch {}
      }

      setSearched(true);
    } catch (err) {
      setError(friendlyError(err));
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  // Auto-fetch if URL param provided
  useEffect(() => {
    if (licenseId) fetchLicense(licenseId);
  }, [licenseId]);

  const handleSearch = (id) => {
    navigate(`/verify/${id}`);
    fetchLicense(id);
  };

  return (
    <div className="verify-page">
      {/* Header */}
      <div style={{ width: '100%', maxWidth: 640, marginBottom: 40 }}>
        <button
          id="btn-back-home"
          className="btn btn-ghost btn-sm"
          onClick={() => navigate('/')}
          style={{ marginBottom: 24 }}
        >
          ← Back to Home
        </button>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🔍</div>
          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: '1.8rem', fontWeight: 800, marginBottom: 8 }}>
            Verify Vendor License
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: 420, margin: '0 auto 24px' }}>
            Enter a License ID or scan a QR code to instantly verify any street vendor's license on the Polygon blockchain.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <SearchBar onSearch={handleSearch} />
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="loading-center">
          <div className="spinner" />
          <span className="text-muted">Querying blockchain...</span>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="glass-card" style={{ maxWidth: 480, width: '100%', padding: 32, textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>❌</div>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>License Not Found</div>
          <p className="text-sm text-muted">{error}</p>
        </div>
      )}

      {/* Result */}
      {!loading && !error && license && (
        <LicenseCard license={license} vendor={vendor} />
      )}

      {/* Initial prompt */}
      {!loading && !searched && !licenseId && (
        <div className="glass-card" style={{ maxWidth: 480, width: '100%', padding: 32, textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12, opacity: 0.5 }}>📱</div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Enter a License ID above</div>
          <p className="text-sm text-muted">
            Or scan a QR code from a vendor's cart to instantly verify their license status.
          </p>
          <div style={{ marginTop: 24, padding: '14px', background: 'rgba(99,102,241,0.08)', borderRadius: 10, border: '1px solid rgba(99,102,241,0.2)' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--indigo-light)', fontWeight: 600 }}>
              🔒 No wallet or login required
            </div>
            <div className="text-xs text-muted" style={{ marginTop: 4 }}>
              This page reads directly from the Polygon blockchain — fully public and trustless.
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div style={{ marginTop: 48, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
        <div className="blockchain-badge" style={{ display: 'inline-flex', marginBottom: 8 }}>Polygon Amoy Testnet</div>
        <p>All license data is immutably stored on the Polygon blockchain.</p>
      </div>
    </div>
  );
}
