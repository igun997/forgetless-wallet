# Deployment

## Prerequisites

1. Set deployer private key:
```bash
bunx hardhat vars set DEPLOYER_PRIVATE_KEY
```

2. Set block explorer API key (for verification):
```bash
bunx hardhat vars set BASESCAN_API_KEY
```

## Deployment Commands

### Local Development

```bash
# Terminal 1: Start local node
bun run node

# Terminal 2: Deploy
bun run deploy:local
```

### Base Sepolia (Testnet)

```bash
bun run deploy:base-sepolia
```

Get testnet ETH:
- Bridge from Sepolia: https://bridge.base.org
- Faucet: https://www.coinbase.com/faucets/base-ethereum-goerli-faucet

### Base Mainnet

```bash
bun run deploy:base
```

## Contract Verification

After deployment, verify the contract:

```bash
bunx hardhat verify --network base <CONTRACT_ADDRESS>
```

Or for Base Sepolia:

```bash
bunx hardhat verify --network baseSepolia <CONTRACT_ADDRESS>
```

## Deployment Output

```
Deploying contracts with account: 0x...
Network: baseSepolia
Account balance: 0.1 ETH

Deploying ForgetlessWallet contract...

ForgetlessWallet deployed to: 0x...
Domain Separator: 0x...

Waiting for block confirmations...
Confirmed!

To verify the contract, run:
npx hardhat verify --network baseSepolia 0x...

Deployment complete!
```

## Post-Deployment Checklist

- [ ] Verify contract on block explorer
- [ ] Test registration with a passkey
- [ ] Test small deposit (ETH)
- [ ] Test small deposit (ERC20)
- [ ] Test withdrawal (requires frontend)
- [ ] Update frontend with new contract address
- [ ] Update documentation with deployed addresses

## Deployed Addresses

| Network | Address | Explorer |
|---------|---------|----------|
| Base Sepolia | `0xe28B90cb851c9bc144e3Ad0737310ABCF6f13c91` | [View on BaseScan](https://sepolia.basescan.org/address/0xe28B90cb851c9bc144e3Ad0737310ABCF6f13c91) |
| Base Mainnet | TBD | [BaseScan](https://basescan.org) |

## Contract ABI

The contract ABI is available at [abi.json](abi.json).

## Frontend Application

| Environment | URL |
|-------------|-----|
| Production | [https://wallet.enitip.com](https://wallet.enitip.com) |

## Source Code

GitHub: [https://github.com/igun997/forgetless-wallet](https://github.com/igun997/forgetless-wallet)

## Network Configuration

The contract is configured for:

| Network | Chain ID | RPC URL |
|---------|----------|---------|
| Base | 8453 | https://mainnet.base.org |
| Base Sepolia | 84532 | https://sepolia.base.org |
| Ethereum | 1 | https://eth.drpc.org |
| Sepolia | 11155111 | https://rpc.sepolia.org |

Custom RPC URLs can be set via Hardhat vars:

```bash
bunx hardhat vars set BASE_RPC_URL "https://your-rpc.com"
```
