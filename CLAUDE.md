# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Forgetless Wallet - A permissionless vault contract where users are identified by WebAuthn passkeys (P256) instead of Ethereum addresses. Targeting Base network with RIP-7212 precompile for efficient signature verification.

## Commands

```bash
# Install dependencies
bun install

# Compile contracts
bun run compile

# Run all tests
bun test

# Run single test file
bunx hardhat test test/ForgetlessWallet.test.ts

# Run tests with coverage
bun run test:coverage

# Run tests with gas reporting
bun run test:gas

# Start local node (terminal 1)
bun run node

# Deploy to local node (terminal 2)
bun run deploy:local

# Deploy to networks (Base recommended for P256 support)
bun run deploy:base-sepolia
bun run deploy:base

# Verify contracts
bunx hardhat verify --network <network> <CONTRACT_ADDRESS>

# Clean build artifacts
bun run clean
```

## Contract Architecture

### ForgetlessWallet.sol

Core vault contract with passkey authentication:

- **Registration**: Users register with credentialId + P256 public key (x, y)
- **Deposits**: Anyone can deposit ETH/ERC20 to any registered user
- **Withdrawals**: Only passkey holder can withdraw via WebAuthn signature

Key state:
```solidity
mapping(bytes credentialId => PasskeyUser) users;
mapping(bytes credentialId => mapping(address token => uint256)) balances;
```

### WebAuthn Verification

Uses [solady](https://github.com/vectorized/solady)'s WebAuthn library:
- Verifies authenticatorData, clientDataJSON, and P256 signature
- Uses RIP-7212 precompile (0x100) on Base for gas-efficient verification
- Falls back to Solidity verifier on other chains

### Withdrawal Flow

1. Frontend builds `WithdrawalRequest` struct
2. Creates EIP-712 challenge from request
3. User signs challenge with passkey
4. Contract verifies WebAuthn signature against stored public key
5. Transfers funds if valid

## Testing

Tests use `elliptic` library for P256 key generation:

```typescript
import { ec as EC } from 'elliptic';
const p256 = new EC('p256');

function generatePasskey() {
  const keyPair = p256.genKeyPair();
  return {
    privateKey: keyPair,
    publicKeyX: '0x' + keyPair.getPublic().getX().toString('hex').padStart(64, '0'),
    publicKeyY: '0x' + keyPair.getPublic().getY().toString('hex').padStart(64, '0'),
  };
}
```

## Network Configuration

| Network     | Chain ID  | P256 Support |
|-------------|-----------|--------------|
| base        | 8453      | RIP-7212     |
| baseSepolia | 84532     | RIP-7212     |
| mainnet     | 1         | Fallback     |
| sepolia     | 11155111  | Fallback     |

## Key Dependencies

- `solady` - WebAuthn and P256 verification
- `@openzeppelin/contracts` - SafeERC20, ReentrancyGuard
- `elliptic` (dev) - P256 key generation for tests

## Required Variables for Deployment

```bash
bunx hardhat vars set DEPLOYER_PRIVATE_KEY    # Required for any deployment
bunx hardhat vars set BASESCAN_API_KEY        # For Base verification
```
