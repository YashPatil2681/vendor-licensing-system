import { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ethers } from 'ethers';
import toast from 'react-hot-toast';
import { connectWallet, getSignerContract, shortAddr, formatDate, statusLabel, statusClass } from '../utils/web3';
import { API_BASE, CONTRACT_ADDRESS, ABI, GAS_OVERRIDES } from '../config';

// ── Sidebar ───────────────────────────────────────────────────────────────────
function Sidebar({ activeTab, setActiveTab, address, onDisconnect }) {
  const tabs = [
    { id: 'dashboard',    icon: '📊', label: 'Dashboard' },
    { id: 'applications', icon: '📋', label: 'Applications' },
    { id: 'licenses',     icon: '📄', label: 'Licenses' },
    { id: 'inspections',  icon: '⭐', label: 'Inspections' },
    { id: 'verify',       icon: '🔍', label: 'Search & Verify' },
  ];
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon">🏛️</div>
        <div>
          <div className="logo-text">VendorChain</div>
          <div className="logo-sub">Municipal Authority</div>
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
          <div className="wallet-avatar">A</div>
          <div className="wallet-info">
            <div className="wallet-label">Authority Wallet</div>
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

// ── Reject Modal ──────────────────────────────────────────────────────────────
function RejectModal({ licenseId, onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-title">❌ Reject License #{licenseId}</div>
        <div className="form-group">
          <label className="form-label">Rejection Reason</label>
          <textarea
            id="reject-reason-input"
            className="form-textarea"
            placeholder="Enter reason for rejection..."
            value={reason}
            onChange={e => setReason(e.target.value)}
          />
        </div>
        <div className="modal-actions">
          <button id="btn-modal-cancel" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            id="btn-modal-confirm-reject"
            className="btn btn-danger"
            disabled={!reason.trim()}
            onClick={() => onConfirm(reason)}
          >
            Confirm Reject
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Stars Component ───────────────────────────────────────────────────────────
function Stars({ value, max = 5, interactive = false, onChange }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="stars">
      {Array.from({ length: max }, (_, i) => i + 1).map(n => (
        <span
          key={n}
          className={`star ${n <= (interactive ? (hovered || value) : value) ? 'filled' : 'empty'}`}
          onMouseEnter={() => interactive && setHovered(n)}
          onMouseLeave={() => interactive && setHovered(0)}
          onClick={() => interactive && onChange && onChange(n)}
        >★</span>
      ))}
    </div>
  );
}

// ── Tab: Dashboard ────────────────────────────────────────────────────────────
function DashboardTab({ stats, licenses, vendors }) {
  const recent = [...licenses].sort((a, b) => Number(b.licenseId) - Number(a.licenseId)).slice(0, 5);
  return (
    <div>
      <div className="stats-grid">
        <div className="glass-card stat-card indigo">
          <div className="stat-icon">👥</div>
          <div className="stat-value">{stats.total}</div>
          <div className="stat-label">Total Vendors</div>
        </div>
        <div className="glass-card stat-card emerald">
          <div className="stat-icon">✅</div>
          <div className="stat-value">{stats.active}</div>
          <div className="stat-label">Active Licenses</div>
        </div>
        <div className="glass-card stat-card amber">
          <div className="stat-icon">⏳</div>
          <div className="stat-value">{stats.pending}</div>
          <div className="stat-label">Pending Applications</div>
        </div>
        <div className="glass-card stat-card rose">
          <div className="stat-icon">🚫</div>
          <div className="stat-value">{stats.revoked + stats.expired}</div>
          <div className="stat-label">Expired / Revoked</div>
        </div>
      </div>
      <div className="section-title">Recent Activity</div>
      {recent.length === 0 ? (
        <div className="empty-state"><div className="empty-icon">📭</div>No license activity yet.</div>
      ) : (
        <div className="glass-card p-4">
          <table className="data-table">
            <thead>
              <tr>
                <th>License ID</th><th>Business Name</th><th>Type</th><th>Status</th><th>Issued</th>
              </tr>
            </thead>
            <tbody>
              {recent.map(lic => {
                const vendor = vendors.find(v => v.walletAddress?.toLowerCase() === lic.vendorWallet?.toLowerCase());
                return (
                  <tr key={String(lic.licenseId)}>
                    <td className="font-mono">#{String(lic.licenseId)}</td>
                    <td>{vendor?.businessName || '—'}</td>
                    <td>{vendor?.vendorType || '—'}</td>
                    <td><span className={`badge ${statusClass(lic.statusStr || statusLabel(lic.status))}`}>{lic.statusStr || statusLabel(lic.status)}</span></td>
                    <td>{formatDate(lic.issueDate instanceof Date ? lic.issueDate.getTime() / 1000 : lic.issueDate)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Tab: Applications ─────────────────────────────────────────────────────────
function ApplicationsTab({ licenses, vendors, contract, onRefresh }) {
  const [rejectTarget, setRejectTarget] = useState(null);
  const [loading, setLoading] = useState({});

  const pending = licenses.filter(l => (l.statusStr || statusLabel(l.status)) === 'Pending');

  const approve = async (licenseId) => {
    setLoading(p => ({ ...p, [licenseId]: 'approve' }));
    try {
      const tx = await contract.approveLicense(licenseId, GAS_OVERRIDES);
      toast.loading('Approving license...', { id: 'approve' });
      await tx.wait();
      toast.success('License approved!', { id: 'approve' });
      onRefresh();
    } catch (err) {
      toast.error(err.reason || err.message, { id: 'approve' });
    } finally {
      setLoading(p => ({ ...p, [licenseId]: null }));
    }
  };

  const reject = async (licenseId, reason) => {
    setRejectTarget(null);
    setLoading(p => ({ ...p, [licenseId]: 'reject' }));
    try {
      const tx = await contract.rejectLicense(licenseId, reason, GAS_OVERRIDES);
      toast.loading('Rejecting license...', { id: 'reject' });
      await tx.wait();
      toast.success('License rejected.', { id: 'reject' });
      onRefresh();
    } catch (err) {
      toast.error(err.reason || err.message, { id: 'reject' });
    } finally {
      setLoading(p => ({ ...p, [licenseId]: null }));
    }
  };

  return (
    <div>
      {rejectTarget && (
        <RejectModal
          licenseId={rejectTarget}
          onConfirm={reason => reject(rejectTarget, reason)}
          onClose={() => setRejectTarget(null)}
        />
      )}
      <div className="flex items-center justify-between mb-4">
        <div className="page-sub">{pending.length} pending application{pending.length !== 1 ? 's' : ''}</div>
        <button id="btn-refresh-apps" className="btn btn-ghost btn-sm" onClick={onRefresh}>🔄 Refresh</button>
      </div>
      {pending.length === 0 ? (
        <div className="glass-card empty-state">
          <div className="empty-icon">✅</div>
          <p>No pending applications.</p>
        </div>
      ) : (
        <div className="glass-card p-4">
          <table className="data-table">
            <thead>
              <tr><th>#</th><th>Vendor Name</th><th>Business</th><th>Type</th><th>Location</th><th>Wallet</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {pending.map(lic => {
                const vendor = vendors.find(v => v.walletAddress?.toLowerCase() === lic.vendorWallet?.toLowerCase());
                const id = Number(lic.licenseId);
                return (
                  <tr key={id}>
                    <td className="font-mono">#{id}</td>
                    <td>{vendor?.name || '—'}</td>
                    <td>{vendor?.businessName || '—'}</td>
                    <td>{vendor?.vendorType || '—'}</td>
                    <td>{vendor?.location || '—'}</td>
                    <td className="font-mono text-xs">{shortAddr(lic.vendorWallet)}</td>
                    <td>
                      <div className="flex gap-2">
                        <button
                          id={`btn-approve-${id}`}
                          className="btn btn-success btn-sm"
                          disabled={!!loading[id]}
                          onClick={() => approve(id)}
                        >
                          {loading[id] === 'approve' ? '...' : '✅ Approve'}
                        </button>
                        <button
                          id={`btn-reject-${id}`}
                          className="btn btn-danger btn-sm"
                          disabled={!!loading[id]}
                          onClick={() => setRejectTarget(id)}
                        >
                          {loading[id] === 'reject' ? '...' : '❌ Reject'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Tab: Licenses ─────────────────────────────────────────────────────────────
function LicensesTab({ licenses, vendors, contract, onRefresh }) {
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState({});

  const statuses = ['All', 'Active', 'Pending', 'Expired', 'Revoked'];
  const filtered = licenses.filter(l => {
    const st = l.statusStr || statusLabel(l.status);
    if (filter !== 'All' && st !== filter) return false;
    const vendor = vendors.find(v => v.walletAddress?.toLowerCase() === l.vendorWallet?.toLowerCase());
    if (search) {
      const q = search.toLowerCase();
      return (
        (vendor?.businessName || '').toLowerCase().includes(q) ||
        (vendor?.name || '').toLowerCase().includes(q) ||
        (l.licenseNumber || '').toLowerCase().includes(q) ||
        String(l.licenseId).includes(q)
      );
    }
    return true;
  });

  const revoke = async (licenseId) => {
    if (!confirm('Are you sure you want to revoke this license?')) return;
    setLoading(p => ({ ...p, [licenseId]: true }));
    try {
      const tx = await contract.revokeLicense(licenseId, GAS_OVERRIDES);
      toast.loading('Revoking...', { id: 'revoke' });
      await tx.wait();
      toast.success('License revoked.', { id: 'revoke' });
      onRefresh();
    } catch (err) {
      toast.error(err.reason || err.message, { id: 'revoke' });
    } finally {
      setLoading(p => ({ ...p, [licenseId]: false }));
    }
  };

  return (
    <div>
      <div className="filter-bar">
        <input id="search-licenses" className="form-input" placeholder="Search by name, license #..." value={search} onChange={e => setSearch(e.target.value)} style={{ maxWidth: 280 }} />
        {statuses.map(s => (
          <button key={s} className={`filter-badge ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>{s}</button>
        ))}
        <button id="btn-refresh-licenses" className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} onClick={onRefresh}>🔄</button>
      </div>
      <div className="glass-card p-4">
        {filtered.length === 0 ? (
          <div className="empty-state"><div className="empty-icon">📄</div>No licenses found.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>#</th><th>License No.</th><th>Business</th><th>Type</th><th>Expiry</th><th>Rating</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {filtered.map(lic => {
                const id = Number(lic.licenseId);
                const st = lic.statusStr || statusLabel(lic.status);
                const vendor = vendors.find(v => v.walletAddress?.toLowerCase() === lic.vendorWallet?.toLowerCase());
                return (
                  <tr key={id}>
                    <td className="font-mono">#{id}</td>
                    <td className="font-mono text-xs">{lic.licenseNumber || '—'}</td>
                    <td>{vendor?.businessName || '—'}</td>
                    <td>{vendor?.vendorType || '—'}</td>
                    <td>{lic.expiryDate ? (lic.expiryDate instanceof Date ? lic.expiryDate.toLocaleDateString() : formatDate(lic.expiryDate)) : '—'}</td>
                    <td><Stars value={Number(lic.foodSafetyRating)} /></td>
                    <td><span className={`badge ${statusClass(st)}`}>{st}</span></td>
                    <td>
                      {st === 'Active' && (
                        <button
                          id={`btn-revoke-${id}`}
                          className="btn btn-danger btn-sm"
                          disabled={loading[id]}
                          onClick={() => revoke(id)}
                        >
                          {loading[id] ? '...' : '🚫 Revoke'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Tab: Inspections ──────────────────────────────────────────────────────────
function InspectionsTab({ licenses, vendors, contract, onRefresh }) {
  const [selectedId, setSelectedId] = useState('');
  const [rating, setRating]         = useState(0);
  const [loading, setLoading]       = useState(false);
  const [history, setHistory]       = useState([]);

  useEffect(() => {
    fetch(`${API_BASE}/api/inspections`)
      .then(r => r.json())
      .then(d => setHistory(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  const activeLicenses = licenses.filter(l => (l.statusStr || statusLabel(l.status)) === 'Active');

  const submitRating = async () => {
    if (!selectedId || rating < 1) { toast.error('Select a license and rating.'); return; }
    setLoading(true);
    try {
      const tx = await contract.updateFoodSafetyRating(Number(selectedId), rating, GAS_OVERRIDES);
      toast.loading('Submitting rating...', { id: 'rating' });
      await tx.wait();
      toast.success('Food safety rating updated!', { id: 'rating' });

      // Also POST to backend
      await fetch(`${API_BASE}/api/inspections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseId: Number(selectedId), rating }),
      });

      const r = await fetch(`${API_BASE}/api/inspections`);
      setHistory(await r.json());
      setRating(0);
      setSelectedId('');
      onRefresh();
    } catch (err) {
      toast.error(err.reason || err.message, { id: 'rating' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="glass-card p-6 mb-6">
        <div className="section-title">Assign Food Safety Rating</div>
        <div className="grid-2 gap-4">
          <div className="form-group">
            <label className="form-label">Select Active License</label>
            <select id="select-license-rating" className="form-select" value={selectedId} onChange={e => setSelectedId(e.target.value)}>
              <option value="">— Choose license —</option>
              {activeLicenses.map(l => {
                const v = vendors.find(v => v.walletAddress?.toLowerCase() === l.vendorWallet?.toLowerCase());
                return <option key={String(l.licenseId)} value={String(l.licenseId)}>#{String(l.licenseId)} — {v?.businessName || shortAddr(l.vendorWallet)}</option>;
              })}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Rating (1–5 Stars)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
              <Stars value={rating} interactive onChange={setRating} />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{rating > 0 ? `${rating}/5` : 'Click to rate'}</span>
            </div>
          </div>
        </div>
        <button
          id="btn-submit-rating"
          className="btn btn-primary mt-4"
          disabled={loading || !selectedId || rating < 1}
          onClick={submitRating}
        >
          {loading ? '⏳ Submitting...' : '⭐ Submit Rating'}
        </button>
      </div>

      <div className="section-title">Inspection History</div>
      <div className="glass-card p-4">
        {history.length === 0 ? (
          <div className="empty-state"><div className="empty-icon">⭐</div>No inspections yet.</div>
        ) : (
          <table className="data-table">
            <thead><tr><th>License #</th><th>Rating</th><th>Date</th><th>Notes</th></tr></thead>
            <tbody>
              {history.map((ins, i) => (
                <tr key={i}>
                  <td className="font-mono">#{ins.licenseId}</td>
                  <td><Stars value={ins.rating} /></td>
                  <td>{ins.inspectedAt ? new Date(ins.inspectedAt).toLocaleDateString() : '—'}</td>
                  <td className="text-muted">{ins.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Tab: Verify / Search ───────────────────────────────────────────────────────
function VerifyTab({ licenses, vendors }) {
  const [query, setQuery] = useState('');
  const results = licenses.filter(l => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const v = vendors.find(v => v.walletAddress?.toLowerCase() === l.vendorWallet?.toLowerCase());
    return (
      String(l.licenseId).includes(q) ||
      (l.licenseNumber || '').toLowerCase().includes(q) ||
      (v?.businessName || '').toLowerCase().includes(q) ||
      (l.vendorWallet || '').toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <input
        id="search-verify"
        className="form-input mb-6"
        placeholder="Search by license ID, number, business name, or wallet..."
        value={query}
        onChange={e => setQuery(e.target.value)}
        style={{ maxWidth: 480 }}
      />
      <div className="glass-card p-4">
        {results.length === 0 ? (
          <div className="empty-state"><div className="empty-icon">🔍</div>No matches found.</div>
        ) : (
          <table className="data-table">
            <thead><tr><th>#</th><th>License No.</th><th>Business</th><th>Vendor</th><th>Type</th><th>Location</th><th>Rating</th><th>Status</th></tr></thead>
            <tbody>
              {results.map(lic => {
                const id = Number(lic.licenseId);
                const st = lic.statusStr || statusLabel(lic.status);
                const v = vendors.find(v => v.walletAddress?.toLowerCase() === lic.vendorWallet?.toLowerCase());
                return (
                  <tr key={id}>
                    <td className="font-mono">#{id}</td>
                    <td className="font-mono text-xs">{lic.licenseNumber || '—'}</td>
                    <td>{v?.businessName || '—'}</td>
                    <td>{v?.name || '—'}</td>
                    <td>{v?.vendorType || '—'}</td>
                    <td>{v?.location || '—'}</td>
                    <td><Stars value={Number(lic.foodSafetyRating)} /></td>
                    <td><span className={`badge ${statusClass(st)}`}>{st}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Main Authority Dashboard ────────────────────────────────────────────────────
export default function AuthorityDashboard() {
  const { state }  = useLocation();
  const navigate   = useNavigate();

  const [signer,   setSigner]   = useState(null);
  const [address,  setAddress]  = useState(state?.address  || '');
  const [contract, setContract] = useState(null);
  const [activeTab,setActiveTab]= useState('dashboard');
  const [licenses, setLicenses] = useState([]);
  const [vendors,  setVendors]  = useState([]);
  const [loading,  setLoading]  = useState(true);

  // Always reconnect on mount — verify admin access with fresh signer
  useEffect(() => {
    connectWallet()
      .then(async ({ signer: s, address: a }) => {
        const adminCheck = new ethers.Contract(
          CONTRACT_ADDRESS,
          ['function admin() view returns (address)'],
          s
        );
        const adminAddr = (await adminCheck.admin()).toLowerCase();
        if (a.toLowerCase() !== adminAddr) {
          toast.error('This wallet is not the Municipal Authority.');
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
    setLoading(true);
    try {
      const [licRes, venRes] = await Promise.all([
        fetch(`${API_BASE}/api/licenses`),
        fetch(`${API_BASE}/api/vendors`),
      ]);
      const lics = await licRes.json();
      const vens = await venRes.json();
      setLicenses(Array.isArray(lics) ? lics : []);
      setVendors(Array.isArray(vens) ? vens : []);
    } catch {
      toast.error('Could not reach backend — showing blockchain data only.');
      // Fallback: read from chain
      if (contract) {
        try {
          const ids  = await contract.getAllLicenses();
          const lics = await Promise.all(ids.map(id => contract.getLicenseById(id)));
          const ll = lics.map((l, i) => ({
            licenseId:        Number(l.licenseId),
            vendorWallet:     l.vendorWallet,
            licenseNumber:    l.licenseNumber,
            statusStr:        statusLabel(Number(l.status)),
            issueDate:        Number(l.issueDate),
            expiryDate:       Number(l.expiryDate),
            foodSafetyRating: Number(l.foodSafetyRating),
            rejectionReason:  l.rejectionReason,
          }));
          setLicenses(ll);
        } catch {}
      }
    } finally {
      setLoading(false);
    }
  }, [contract]);

  useEffect(() => { if (contract) fetchData(); }, [contract]);

  const stats = {
    total:   licenses.length,
    active:  licenses.filter(l => (l.statusStr || statusLabel(l.status)) === 'Active').length,
    pending: licenses.filter(l => (l.statusStr || statusLabel(l.status)) === 'Pending').length,
    revoked: licenses.filter(l => (l.statusStr || statusLabel(l.status)) === 'Revoked').length,
    expired: licenses.filter(l => (l.statusStr || statusLabel(l.status)) === 'Expired').length,
  };

  const tabTitles = {
    dashboard:    { title: 'Dashboard', sub: 'Overview of all licensing activity' },
    applications: { title: 'Applications', sub: 'Review and process pending vendor applications' },
    licenses:     { title: 'Licenses', sub: 'Manage all issued licenses' },
    inspections:  { title: 'Food Safety Inspections', sub: 'Assign and review food safety ratings' },
    verify:       { title: 'Search & Verify', sub: 'Look up any license by ID or wallet' },
  };
  const { title, sub } = tabTitles[activeTab] || {};

  const renderTab = () => {
    if (loading) return (
      <div className="loading-center">
        <div className="spinner" />
        <span className="text-muted">Loading blockchain data...</span>
      </div>
    );
    if (!contract) return null;
    switch (activeTab) {
      case 'dashboard':    return <DashboardTab stats={stats} licenses={licenses} vendors={vendors} />;
      case 'applications': return <ApplicationsTab licenses={licenses} vendors={vendors} contract={contract} onRefresh={fetchData} />;
      case 'licenses':     return <LicensesTab licenses={licenses} vendors={vendors} contract={contract} onRefresh={fetchData} />;
      case 'inspections':  return <InspectionsTab licenses={licenses} vendors={vendors} contract={contract} onRefresh={fetchData} />;
      case 'verify':       return <VerifyTab licenses={licenses} vendors={vendors} />;
      default:             return null;
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} address={address} onDisconnect={() => navigate('/')} />
      <main className="main-content">
        <div className="page-header flex items-center justify-between">
          <div>
            <h1 className="page-title">{title}</h1>
            <p className="page-sub">{sub}</p>
          </div>
          <div className="blockchain-badge">Polygon Amoy Testnet</div>
        </div>
        {renderTab()}
      </main>
    </div>
  );
}
