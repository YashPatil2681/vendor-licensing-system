# VendorChain — Blockchain-Based Street Vendor Licensing System

A full-stack, blockchain-powered street vendor license management system built on **Polygon Amoy Testnet**.

---

## 🏗️ Architecture

```
contracts/
  └── VendorLicensing.sol     ← Solidity Smart Contract (deploy via Remix)

backend/
  ├── server.js               ← Express + MongoDB
  ├── models/                 ← Vendor, License, Inspection
  ├── controllers/            ← API logic
  ├── routes/                 ← REST endpoints
  └── services/
      └── blockchainSync.js   ← Polls blockchain every 15s

frontend/
  ├── src/
  │   ├── App.jsx             ← Router + Landing + Auth
  │   ├── config.js           ← ABI + Contract + Network config
  │   ├── utils/web3.js       ← ethers.js v6 helpers
  │   └── components/
  │       ├── AuthorityDashboard.jsx
  │       ├── VendorDashboard.jsx
  │       └── PublicVerify.jsx
```

---

## 🚀 Setup Instructions

### Step 1 — Deploy Smart Contract

1. Open [Remix IDE](https://remix.ethereum.org)
2. Create new file → paste contents of `contracts/VendorLicensing.sol`
3. Compile with Solidity **0.8.20**
4. In **Deploy & Run**:
   - Environment: **Injected Provider - MetaMask**
   - Network: **Polygon Amoy Testnet** (chain ID: 80002)
   - Click **Deploy** → confirm in MetaMask
5. Copy the **deployed contract address**
6. Copy your **admin wallet address** (the deployer wallet)

### Step 2 — Configure Environment

**Backend** (`backend/.env`):
```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/vendor-licensing
CONTRACT_ADDRESS=0xYourDeployedContractAddress
RPC_URL=https://rpc-amoy.polygon.technology
```

**Frontend** (`frontend/.env`):
```
VITE_CONTRACT_ADDRESS=0xYourDeployedContractAddress
VITE_ADMIN_WALLET_ADDRESS=0xYourAdminWalletAddress
VITE_API_BASE_URL=http://localhost:5000
```

### Step 3 — Run the Project

```bash
# Terminal 1 — MongoDB
mongod

# Terminal 2 — Backend
cd backend
npm install
npm start

# Terminal 3 — Frontend
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

---

## 👥 User Roles

| Role | Access | Auth |
|------|--------|------|
| Municipal Authority | Full admin dashboard, approve/reject/revoke | MetaMask (admin wallet) |
| Street Vendor | Apply, view status, download QR | MetaMask (any wallet) |
| Public | Verify any license by ID or QR scan | No wallet needed |

---

## 📄 Smart Contract Functions

| Function | Access | Description |
|----------|--------|-------------|
| `registerVendor(...)` | Any wallet | Submit license application |
| `approveLicense(id)` | Admin | Activate license + assign number |
| `rejectLicense(id, reason)` | Admin | Revoke with reason |
| `revokeLicense(id)` | Admin | Revoke active license |
| `updateFoodSafetyRating(id, rating)` | Admin | Set 1–5 star rating |
| `checkAndExpireLicense(id)` | Public | Auto-expire if past date |
| `getLicenseById(id)` | View | Get full license |
| `getLicenseByWallet(addr)` | View | Get license by vendor |
| `getAllLicenses()` | View | Get all license IDs |

---

## 🔗 API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| `POST` | `/api/vendors` | Save vendor |
| `GET` | `/api/vendors` | List all vendors |
| `GET` | `/api/vendors/:wallet` | Get by wallet |
| `GET` | `/api/licenses` | List all licenses |
| `GET` | `/api/licenses/:id` | Get by ID (QR lookup) |
| `GET` | `/api/licenses/wallet/:wallet` | Get by vendor wallet |
| `GET` | `/api/inspections` | List all inspections |
| `POST` | `/api/inspections` | Create inspection record |
| `GET` | `/api/health` | Health check |

---

## 🔐 Security

- On-chain `onlyAdmin` modifier on all authority functions
- MetaMask signature required for login (`signMessage`)
- Auto-disconnect on wallet/chain switch
- Public verify page is fully read-only — no wallet needed
- All approvals/rejections permanently recorded on-chain

---

## 🛠️ Stack

- **Smart Contract**: Solidity 0.8.20, Polygon Amoy Testnet
- **Backend**: Node.js, Express, MongoDB, ethers.js v6
- **Frontend**: React 18, Vite, ethers.js v6, react-router-dom v6
- **UI**: Glassmorphism dark theme, react-hot-toast, qrcode.react
