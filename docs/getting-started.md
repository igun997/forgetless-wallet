# Getting Started

## Prerequisites

- Node.js >= 18.0.0
- Bun (recommended) or npm/yarn

## Installation

```bash
# Clone the repository
git clone https://github.com/your-repo/forgetless-wallet.git
cd forgetless-wallet

# Install dependencies
bun install
```

## Development Commands

```bash
# Compile contracts
bun run compile

# Run tests
bun test

# Run tests with coverage
bun run test:coverage

# Run tests with gas reporting
bun run test:gas

# Start local node
bun run node

# Deploy to local node
bun run deploy:local
```

## Configuration

This project uses Hardhat Vars for secure configuration (no `.env` files).

### Setting Variables

```bash
# Required for deployment
bunx hardhat vars set DEPLOYER_PRIVATE_KEY

# Required for contract verification
bunx hardhat vars set BASESCAN_API_KEY
```

### Viewing Variables

```bash
bunx hardhat vars list
```

## User Flow

### 1. Registration

```javascript
// Frontend: Create passkey with WebAuthn
const credential = await navigator.credentials.create({
  publicKey: {
    challenge: new Uint8Array(32),
    rp: { name: "Forgetless Wallet" },
    user: { id: userId, name: username, displayName: username },
    pubKeyCredParams: [{ alg: -7, type: "public-key" }], // ES256 (P-256)
  }
});

// Extract public key coordinates (x, y) from credential
const publicKeyX = extractX(credential.response.getPublicKey());
const publicKeyY = extractY(credential.response.getPublicKey());

// Register on-chain
await wallet.register(credentialId, publicKeyX, publicKeyY);
```

### 2. Deposit

```javascript
// Anyone can deposit to a registered user
await wallet.depositETH(credentialId, { value: ethers.parseEther("1") });

// Or deposit ERC20 tokens
await token.approve(walletAddress, amount);
await wallet.depositToken(credentialId, tokenAddress, amount);
```

### 3. Withdrawal

```javascript
// Build withdrawal request
const request = {
  credentialId: credentialId,
  token: ethers.ZeroAddress, // ETH
  amount: ethers.parseEther("0.5"),
  recipient: recipientAddress,
  nonce: await wallet.getNonce(credentialId),
  deadline: Math.floor(Date.now() / 1000) + 3600, // 1 hour
};

// Sign with passkey (WebAuthn)
const authData = await signWithPasskey(request);

// Execute withdrawal
await wallet.withdrawETH(request, authData);
```
