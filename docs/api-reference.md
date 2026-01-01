# API Reference

## Functions

### register

Registers a new passkey user with their P256 public key.

```solidity
function register(
    bytes calldata credentialId,
    bytes32 publicKeyX,
    bytes32 publicKeyY
) external
```

**Parameters:**

| Name | Type | Description |
|------|------|-------------|
| credentialId | bytes | WebAuthn credential ID (unique identifier) |
| publicKeyX | bytes32 | X coordinate of P256 public key |
| publicKeyY | bytes32 | Y coordinate of P256 public key |

**Reverts:**

- `InvalidCredentialId()` - if credentialId is empty
- `UserAlreadyRegistered()` - if credentialId already registered
- `InvalidPublicKey()` - if publicKeyX or publicKeyY is zero

**Events:**

```solidity
event UserRegistered(
    bytes32 indexed credentialIdHash,
    bytes credentialId,
    bytes32 publicKeyX,
    bytes32 publicKeyY
)
```

---

### depositETH

Deposits ETH to a registered user's account.

```solidity
function depositETH(bytes calldata credentialId) external payable
```

**Parameters:**

| Name | Type | Description |
|------|------|-------------|
| credentialId | bytes | Recipient's credential ID |

**Reverts:**

- `UserNotRegistered()` - if credentialId not registered
- `ZeroAmount()` - if msg.value is zero

**Events:**

```solidity
event ETHDeposited(
    bytes32 indexed credentialIdHash,
    address indexed depositor,
    uint256 amount
)
```

---

### depositToken

Deposits ERC20 tokens to a registered user's account.

```solidity
function depositToken(
    bytes calldata credentialId,
    address token,
    uint256 amount
) external
```

**Parameters:**

| Name | Type | Description |
|------|------|-------------|
| credentialId | bytes | Recipient's credential ID |
| token | address | ERC20 token contract address |
| amount | uint256 | Amount of tokens to deposit |

**Requirements:**

- Caller must have approved the contract to spend `amount` tokens

**Reverts:**

- `UserNotRegistered()` - if credentialId not registered
- `ZeroAmount()` - if amount is zero
- `InvalidToken()` - if token is address(0)

**Events:**

```solidity
event TokenDeposited(
    bytes32 indexed credentialIdHash,
    address indexed token,
    address indexed depositor,
    uint256 amount
)
```

---

### withdrawETH

Withdraws ETH from the caller's account using passkey signature.

```solidity
function withdrawETH(
    WithdrawalRequest calldata request,
    bytes calldata authData
) external
```

**Parameters:**

| Name | Type | Description |
|------|------|-------------|
| request | WithdrawalRequest | Withdrawal parameters |
| authData | bytes | Compact-encoded WebAuthn authentication data |

**WithdrawalRequest Structure:**

```solidity
struct WithdrawalRequest {
    bytes credentialId;    // User's credential ID
    address token;         // Must be address(0) for ETH
    uint256 amount;        // Amount to withdraw
    address recipient;     // Destination address
    uint256 nonce;         // Current nonce (from getNonce)
    uint256 deadline;      // Unix timestamp for expiration
}
```

**Reverts:**

- `UserNotRegistered()` - if credentialId not registered
- `InvalidNonce()` - if nonce doesn't match
- `DeadlineExpired()` - if deadline <= block.timestamp
- `ZeroAmount()` - if amount is zero
- `InvalidRecipient()` - if recipient is address(0)
- `InsufficientBalance()` - if balance < amount
- `InvalidSignature()` - if WebAuthn signature is invalid
- `TransferFailed()` - if ETH transfer fails

**Events:**

```solidity
event ETHWithdrawn(
    bytes32 indexed credentialIdHash,
    address indexed recipient,
    uint256 amount
)
```

---

### withdrawToken

Withdraws ERC20 tokens from the caller's account using passkey signature.

```solidity
function withdrawToken(
    WithdrawalRequest calldata request,
    bytes calldata authData
) external
```

**Parameters:**

Same as `withdrawETH`, but `request.token` should be the ERC20 contract address.

**Events:**

```solidity
event TokenWithdrawn(
    bytes32 indexed credentialIdHash,
    address indexed token,
    address indexed recipient,
    uint256 amount
)
```

---

## View Functions

### getETHBalance

Returns the ETH balance for a credential ID.

```solidity
function getETHBalance(bytes calldata credentialId) external view returns (uint256)
```

---

### getTokenBalance

Returns the token balance for a credential ID.

```solidity
function getTokenBalance(
    bytes calldata credentialId,
    address token
) external view returns (uint256)
```

---

### getUser

Returns user information for a credential ID.

```solidity
function getUser(bytes calldata credentialId) external view returns (
    bytes32 publicKeyX,
    bytes32 publicKeyY,
    uint256 nonce,
    bool isRegistered
)
```

---

### isUserRegistered

Checks if a credential ID is registered.

```solidity
function isUserRegistered(bytes calldata credentialId) external view returns (bool)
```

---

### getNonce

Returns the current nonce for a credential ID.

```solidity
function getNonce(bytes calldata credentialId) external view returns (uint256)
```

---

### DOMAIN_SEPARATOR

Returns the EIP-712 domain separator.

```solidity
function DOMAIN_SEPARATOR() external view returns (bytes32)
```

---

## Errors

| Error | Description |
|-------|-------------|
| `UserNotRegistered()` | Credential ID not registered |
| `UserAlreadyRegistered()` | Credential ID already exists |
| `InvalidPublicKey()` | Public key X or Y is zero |
| `InvalidSignature()` | WebAuthn signature verification failed |
| `InvalidNonce()` | Nonce doesn't match user's current nonce |
| `DeadlineExpired()` | Request deadline has passed |
| `InsufficientBalance()` | Not enough balance for withdrawal |
| `TransferFailed()` | ETH transfer failed |
| `InvalidCredentialId()` | Credential ID is empty |
| `ZeroAmount()` | Amount is zero |
| `InvalidRecipient()` | Recipient is address(0) |
| `InvalidToken()` | Token is address(0) |
| `UseDepositETH()` | Direct ETH transfer rejected |
