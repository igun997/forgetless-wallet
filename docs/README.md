# Forgetless Wallet

A permissionless vault smart contract where users are identified by WebAuthn passkeys (Google Passkey) instead of traditional Ethereum addresses.

**GitHub**: [https://github.com/igun997/forgetless-wallet](https://github.com/igun997/forgetless-wallet)

**Live App**: [https://wallet.enitip.com](https://wallet.enitip.com)

## Overview

Forgetless Wallet allows users to:

- **Register** with their Google Passkey (WebAuthn P256 credentials)
- **Receive deposits** from any wallet (ETH and ERC20 tokens)
- **Withdraw funds** by signing with their passkey

## Key Features

| Feature | Description |
|---------|-------------|
| Passkey Authentication | Users identified by P256 public keys, not EOA addresses |
| Multi-Token Support | Supports ETH and any ERC20 token (USDC, USDT, DAI, etc.) |
| Permissionless | No admin controls, fully decentralized |
| Gas Efficient | Uses RIP-7212 precompile on Base for P256 verification |

## Supported Networks

| Network | Chain ID | P256 Support |
|---------|----------|--------------|
| Base | 8453 | RIP-7212 (native) |
| Base Sepolia | 84532 | RIP-7212 (native) |
| Ethereum | 1 | Solidity fallback |
| Sepolia | 11155111 | Solidity fallback |

## Quick Links

- [Getting Started](getting-started.md)
- [API Reference](api-reference.md)
- [Security Considerations](security.md)
