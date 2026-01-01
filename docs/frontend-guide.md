# Frontend Development Guide

This document outlines the components and functionality required for the Forgetless Wallet frontend application.

## Technology Requirements

### Required Libraries

| Category | Purpose |
|----------|---------|
| WebAuthn API | Browser native API for passkey creation and signing |
| Web3 Provider | Ethereum interaction (ethers.js or viem recommended) |
| P256 Key Parsing | Extract X/Y coordinates from COSE public key |
| EIP-712 Signing | Build typed data for withdrawal challenges |

### Browser Compatibility

- Chrome 67+
- Safari 14+
- Firefox 60+
- Edge 79+

Passkeys require HTTPS in production (localhost allowed for development).

---

## Pages/Views

### 1. Landing Page

**Purpose**: Introduction and entry point

**Elements**:
- App title and description
- "Get Started" or "Create Wallet" button
- "Connect Existing Wallet" option
- Network indicator (Base/Base Sepolia)
- Link to documentation

---

### 2. Registration Page

**Purpose**: Create new passkey and register on-chain

**User Flow**:
1. User enters a display name (for passkey identification)
2. User clicks "Create Passkey"
3. Browser prompts for biometric/PIN authentication
4. Frontend extracts credential ID and public key coordinates
5. User confirms registration transaction
6. Display success with credential ID

**Required Elements**:
- Display name input field
- "Create Passkey" button
- Loading state during WebAuthn prompt
- Transaction confirmation dialog
- Success/error feedback
- Credential ID display (for receiving deposits)

**Contract Interaction**:
- Call `register(credentialId, publicKeyX, publicKeyY)`

**Data to Extract from WebAuthn Response**:
- `credential.rawId` → credentialId (bytes)
- Public key X coordinate (bytes32)
- Public key Y coordinate (bytes32)

---

### 3. Dashboard Page

**Purpose**: Main wallet interface after registration

**Required Sections**:

#### A. Balance Display
- ETH balance
- Token balances (at minimum: USDC, USDT, DAI)
- Option to add custom token by address
- USD value display (optional, requires price API)

#### B. Receive Section
- Display credential ID (hex format)
- QR code for credential ID
- Copy button
- Instructions for depositors

#### C. Quick Actions
- Deposit button (redirects to deposit flow)
- Withdraw button (redirects to withdrawal flow)
- Transaction history link

**Contract Interactions**:
- Call `getETHBalance(credentialId)`
- Call `getTokenBalance(credentialId, tokenAddress)` for each token
- Call `getNonce(credentialId)` for display

---

### 4. Deposit Page

**Purpose**: Allow users to deposit funds to any credential ID

**Required Elements**:

#### For ETH Deposits
- Credential ID input (with validation)
- Amount input (ETH)
- "Deposit ETH" button
- Transaction status feedback

#### For Token Deposits
- Credential ID input
- Token selector dropdown
- Custom token address input option
- Amount input
- Token approval button (if needed)
- "Deposit Token" button
- Transaction status feedback

**Validation**:
- Check if credential ID is registered via `isUserRegistered(credentialId)`
- Check token allowance before deposit
- Validate amount > 0

**Contract Interactions**:
- Call `depositETH(credentialId)` with value
- Call `token.approve(walletAddress, amount)` if needed
- Call `depositToken(credentialId, tokenAddress, amount)`

---

### 5. Withdrawal Page

**Purpose**: Withdraw funds using passkey signature

**Required Elements**:

#### Withdrawal Form
- Asset selector (ETH or token dropdown)
- Amount input
- Recipient address input
- Max button (fills maximum balance)
- Deadline selector (1 hour, 6 hours, 24 hours)

#### Signing Flow
- "Sign with Passkey" button
- WebAuthn prompt handling
- Transaction submission
- Status feedback

**User Flow**:
1. User selects asset and enters amount
2. User enters recipient address
3. User clicks "Sign with Passkey"
4. Browser prompts for biometric/PIN
5. Frontend builds WebAuthn signature
6. Transaction submitted to contract
7. Display success/failure

**Contract Interactions**:
- Call `getNonce(credentialId)` to get current nonce
- Build `WithdrawalRequest` struct
- Create EIP-712 challenge hash
- Get WebAuthn signature
- Call `withdrawETH(request, authData)` or `withdrawToken(request, authData)`

---

### 6. Transaction History Page

**Purpose**: Display past transactions

**Required Elements**:
- List of deposits (incoming)
- List of withdrawals (outgoing)
- Filter by asset type
- Transaction hash links to block explorer
- Timestamp display
- Amount and asset display

**Data Source**:
- Index contract events: `Deposited`, `Withdrawn`
- Filter by credential ID

---

## Components

### Shared Components

| Component | Purpose |
|-----------|---------|
| NetworkBadge | Display current network (Base/Base Sepolia) |
| ConnectButton | Web3 wallet connection |
| TransactionStatus | Loading/success/error states |
| CredentialIdDisplay | Formatted credential ID with copy button |
| TokenIcon | Display token logo |
| AmountInput | Number input with max button and validation |
| AddressInput | Ethereum address input with validation |

### Layout Components

| Component | Purpose |
|-----------|---------|
| Header | Logo, navigation, network badge |
| Footer | Links, documentation, GitHub |
| Sidebar | Navigation menu (if applicable) |
| PageContainer | Consistent page wrapper |

### Modal Components

| Component | Purpose |
|-----------|---------|
| PasskeyPrompt | Instructions during WebAuthn authentication |
| TransactionConfirm | Review transaction before signing |
| SuccessModal | Display success with transaction link |
| ErrorModal | Display error with retry option |

---

## State Management

### Required State

| State | Description |
|-------|-------------|
| credentialId | Current user's credential ID (from localStorage/session) |
| isRegistered | Boolean - user registration status |
| ethBalance | Current ETH balance |
| tokenBalances | Map of token address to balance |
| currentNonce | Current withdrawal nonce |
| pendingTx | Current pending transaction hash |

### Persistence

- Store credential ID in localStorage after registration
- Clear on "disconnect" action
- Validate stored credential ID on app load

---

## WebAuthn Integration Points

### Registration (Create Credential)

**Input Required**:
- RP ID (domain name)
- RP name (app name)
- User ID (can be random bytes)
- User name/display name
- Challenge (can be random for registration)
- Algorithm: ES256 (-7)

**Output to Parse**:
- Credential ID (rawId)
- Public key (from attestationObject → authData → credentialPublicKey)
- Extract X and Y coordinates from COSE key format

### Withdrawal Signing (Get Assertion)

**Input Required**:
- Challenge (EIP-712 hash of WithdrawalRequest)
- Allow credentials (user's credential ID)
- RP ID

**Output to Parse**:
- authenticatorData
- clientDataJSON
- signature (r, s values)

---

## EIP-712 Domain

```
Domain Name: "ForgetlessWallet"
Domain Version: "1"
Chain ID: Network chain ID
Verifying Contract: Deployed contract address
```

### WithdrawalRequest Type

Fields in order:
1. credentialId (bytes)
2. token (address)
3. amount (uint256)
4. recipient (address)
5. nonce (uint256)
6. deadline (uint256)

---

## Error Handling

### User-Facing Errors

| Error | User Message |
|-------|--------------|
| UserNotRegistered | "This credential is not registered. Please register first." |
| InsufficientBalance | "Insufficient balance for this withdrawal." |
| InvalidSignature | "Passkey signature verification failed. Please try again." |
| DeadlineExpired | "Transaction deadline has expired. Please try again." |
| InvalidRecipient | "Invalid recipient address." |
| CredentialIdAlreadyRegistered | "This passkey is already registered." |

### WebAuthn Errors

| Error | Handling |
|-------|----------|
| NotAllowedError | User cancelled - show retry option |
| SecurityError | Not on HTTPS - show warning |
| NotSupportedError | Browser doesn't support WebAuthn |

---

## Supported Tokens Configuration

Maintain a list of supported tokens with:
- Token address per network
- Token symbol
- Token decimals
- Token logo URL

**Minimum tokens to support**:
- USDC
- USDT
- DAI
- WETH

Allow users to add custom tokens by address.

---

## Network Configuration

| Network | Chain ID | Contract Address | Block Explorer |
|---------|----------|------------------|----------------|
| Base | 8453 | TBD | basescan.org |
| Base Sepolia | 84532 | TBD | sepolia.basescan.org |

---

## Security Considerations

### Frontend Security

- Validate all user inputs
- Never store private keys (passkeys are hardware-bound)
- Use HTTPS in production
- Validate contract addresses
- Check network before transactions
- Display transaction details before signing

### Credential ID Handling

- Credential ID is public (like an address)
- Safe to display and share for receiving deposits
- Store in localStorage (not sensitive)

---

## Testing Checklist

### Registration Flow
- [ ] Create passkey successfully
- [ ] Handle user cancellation
- [ ] Display correct credential ID after registration
- [ ] Persist credential ID to storage

### Deposit Flow
- [ ] Validate credential ID exists
- [ ] ETH deposit works
- [ ] Token approval works
- [ ] Token deposit works
- [ ] Handle insufficient balance

### Withdrawal Flow
- [ ] Build correct EIP-712 challenge
- [ ] WebAuthn signing works
- [ ] ETH withdrawal works
- [ ] Token withdrawal works
- [ ] Handle signature errors
- [ ] Handle deadline expiry

### General
- [ ] Network switching works
- [ ] Transaction history loads
- [ ] Balance updates after transactions
- [ ] Error messages display correctly
- [ ] Loading states work properly

---

## Deployment

### Environment Variables

| Variable | Description |
|----------|-------------|
| CONTRACT_ADDRESS | Deployed ForgetlessWallet address |
| CHAIN_ID | Target network chain ID |
| RPC_URL | Ethereum RPC endpoint |
| BLOCK_EXPLORER_URL | Block explorer base URL |

### Build Considerations

- Ensure WebAuthn polyfill for older browsers (if needed)
- Configure CORS for RPC endpoints
- Set up proper CSP headers
- Enable HTTPS
