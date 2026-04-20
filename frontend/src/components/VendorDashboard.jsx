import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ethers } from 'ethers';
import { QRCodeCanvas } from 'qrcode.react';
import toast from 'react-hot-toast';
import { connectWallet, getSignerContract, shortAddr, formatDate, statusLabel, statusClass } from '../utils/web3';
import { API_BASE, CONTRACT_ADDRESS, GAS_OVERRIDES } from '../config';

// ── Sidebar ───────────────────────────────────────────────────────────────────
function Sidebar({ activeTab, setActiveTab, address, onDisconnect }) {
  const tabs = [
    { id: 'dashboard', icon: '🏠', label: 'Dashboard' },
    { id: 'license',   icon: '📄', label: 'My License' },
    { id: 'qrcode',    icon: '📱', label: 'QR Code' },
  ];
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon">🛒</div>
        <div>
          <div className="logo-text">VendorChain</div>
          <div className="logo-sub">Vendor Portal</div>
        </div>
      </div>
      <div className="sidebar-section-label">Menu</div>
      {tabs.map(t => (
        <div
          key={t.id}
          id={`nav-${t.id}`}
          className={`sidebar-nav-item ${activeTab === t.id ? 'active' : ''}`}
          onClick={() => setActiveTab(t.id)}
        >
          <span className="nav-icon">{t.icon}</span> {t.label}
        </div>
      ))}
      <div className="sidebar-footer">
        <div className="sidebar-wallet">
          <div className="wallet-avatar">V</div>
          <div className="wallet-info">
            <div className="wallet-label">Vendor Wallet</div>
            <div className="wallet-addr font-mono">{shortAddr(address)}</div>
          </div>
        </div>
        <button
          id="btn-disconnect"
          className="btn btn-ghost btn-sm w-full mt-2"
          onClick={onDisconnect}
          style={{ justifyContent: 'center' }}
        >
          🔌 Disconnect
        </button>
      </div>
    </aside>
  );
}

// ── Stars (read-only) ─────────────────────────────────────────────────────────
function Stars({ value, max = 5 }) {
  return (
    <div className="stars">
      {Array.from({ length: max }, (_, i) => i + 1).map(n => (
        <span key={n} className={`star ${n <= value ? 'filled' : 'empty'}`}>★</span>
      ))}
    </div>
  );
}

// ── Registration Form ─────────────────────────────────────────────────────────
function RegisterForm({ contract, address, onSuccess }) {
  const [form, setForm] = useState({ name: '', businessName: '', vendorType: 'Food', location: '' });
  const [loading, setLoading] = useState(false);

  const vendorTypes = ['Food', 'Clothing', 'Electronics', 'Handicrafts', 'Fruits & Vegetables', 'Flowers', 'Books', 'Toys', 'Accessories', 'Other'];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.businessName || !form.location) {
      toast.error('Please fill in all fields.'); return;
    }
    setLoading(true);
    try {
      const tx = await contract.registerVendor(form.name, form.businessName, form.vendorType, form.location, GAS_OVERRIDES);
      toast.loading('Submitting application to blockchain...', { id: 'register' });
      await tx.wait();

      // Sync to backend
      await fetch(`${API_BASE}/api/vendors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ walletAddress: address, ...form }),
      });

      toast.success('Application submitted successfully!', { id: 'register' });
      onSuccess();
    } catch (err) {
      toast.error(err.reason || err.message, { id: 'register' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <div className="glass-card p-6">
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: '3rem', marginBottom: 12 }}>🛒</div>
          <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: '1.4rem', fontWeight: 700, marginBottom: 6 }}>
            Apply for a Vendor License
          </h2>
          <p className="text-muted text-sm">
            Submit your application on-chain. The Municipal Authority will review it.
          </p>
        </div>
        <form id="vendor-register-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="form-group">
            <label className="form-label">Your Full Name</label>
            <input
              id="input-vendor-name"
              className="form-input"
              placeholder="e.g. Ramesh Kumar"
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Business Name</label>
            <input
              id="input-business-name"
              className="form-input"
              placeholder="e.g. Ramesh Fast Food Corner"
              value={form.businessName}
              onChange={e => setForm(p => ({ ...p, businessName: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Vendor Type</label>
            <select
              id="select-vendor-type"
              className="form-select"
              value={form.vendorType}
              onChange={e => setForm(p => ({ ...p, vendorType: e.target.value }))}
            >
              {vendorTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Operating Location</label>
            <input
              id="input-location"
              className="form-input"
              placeholder="e.g. Near Station Rd, Sector 12, Pimpri"
              value={form.location}
              onChange={e => setForm(p => ({ ...p, location: e.target.value }))}
              required
            />
          </div>
          <button
            id="btn-submit-application"
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{ marginTop: 4 }}
          >
            {loading ? '⏳ Submitting...' : '🚀 Submit Application'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ── Tab: Dashboard ────────────────────────────────────────────────────────────
function DashboardTab({ license, vendor, licenseId, onReapply }) {
  if (!license) return (
    <div className="empty-state">
      <div className="empty-icon">📋</div>
      <p>No license found for this wallet.</p>
    </div>
  );

  const st = license.statusStr || statusLabel(license.status);
  const canReapply = st === 'Revoked' || st === 'Expired';

  const statusMessages = {
    Pending: { icon: '⏳', msg: 'Your application is under review by the Municipal Authority.', color: 'var(--status-pending)' },
    Active:  { icon: '✅', msg: 'Your license is active. You can operate your business.', color: 'var(--status-active)' },
    Expired: { icon: '⏰', msg: 'Your license has expired. You may re-apply for a new license.', color: 'var(--status-expired)' },
    Revoked: { icon: '🚫', msg: 'Your license has been revoked. You may re-apply for a new license.', color: 'var(--status-revoked)' },
  };
  const { icon, msg, color } = statusMessages[st] || statusMessages.Pending;

  return (
    <div>
      {/* Status Hero Card */}
      <div className="glass-card p-6 mb-6" style={{ borderColor: color + '55' }}>
        <div className="flex items-center gap-4 mb-4">
          <div style={{ fontSize: '2.5rem' }}>{icon}</div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>License Status</div>
            <span className={`badge ${statusClass(st)}`} style={{ fontSize: '0.9rem', padding: '5px 14px' }}>{st}</span>
          </div>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{msg}</p>
        {license.rejectionReason && (
          <div style={{ marginTop: 12, padding: '10px 14px', background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.25)', borderRadius: 8, color: 'var(--rose)', fontSize: '0.85rem' }}>
            ❌ Rejection reason: {license.rejectionReason}
          </div>
        )}
        {canReapply && (
          <button
            id="btn-reapply"
            className="btn btn-primary mt-4"
            onClick={onReapply}
            style={{ marginTop: 16 }}
          >
            🔄 Re-apply for License
          </button>
        )}
      </div>

      {/* Profile Details */}
      <div className="glass-card p-6 mb-6">
        <div className="section-title">Business Profile</div>
        <div className="grid-2 gap-4">
          <div className="detail-row" style={{ border: 'none', padding: '8px 0' }}>
            <div>
              <div className="text-xs text-muted mb-2">VENDOR NAME</div>
              <div style={{ fontWeight: 600 }}>{vendor?.name || '—'}</div>
            </div>
          </div>
          <div>
            <div className="text-xs text-muted mb-2">BUSINESS NAME</div>
            <div style={{ fontWeight: 600 }}>{vendor?.businessName || '—'}</div>
          </div>
          <div>
            <div className="text-xs text-muted mb-2">VENDOR TYPE</div>
            <div style={{ fontWeight: 600 }}>{vendor?.vendorType || '—'}</div>
          </div>
          <div>
            <div className="text-xs text-muted mb-2">LOCATION</div>
            <div style={{ fontWeight: 600 }}>{vendor?.location || '—'}</div>
          </div>
          <div>
            <div className="text-xs text-muted mb-2">WALLET ADDRESS</div>
            <div className="font-mono text-sm" style={{ color: 'var(--text-secondary)' }}>{vendor?.walletAddress || shortAddr(license.vendorWallet)}</div>
          </div>
          <div>
            <div className="text-xs text-muted mb-2">FOOD SAFETY RATING</div>
            <Stars value={Number(license.foodSafetyRating)} />
          </div>
        </div>
      </div>

      {/* QR Preview if Active */}
      {st === 'Active' && licenseId && (
        <div className="glass-card p-6" style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <QRCodeCanvas
            value={`${window.location.origin}/verify/${licenseId}`}
            size={100}
            bgColor="transparent"
            fgColor="#818cf8"
          />
          <div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Your QR Code is Ready</div>
            <p className="text-sm text-muted">Customers can scan this to verify your license. Go to the <strong>QR Code</strong> tab to download it.</p>
          </div>
        </div>
      )}
    </div>
  );
}


// ── Tab: My License ───────────────────────────────────────────────────────────
function LicenseTab({ license, vendor }) {
  if (!license) return (
    <div className="glass-card empty-state">
      <div className="empty-icon">📄</div>
      <p>No license details available.</p>
    </div>
  );

  const st = license.statusStr || statusLabel(license.status);
  const issueTs  = license.issueDate  instanceof Date ? license.issueDate.getTime()  / 1000 : license.issueDate;
  const expiryTs = license.expiryDate instanceof Date ? license.expiryDate.getTime() / 1000 : license.expiryDate;

  return (
    <div style={{ maxWidth: 640 }}>
      <div className="glass-card p-6">
        {/* License Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, paddingBottom: 20, borderBottom: '1px solid var(--border)' }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 6 }}>LICENSE NUMBER</div>
            <div style={{ fontFamily: 'monospace', fontSize: '1.2rem', fontWeight: 700, color: 'var(--indigo-light)', letterSpacing: '0.05em' }}>
              {license.licenseNumber || 'PENDING ASSIGNMENT'}
            </div>
          </div>
          <span className={`badge ${statusClass(st)}`}>{st}</span>
        </div>

        {/* Details */}
        {[
          ['License ID',        `#${Number(license.licenseId)}`],
          ['Vendor Name',       vendor?.name || '—'],
          ['Business Name',     vendor?.businessName || '—'],
          ['Vendor Type',       vendor?.vendorType || '—'],
          ['Operating Location',vendor?.location || '—'],
          ['Issue Date',        formatDate(issueTs)],
          ['Expiry Date',       formatDate(expiryTs)],
          ['Rejection Reason',  license.rejectionReason || 'N/A'],
        ].map(([label, value]) => (
          <div key={label} className="detail-row">
            <div className="detail-label">{label}</div>
            <div className="detail-value">{value}</div>
          </div>
        ))}

        <div className="detail-row">
          <div className="detail-label">Food Safety Rating</div>
          <div className="detail-value"><Stars value={Number(license.foodSafetyRating)} /></div>
        </div>

        {/* Blockchain Badge */}
        <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
          <div className="blockchain-badge">Verified on Polygon Blockchain</div>
        </div>
      </div>
    </div>
  );
}

// ── Tab: QR Code ──────────────────────────────────────────────────────────────
function QRCodeTab({ licenseId, license, vendor }) {
  const canvasRef = useRef(null);
  const st = license ? (license.statusStr || statusLabel(license.status)) : null;
  const url = licenseId ? `${window.location.origin}/verify/${licenseId}` : null;

  const downloadQR = () => {
    const canvas = document.getElementById('qr-canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `vendor-license-${licenseId}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast.success('QR Code downloaded!');
  };

  if (!license || st !== 'Active') {
    return (
      <div className="glass-card empty-state" style={{ paddingTop: 60, paddingBottom: 60 }}>
        <div className="empty-icon">📱</div>
        <p style={{ marginBottom: 8 }}>QR Code is only available for <strong>Active</strong> licenses.</p>
        <p className="text-sm text-muted">Once your application is approved, your QR code will appear here.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 480 }}>
      <div className="glass-card p-6">
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: '1.2rem', fontWeight: 700, marginBottom: 6 }}>
            Your Vendor QR Code
          </h2>
          <p className="text-sm text-muted">Display this at your vending spot. Public can scan to verify your license.</p>
        </div>

        <div className="qr-box">
          <div style={{ background: 'white', padding: 16, borderRadius: 12 }}>
            <QRCodeCanvas
              id="qr-canvas"
              value={url}
              size={220}
              bgColor="#ffffff"
              fgColor="#1e1b4b"
              level="H"
              includeMargin={false}
            />
          </div>

          <div style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: 'monospace', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 4 }}>
              {url}
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--indigo-light)' }}>
              {vendor?.businessName}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              License: {license.licenseNumber}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
          <button
            id="btn-download-qr"
            className="btn btn-primary w-full"
            onClick={downloadQR}
            style={{ justifyContent: 'center' }}
          >
            📥 Download QR Code
          </button>
        </div>

        <div className="blockchain-badge" style={{ marginTop: 16, justifyContent: 'center' }}>
          Verified on Polygon Blockchain
        </div>
      </div>

      {/* License summary */}
      <div className="glass-card p-4 mt-4">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="text-xs text-muted">LICENSE NUMBER</div>
            <div className="font-mono" style={{ fontWeight: 600 }}>{license.licenseNumber}</div>
          </div>
          <span className={`badge ${statusClass(st)}`}>{st}</span>
        </div>
      </div>
    </div>
  );
}

// ── Main Vendor Dashboard ──────────────────────────────────────────────────────
export default function VendorDashboard() {
  const { state }  = useLocation();
  const navigate   = useNavigate();

  const [signer,    setSigner]    = useState(null);
  const [address,   setAddress]   = useState(state?.address  || '');
  const [contract,  setContract]  = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [license,   setLicense]   = useState(null);
  const [vendor,    setVendor]    = useState(null);
  const [licenseId, setLicenseId] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [loading,   setLoading]   = useState(true);

  // Always reconnect on mount — block admin wallet from vendor dashboard
  useEffect(() => {
    connectWallet()
      .then(async ({ signer: s, address: a }) => {
        const adminCheck = new ethers.Contract(
          CONTRACT_ADDRESS,
          ['function admin() view returns (address)'],
          s
        );
        const adminAddr = (await adminCheck.admin()).toLowerCase();
        if (a.toLowerCase() === adminAddr) {
          toast.error('Admin wallet — please use Authority login.');
          navigate('/');
          return;
        }
        setSigner(s);
        setAddress(a);
      })
      .catch(() => navigate('/'));
  }, []);

  useEffect(() => {
    if (signer) {
      getSignerContract(signer).then(c => setContract(c));
    }
  }, [signer]);

  const fetchData = useCallback(async () => {
    if (!contract || !address) return;
    setLoading(true);
    try {
      // Try backend first
      const [licRes, venRes] = await Promise.allSettled([
        fetch(`${API_BASE}/api/licenses/wallet/${address}`),
        fetch(`${API_BASE}/api/vendors/${address}`),
      ]);

      if (licRes.status === 'fulfilled' && licRes.value.ok) {
        const licData = await licRes.value.json();
        setLicense(licData);
        setLicenseId(licData.licenseId);
        setIsRegistered(true);
      } else {
        // Fallback: read from chain
        try {
          const l = await contract.getLicenseByWallet(address);
          const id = Number(l.licenseId);
          if (id > 0) {
            setLicense({
              licenseId:        id,
              vendorWallet:     l.vendorWallet,
              licenseNumber:    l.licenseNumber,
              statusStr:        statusLabel(Number(l.status)),
              issueDate:        Number(l.issueDate),
              expiryDate:       Number(l.expiryDate),
              foodSafetyRating: Number(l.foodSafetyRating),
              rejectionReason:  l.rejectionReason,
            });
            setLicenseId(id);
            setIsRegistered(true);
          }
        } catch {
          // Not registered
          setIsRegistered(false);
        }
      }

      if (venRes.status === 'fulfilled' && venRes.value.ok) {
        const venData = await venRes.value.json();
        setVendor(venData);
      } else {
        // Fallback: read from chain
        try {
          const v = await contract.getVendorDetails(address);
          setVendor({
            walletAddress: address,
            name:          v.name,
            businessName:  v.businessName,
            vendorType:    v.vendorType,
            location:      v.location,
          });
        } catch {
          setVendor(null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [contract, address]);

  useEffect(() => { if (contract && address) fetchData(); }, [contract, address]);

  const tabTitles = {
    dashboard: { title: 'My Dashboard',  sub: 'Your license status and profile overview' },
    license:   { title: 'My License',    sub: 'Full license details and blockchain record' },
    qrcode:    { title: 'My QR Code',    sub: 'Download and display your verification QR' },
  };
  const { title, sub } = tabTitles[activeTab] || {};

  // Reset state so the registration form shows for re-application
  const handleReapply = () => {
    setIsRegistered(false);
    setLicense(null);
    setLicenseId(null);
    setVendor(null);
  };

  const renderContent = () => {
    if (loading) return (
      <div className="loading-center">
        <div className="spinner" />
        <span className="text-muted">Loading your license data...</span>
      </div>
    );

    if (!isRegistered) {
      return <RegisterForm contract={contract} address={address} onSuccess={fetchData} />;
    }

    switch (activeTab) {
      case 'dashboard': return <DashboardTab license={license} vendor={vendor} licenseId={licenseId} onReapply={handleReapply} />;
      case 'license':   return <LicenseTab license={license} vendor={vendor} />;
      case 'qrcode':    return <QRCodeTab licenseId={licenseId} license={license} vendor={vendor} />;
      default:          return null;
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} address={address} onDisconnect={() => navigate('/')} />
      <main className="main-content">
        <div className="page-header flex items-center justify-between">
          <div>
            <h1 className="page-title">{isRegistered ? title : 'Register as a Vendor'}</h1>
            <p className="page-sub">{isRegistered ? sub : 'Submit your license application on the blockchain'}</p>
          </div>
          <div className="blockchain-badge">Polygon Amoy Testnet</div>
        </div>
        {renderContent()}
      </main>
    </div>
  );
}
