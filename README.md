# Forgetless Wallet

A permissionless vault smart contract where users are identified by WebAuthn passkeys (Google Passkey) instead of traditional Ethereum addresses.

**Live App**: [https://wallet.enitip.com](https://wallet.enitip.com)

**Documentation**: [https://github.com/igun997/forgetless-wallet/tree/main/docs](https://github.com/igun997/forgetless-wallet/tree/main/docs)

## Overview

Forgetless Wallet allows users to:

- **Register** with their Google Passkey (WebAuthn P256 credentials)
- **Receive deposits** from any wallet (ETH and ERC20 tokens)
- **Withdraw funds** by signing with their passkey - no private keys needed!

## Key Features

| Feature | Description |
|---------|-------------|
| Passkey Authentication | Users identified by P256 public keys, not EOA addresses |
| Multi-Token Support | Supports ETH and any ERC20 token (USDC, USDT, DAI, etc.) |
| Permissionless | No admin controls, fully decentralized |
| Gas Efficient | Uses RIP-7212 precompile on Base for P256 verification |

## How It Works

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   User creates  │     │  Anyone sends   │     │  User signs     │
│   passkey &     │────▶│  ETH/tokens to  │────▶│  withdrawal     │
│   registers     │     │  credential ID  │     │  with passkey   │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

1. **Register**: Create a passkey and register your P256 public key on-chain
2. **Deposit**: Anyone can deposit ETH or ERC20 tokens to your credential ID
3. **Withdraw**: Sign a withdrawal request with your passkey to claim funds

## Supported Networks

| Network | Chain ID | P256 Support | Status |
|---------|----------|--------------|--------|
| Base | 8453 | RIP-7212 (native) | Recommended |
| Base Sepolia | 84532 | RIP-7212 (native) | Testnet |
| Ethereum | 1 | Solidity fallback | Supported |
| Sepolia | 11155111 | Solidity fallback | Testnet |

## Quick Start

### Installation

```bash
git clone https://github.com/igun997/forgetless-wallet.git
cd forgetless-wallet
bun install
```

### Development Commands

```bash
# Compile contracts
bun run compile

# Run tests
bun test

# Run tests with coverage
bun run test:coverage

# Start local node
bun run node

# Deploy to local node
bun run deploy:local

# Deploy to Base Sepolia
bun run deploy:base-sepolia

# Deploy to Base Mainnet
bun run deploy:base
```

## Project Structure

```
├── contracts/
│   ├── ForgetlessWallet.sol          # Main vault contract
│   ├── interfaces/
│   │   └── IForgetlessWallet.sol     # Interface & types
│   └── mocks/
│       └── MockERC20.sol             # Test token
├── docs/                              # GitBook documentation
├── scripts/
│   └── deploy.ts                      # Deployment script
├── test/
│   └── ForgetlessWallet.test.ts      # Test suite
└── hardhat.config.ts                  # Hardhat configuration
```

## Contract API

### Registration

```solidity
function register(
    bytes calldata credentialId,
    bytes32 publicKeyX,
    bytes32 publicKeyY
) external
```

### Deposits

```solidity
// Deposit ETH
function depositETH(bytes calldata credentialId) external payable

// Deposit ERC20 tokens
function depositToken(
    bytes calldata credentialId,
    address token,
    uint256 amount
) external
```

### Withdrawals

```solidity
// Withdraw ETH with passkey signature
function withdrawETH(
    WithdrawalRequest calldata request,
    bytes calldata authData
) external

// Withdraw tokens with passkey signature
function withdrawToken(
    WithdrawalRequest calldata request,
    bytes calldata authData
) external
```

### View Functions

```solidity
function getETHBalance(bytes calldata credentialId) external view returns (uint256)
function getTokenBalance(bytes calldata credentialId, address token) external view returns (uint256)
function getNonce(bytes calldata credentialId) external view returns (uint256)
function isUserRegistered(bytes calldata credentialId) external view returns (bool)
```

## Deployment

### Prerequisites

```bash
# Set deployer private key
bunx hardhat vars set DEPLOYER_PRIVATE_KEY

# Set BaseScan API key for verification
bunx hardhat vars set BASESCAN_API_KEY
```

### Deploy to Base

```bash
# Testnet
bun run deploy:base-sepolia

# Mainnet
bun run deploy:base
```

### Verify Contract

```bash
bunx hardhat verify --network base <CONTRACT_ADDRESS>
```

## Security

### Trust Model

- WebAuthn origin/RP ID verification is NOT performed on-chain
- Contract relies on authenticator/browser to enforce origin binding
- Users MUST interact only through trusted frontends

### Security Features

- Nonce-based replay protection
- EIP-712 domain separator for cross-chain protection
- ReentrancyGuard on all withdrawal functions
- SafeERC20 for token transfers

### Supported Tokens

| Token Type | Supported |
|------------|-----------|
| Standard ERC20 | Yes |
| 6/8/18 decimals | Yes |
| Fee-on-transfer | No |
| Rebasing tokens | No |

## Dependencies

- [Solady](https://github.com/vectorized/solady) - WebAuthn & P256 verification
- [OpenZeppelin](https://github.com/OpenZeppelin/openzeppelin-contracts) - SafeERC20, ReentrancyGuard

## License

MIT
