# Architecture

## Contract Structure

```
contracts/
├── ForgetlessWallet.sol          # Main vault contract
├── interfaces/
│   └── IForgetlessWallet.sol     # Interface with types and events
└── mocks/
    └── MockERC20.sol             # Test token
```

## Core Components

### State Variables

```solidity
// User data mapped by credential ID
mapping(bytes => PasskeyUser) private _users;

// Balances: credentialId => token => amount
// address(0) represents ETH
mapping(bytes => mapping(address => uint256)) private _balances;

// EIP-712 domain separator for signature verification
bytes32 public immutable DOMAIN_SEPARATOR;
```

### Data Structures

#### PasskeyUser

```solidity
struct PasskeyUser {
    bytes32 publicKeyX;    // P256 public key X coordinate
    bytes32 publicKeyY;    // P256 public key Y coordinate
    uint256 nonce;         // Replay protection
    bool isRegistered;     // Registration status
}
```

#### WithdrawalRequest

```solidity
struct WithdrawalRequest {
    bytes credentialId;    // User's WebAuthn credential ID
    address token;         // Token address (address(0) for ETH)
    uint256 amount;        // Amount to withdraw
    address recipient;     // Destination address
    uint256 nonce;         // Must match user's current nonce
    uint256 deadline;      // Request expiration timestamp
}
```

## Signature Verification Flow

```
┌─────────────────┐
│  Frontend App   │
└────────┬────────┘
         │ 1. Build WithdrawalRequest
         ▼
┌─────────────────┐
│  WebAuthn API   │
└────────┬────────┘
         │ 2. Sign challenge with passkey
         ▼
┌─────────────────┐
│  Smart Contract │
└────────┬────────┘
         │ 3. Verify signature
         ▼
┌─────────────────┐
│  RIP-7212       │
│  Precompile     │
└─────────────────┘
```

### Challenge Construction (EIP-712)

```solidity
bytes32 structHash = keccak256(abi.encode(
    WITHDRAWAL_TYPEHASH,
    keccak256(request.credentialId),
    request.token,
    request.amount,
    request.recipient,
    request.nonce,
    request.deadline
));

bytes32 digest = keccak256(abi.encodePacked(
    "\x19\x01",
    DOMAIN_SEPARATOR,
    structHash
));
```

## WebAuthn Verification

The contract uses Solady's WebAuthn library which:

1. **Verifies authenticatorData flags**
   - User Present (UP) - always required
   - User Verified (UV) - required for withdrawals

2. **Validates clientDataJSON**
   - Type must be "webauthn.get"
   - Challenge must match expected value

3. **Verifies P256 signature**
   - Uses RIP-7212 precompile on supported chains
   - Falls back to Solidity implementation otherwise

## Security Patterns

### CEI (Checks-Effects-Interactions)

```solidity
function _validateAndExecuteWithdrawal(...) private {
    // CHECKS
    if (!user.isRegistered) revert UserNotRegistered();
    if (request.nonce != user.nonce) revert InvalidNonce();
    // ... more checks

    // EFFECTS
    user.nonce++;
    _balances[credentialId][token] -= amount;

    // INTERACTIONS
    if (isETH) {
        (bool success,) = recipient.call{value: amount}("");
    } else {
        IERC20(token).safeTransfer(recipient, amount);
    }
}
```

### Replay Protection

- **Nonce**: Each withdrawal increments user's nonce
- **Deadline**: Requests expire after specified timestamp
- **Domain Separator**: Includes chainId and contract address
