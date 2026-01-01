# Security

## Security Model

### Trust Assumptions

1. **WebAuthn Authenticator**: The contract relies on the authenticator (browser, device) to enforce origin binding. The contract does NOT verify the origin in clientDataJSON.

2. **Frontend Application**: Users must interact through a trusted frontend that correctly constructs WebAuthn challenges.

3. **P256 Cryptography**: Security depends on the secp256r1 (P-256) elliptic curve remaining secure.

## Known Limitations

### Origin/RP ID Not Verified On-Chain

The contract does NOT verify:
- The `origin` field in clientDataJSON
- The `rpIdHash` in authenticatorData

This is by design, as on-chain origin verification is impractical. The WebAuthn authenticator is responsible for enforcing these checks.

**Mitigation**: Use authenticators that properly enforce origin binding (iCloud Keychain, Google Password Manager).

### Permissionless Registration

Anyone can call `register()` with arbitrary public keys. This means:
- Ecosystem pollution is possible
- Storage griefing is limited by gas costs

**Mitigation**: Gas costs naturally limit spam. Consider adding rate limiting or deposits in future versions.

## Security Features

### Replay Protection

| Mechanism | Description |
|-----------|-------------|
| Nonce | Each withdrawal increments the user's nonce |
| Deadline | Requests expire after specified timestamp |
| Domain Separator | Includes chainId and contract address |

### Signature Malleability

The P256 library (Solady) rejects signatures where `s > N/2` to prevent malleability attacks.

### Reentrancy Protection

- `ReentrancyGuard` modifier on all withdrawal functions
- CEI (Checks-Effects-Interactions) pattern followed
- State updated before external calls

### Safe Token Transfers

- Uses OpenZeppelin's `SafeERC20` for all token operations
- Handles non-standard ERC20 implementations

## Supported Token Types

| Token Type | Supported | Notes |
|------------|-----------|-------|
| Standard ERC20 | Yes | USDC, USDT, DAI, etc. |
| 6 decimals | Yes | USDC, USDT |
| 8 decimals | Yes | WBTC |
| 18 decimals | Yes | DAI, WETH |
| Any decimals | Yes | Contract stores raw amounts |
| Fee-on-transfer | No | Would cause accounting issues |
| Rebasing tokens | No | Balance changes unexpectedly |

## Audit Status

This contract has not been audited. Use at your own risk.

## Bug Bounty

Not yet established. Contact the team for responsible disclosure.

## Emergency Procedures

This contract is permissionless with no admin controls:
- No pause functionality
- No upgrade mechanism
- No fund recovery

**If a vulnerability is discovered**, users should:
1. Withdraw all funds immediately
2. Do not deposit new funds
3. Wait for a new contract deployment

## Best Practices for Users

1. **Only use trusted frontends** - The contract relies on correct challenge construction
2. **Verify transaction details** - Check recipient, amount, and deadline before signing
3. **Use hardware passkeys** - More secure than software-based authenticators
4. **Keep nonce in mind** - Transactions must be executed in order
