const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("🚀 Deploying with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("💰 Account balance:", ethers.formatEther(balance), "POL");

  if (balance === 0n) {
    throw new Error("❌ Deployer wallet has 0 POL. Get testnet POL from https://faucet.polygon.technology/");
  }

  console.log("📦 Compiling and deploying VendorLicensing...");
  const VendorLicensing = await ethers.getContractFactory("VendorLicensing");
  const contract = await VendorLicensing.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("\n✅ VendorLicensing deployed to:", address);
  console.log("🔗 PolygonScan:", `https://amoy.polygonscan.com/address/${address}`);

  // ── Auto-update .env files ──────────────────────────────────────────────────
  const root = path.resolve(__dirname, "../..");

  const backendEnv  = path.join(root, "backend",  ".env");
  const frontendEnv = path.join(root, "frontend", ".env");

  function updateEnv(filePath, key, value) {
    if (!fs.existsSync(filePath)) {
      console.warn(`⚠️  ${filePath} not found — skipping auto-update`);
      return;
    }
    let content = fs.readFileSync(filePath, "utf8");
    const regex = new RegExp(`^${key}=.*$`, "m");
    if (regex.test(content)) {
      content = content.replace(regex, `${key}=${value}`);
    } else {
      content += `\n${key}=${value}`;
    }
    fs.writeFileSync(filePath, content, "utf8");
    console.log(`📝 Updated ${key} in ${filePath}`);
  }

  updateEnv(backendEnv,  "CONTRACT_ADDRESS",      address);
  updateEnv(frontendEnv, "VITE_CONTRACT_ADDRESS",  address);

  console.log("\n🎉 Done! Restart your backend server to pick up the new address.");
}

main().catch((err) => {
  console.error("❌ Deployment failed:", err.message);
  process.exit(1);
});
