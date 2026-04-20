import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { connectWallet, getSignerContract } from './utils/web3';
import { ADMIN_WALLET } from './config';
import AuthorityDashboard from './components/AuthorityDashboard';
import VendorDashboard    from './components/VendorDashboard';
import PublicVerify       from './components/PublicVerify';
import toast              from 'react-hot-toast';

// ─── Landing Page ─────────────────────────────────────────────────────────────
function Landing() {
  const navigate = useNavigate();
  const [connecting, setConnecting] = useState(null);

  const handleRoleSelect = useCallback(async (role) => {
    if (role === 'public') { navigate('/verify'); return; }

    setConnecting(role);
    try {
      const { signer, address } = await connectWallet();
      const contract = await getSignerContract(signer);
      const adminAddr = (await contract.admin()).toLowerCase();
      const isAdmin   = address.toLowerCase() === adminAddr;

      if (role === 'authority') {
        if (!isAdmin) { toast.error('This wallet is not the Municipal Authority.'); return; }
        navigate('/authority', { state: { address } });
      } else {
        if (isAdmin) { toast.error('Admin wallet — please use Authority login.'); return; }
        navigate('/vendor', { state: { address } });
      }
    } catch (err) {
      toast.error(err.message || 'Wallet connection failed.');
    } finally {
      setConnecting(null);
    }
  }, [navigate]);

  const roles = [
    {
      id:    'authority',
      icon:  '🏛️',
      name:  'Municipal Authority',
      desc:  'Approve, reject & manage all vendor licenses',
      color: 'rgba(99,102,241,0.15)',
      border:'rgba(99,102,241,0.35)',
    },
    {
      id:    'vendor',
      icon:  '🛒',
      name:  'Street Vendor',
      desc:  'Apply for a license & view your application status',
      color: 'rgba(16,185,129,0.12)',
      border:'rgba(16,185,129,0.35)',
    },
    {
      id:    'public',
      icon:  '🔍',
      name:  'Public Verifier',
      desc:  'Scan QR code to verify any license — no wallet needed',
      color: 'rgba(6,182,212,0.12)',
      border:'rgba(6,182,212,0.35)',
    },
  ];

  return (
    <div className="landing">
      <div className="landing-hero">
        <div className="landing-badge">
          <span>🔗</span> Powered by Polygon Amoy Testnet
        </div>
        <h1 className="landing-title">
          Street Vendor<br />Licensing System
        </h1>
        <p className="landing-sub">
          Transparent, tamper-proof license management for municipal authorities
          and street vendors — secured on the blockchain.
        </p>
      </div>

      <div className="role-grid">
        {roles.map(r => (
          <div
            key={r.id}
            id={`role-${r.id}`}
            className="glass-card role-card"
            style={{ borderColor: connecting === r.id ? r.border : 'rgba(255,255,255,0.08)' }}
            onClick={() => !connecting && handleRoleSelect(r.id)}
          >
            <div className="role-icon" style={{ background: r.color }}>
              {connecting === r.id ? <div className="spinner" style={{ width: 28, height: 28 }} /> : r.icon}
            </div>
            <div className="role-name">{r.name}</div>
            <div className="role-desc">{r.desc}</div>
            <div className="btn btn-primary btn-sm" style={{ marginTop: 4, pointerEvents: 'none' }}>
              {r.id === 'public' ? 'Open Verifier' : 'Connect Wallet →'}
            </div>
          </div>
        ))}
      </div>

      <p style={{ marginTop: 48, color: 'var(--text-muted)', fontSize: '0.78rem', textAlign: 'center' }}>
        All transactions are permanently recorded on the Polygon blockchain.
      </p>
    </div>
  );
}

// ─── App with Routing ──────────────────────────────────────────────────────────
export default function App() {
  useEffect(() => {
    if (!window.ethereum) return;
    // Auto-disconnect on account/chain change
    const reload = () => window.location.replace('/');
    window.ethereum.on('accountsChanged', reload);
    window.ethereum.on('chainChanged',    reload);
    return () => {
      window.ethereum.removeListener('accountsChanged', reload);
      window.ethereum.removeListener('chainChanged',    reload);
    };
  }, []);

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <div className="bg-mesh" />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1e293b',
            color: '#f1f5f9',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '10px',
          },
        }}
      />
      <Routes>
        <Route path="/"                    element={<Landing />} />
        <Route path="/authority"           element={<AuthorityDashboard />} />
        <Route path="/vendor"              element={<VendorDashboard />} />
        <Route path="/verify"              element={<PublicVerify />} />
        <Route path="/verify/:licenseId"   element={<PublicVerify />} />
      </Routes>
    </BrowserRouter>
  );
}
