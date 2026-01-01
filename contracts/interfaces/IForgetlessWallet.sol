// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title IForgetlessWallet Interface
/// @notice Interface for the Forgetless Wallet - a passkey-authenticated vault
interface IForgetlessWallet {
    // ============ Structs ============

    /// @notice Represents a registered passkey user
    struct PasskeyUser {
        bytes32 publicKeyX;
        bytes32 publicKeyY;
        uint256 nonce;
        bool isRegistered;
    }

    /// @notice Withdrawal request parameters
    struct WithdrawalRequest {
        bytes credentialId;
        address token;
        uint256 amount;
        address recipient;
        uint256 nonce;
        uint256 deadline;
    }

    // ============ Events ============

    /// @notice Emitted when a new passkey user is registered
    event UserRegistered(
        bytes32 indexed credentialIdHash,
        bytes credentialId,
        bytes32 publicKeyX,
        bytes32 publicKeyY
    );

    /// @notice Emitted when ETH is deposited
    event ETHDeposited(
        bytes32 indexed credentialIdHash,
        address indexed depositor,
        uint256 amount
    );

    /// @notice Emitted when ERC20 tokens are deposited
    event TokenDeposited(
        bytes32 indexed credentialIdHash,
        address indexed token,
        address indexed depositor,
        uint256 amount
    );

    /// @notice Emitted when ETH is withdrawn
    event ETHWithdrawn(
        bytes32 indexed credentialIdHash,
        address indexed recipient,
        uint256 amount
    );

    /// @notice Emitted when ERC20 tokens are withdrawn
    event TokenWithdrawn(
        bytes32 indexed credentialIdHash,
        address indexed token,
        address indexed recipient,
        uint256 amount
    );

    // ============ Errors ============

    error UserNotRegistered();
    error UserAlreadyRegistered();
    error InvalidPublicKey();
    error InvalidSignature();
    error InvalidNonce();
    error DeadlineExpired();
    error InsufficientBalance();
    error TransferFailed();
    error InvalidCredentialId();
    error ZeroAmount();
    error InvalidRecipient();
    error InvalidToken();
    error UseDepositETH();

    // ============ Registration ============

    /// @notice Register a new passkey user
    /// @param credentialId The WebAuthn credential ID
    /// @param publicKeyX The X coordinate of the P256 public key
    /// @param publicKeyY The Y coordinate of the P256 public key
    function register(
        bytes calldata credentialId,
        bytes32 publicKeyX,
        bytes32 publicKeyY
    ) external;

    // ============ Deposits ============

    /// @notice Deposit ETH to a user's account
    /// @param credentialId The recipient's credential ID
    function depositETH(bytes calldata credentialId) external payable;

    /// @notice Deposit ERC20 tokens to a user's account
    /// @param credentialId The recipient's credential ID
    /// @param token The ERC20 token address
    /// @param amount The amount to deposit
    function depositToken(
        bytes calldata credentialId,
        address token,
        uint256 amount
    ) external;

    // ============ Withdrawals ============

    /// @notice Withdraw ETH with passkey signature
    /// @param request The withdrawal request parameters
    /// @param authData Encoded WebAuthn authentication data
    function withdrawETH(
        WithdrawalRequest calldata request,
        bytes calldata authData
    ) external;

    /// @notice Withdraw ERC20 tokens with passkey signature
    /// @param request The withdrawal request parameters
    /// @param authData Encoded WebAuthn authentication data
    function withdrawToken(
        WithdrawalRequest calldata request,
        bytes calldata authData
    ) external;

    // ============ View Functions ============

    /// @notice Get a user's ETH balance
    function getETHBalance(bytes calldata credentialId) external view returns (uint256);

    /// @notice Get a user's ERC20 token balance
    function getTokenBalance(
        bytes calldata credentialId,
        address token
    ) external view returns (uint256);

    /// @notice Get user information
    function getUser(bytes calldata credentialId)
        external
        view
        returns (
            bytes32 publicKeyX,
            bytes32 publicKeyY,
            uint256 nonce,
            bool isRegistered
        );

    /// @notice Check if a credential ID is registered
    function isUserRegistered(bytes calldata credentialId) external view returns (bool);

    /// @notice Get the current nonce for a user
    function getNonce(bytes calldata credentialId) external view returns (uint256);

    /// @notice Get the domain separator for EIP-712 signing
    function DOMAIN_SEPARATOR() external view returns (bytes32);
}
