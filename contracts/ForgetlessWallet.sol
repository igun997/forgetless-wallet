// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import {WebAuthn, WebAuthnAuth} from "solady/src/utils/g/WebAuthn.sol";
import {IForgetlessWallet} from "./interfaces/IForgetlessWallet.sol";

/// @title ForgetlessWallet
/// @notice A permissionless vault where users are identified by WebAuthn passkeys
/// @dev Uses RIP-7212 P256 precompile on Base for signature verification.
///      Falls back to Solidity P256 verifier on other chains.
/// @custom:security-contact security@forgetless.wallet
///
/// SECURITY NOTES:
/// - WebAuthn origin/RP ID verification is NOT performed on-chain
/// - Contract relies on authenticator/browser to enforce origin binding
/// - Users MUST interact only through trusted frontends
/// - Permissionless registration allows anyone to register arbitrary public keys
contract ForgetlessWallet is IForgetlessWallet, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ Constants ============

    /// @notice Type hash for withdrawal request (EIP-712 style)
    bytes32 public constant WITHDRAWAL_TYPEHASH = keccak256(
        "WithdrawalRequest(bytes32 credentialIdHash,address token,uint256 amount,address recipient,uint256 nonce,uint256 deadline)"
    );

    // ============ State Variables ============

    /// @notice Credential ID => User data
    mapping(bytes => PasskeyUser) private _users;

    /// @notice Credential ID => Token Address => Balance (address(0) for ETH)
    mapping(bytes => mapping(address => uint256)) private _balances;

    /// @notice EIP-712 domain separator
    bytes32 public immutable DOMAIN_SEPARATOR;

    // ============ Constructor ============

    constructor() {
        DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("ForgetlessWallet"),
                keccak256("1"),
                block.chainid,
                address(this)
            )
        );
    }

    // ============ Registration ============

    /// @inheritdoc IForgetlessWallet
    function register(
        bytes calldata credentialId,
        bytes32 publicKeyX,
        bytes32 publicKeyY
    ) external {
        if (credentialId.length == 0) revert InvalidCredentialId();
        if (_users[credentialId].isRegistered) revert UserAlreadyRegistered();
        if (publicKeyX == bytes32(0) || publicKeyY == bytes32(0)) revert InvalidPublicKey();

        _users[credentialId] = PasskeyUser({
            publicKeyX: publicKeyX,
            publicKeyY: publicKeyY,
            nonce: 0,
            isRegistered: true
        });

        emit UserRegistered(
            keccak256(credentialId),
            credentialId,
            publicKeyX,
            publicKeyY
        );
    }

    // ============ Deposits ============

    /// @inheritdoc IForgetlessWallet
    function depositETH(bytes calldata credentialId) external payable {
        if (!_users[credentialId].isRegistered) revert UserNotRegistered();
        if (msg.value == 0) revert ZeroAmount();

        _balances[credentialId][address(0)] += msg.value;

        emit ETHDeposited(
            keccak256(credentialId),
            msg.sender,
            msg.value
        );
    }

    /// @inheritdoc IForgetlessWallet
    function depositToken(
        bytes calldata credentialId,
        address token,
        uint256 amount
    ) external {
        if (!_users[credentialId].isRegistered) revert UserNotRegistered();
        if (amount == 0) revert ZeroAmount();
        if (token == address(0)) revert InvalidToken();

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        _balances[credentialId][token] += amount;

        emit TokenDeposited(
            keccak256(credentialId),
            token,
            msg.sender,
            amount
        );
    }

    // ============ Withdrawals ============

    /// @inheritdoc IForgetlessWallet
    function withdrawETH(
        WithdrawalRequest calldata request,
        bytes calldata authData
    ) external nonReentrant {
        _validateAndExecuteWithdrawal(request, authData, true);
    }

    /// @inheritdoc IForgetlessWallet
    function withdrawToken(
        WithdrawalRequest calldata request,
        bytes calldata authData
    ) external nonReentrant {
        _validateAndExecuteWithdrawal(request, authData, false);
    }

    /// @dev Internal withdrawal logic
    function _validateAndExecuteWithdrawal(
        WithdrawalRequest calldata request,
        bytes calldata authData,
        bool isETH
    ) private {
        // 1. Validate request parameters
        PasskeyUser storage user = _users[request.credentialId];
        if (!user.isRegistered) revert UserNotRegistered();
        if (request.nonce != user.nonce) revert InvalidNonce();
        if (request.deadline <= block.timestamp) revert DeadlineExpired();
        if (request.amount == 0) revert ZeroAmount();
        if (request.recipient == address(0)) revert InvalidRecipient();

        // 2. Check balance
        address token = isETH ? address(0) : request.token;
        if (_balances[request.credentialId][token] < request.amount) {
            revert InsufficientBalance();
        }

        // 3. Build the challenge (what was signed)
        bytes memory challenge = _buildChallenge(request);

        // 4. Decode and verify WebAuthn signature
        WebAuthnAuth memory auth = WebAuthn.tryDecodeAuthCompact(authData);

        bool valid = WebAuthn.verify(
            challenge,
            true, // requireUserVerification
            auth,
            user.publicKeyX,
            user.publicKeyY
        );

        if (!valid) revert InvalidSignature();

        // 5. Update state (CEI pattern)
        user.nonce++;
        _balances[request.credentialId][token] -= request.amount;

        // 6. Execute transfer
        bytes32 credentialIdHash = keccak256(request.credentialId);

        if (isETH) {
            (bool success,) = request.recipient.call{value: request.amount}("");
            if (!success) revert TransferFailed();

            emit ETHWithdrawn(
                credentialIdHash,
                request.recipient,
                request.amount
            );
        } else {
            IERC20(request.token).safeTransfer(request.recipient, request.amount);

            emit TokenWithdrawn(
                credentialIdHash,
                request.token,
                request.recipient,
                request.amount
            );
        }
    }

    /// @dev Build the challenge bytes from withdrawal request
    function _buildChallenge(WithdrawalRequest calldata request) private view returns (bytes memory) {
        bytes32 structHash = keccak256(
            abi.encode(
                WITHDRAWAL_TYPEHASH,
                keccak256(request.credentialId),
                request.token,
                request.amount,
                request.recipient,
                request.nonce,
                request.deadline
            )
        );

        bytes32 digest = keccak256(
            abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash)
        );

        return abi.encodePacked(digest);
    }

    // ============ View Functions ============

    /// @inheritdoc IForgetlessWallet
    function getETHBalance(bytes calldata credentialId) external view returns (uint256) {
        return _balances[credentialId][address(0)];
    }

    /// @inheritdoc IForgetlessWallet
    function getTokenBalance(
        bytes calldata credentialId,
        address token
    ) external view returns (uint256) {
        return _balances[credentialId][token];
    }

    /// @inheritdoc IForgetlessWallet
    function getUser(bytes calldata credentialId)
        external
        view
        returns (
            bytes32 publicKeyX,
            bytes32 publicKeyY,
            uint256 nonce,
            bool isRegistered
        )
    {
        PasskeyUser storage user = _users[credentialId];
        return (user.publicKeyX, user.publicKeyY, user.nonce, user.isRegistered);
    }

    /// @inheritdoc IForgetlessWallet
    function isUserRegistered(bytes calldata credentialId) external view returns (bool) {
        return _users[credentialId].isRegistered;
    }

    /// @inheritdoc IForgetlessWallet
    function getNonce(bytes calldata credentialId) external view returns (uint256) {
        return _users[credentialId].nonce;
    }

    // ============ Fallback ============

    /// @dev Reject direct ETH transfers - use depositETH() instead
    receive() external payable {
        revert UseDepositETH();
    }
}
