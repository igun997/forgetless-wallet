import { expect } from 'chai';
import { ethers } from 'hardhat';
import { loadFixture } from '@nomicfoundation/hardhat-network-helpers';
import { ForgetlessWallet } from '../typechain-types';
import { ec as EC } from 'elliptic';
import { SignerWithAddress } from '@nomicfoundation/hardhat-ethers/signers';

// P256 curve for passkey generation
const p256 = new EC('p256');

// Helper to generate a P256 keypair
function generatePasskey() {
  const keyPair = p256.genKeyPair();
  const publicKey = keyPair.getPublic();

  return {
    privateKey: keyPair,
    publicKeyX: '0x' + publicKey.getX().toString('hex').padStart(64, '0'),
    publicKeyY: '0x' + publicKey.getY().toString('hex').padStart(64, '0'),
    credentialId: ethers.hexlify(ethers.randomBytes(32)),
  };
}

// Helper to create WebAuthn auth data for testing
// Note: This creates a simplified mock - real WebAuthn would have more complex data
async function createWebAuthnAuth(
  privateKey: EC.KeyPair,
  challenge: string,
): Promise<string> {
  // Create authenticator data (37 bytes minimum)
  // rpIdHash (32 bytes) + flags (1 byte) + signCounter (4 bytes)
  const rpIdHash = ethers.sha256(ethers.toUtf8Bytes('localhost')).slice(2);
  const flags = '05'; // UP (0x01) + UV (0x04) = 0x05
  const signCounter = '00000000';

  const authenticatorData = Buffer.from(rpIdHash + flags + signCounter, 'hex');

  // Create clientDataJSON
  const challengeBase64 = Buffer.from(challenge.slice(2), 'hex')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

  const clientDataJSON = JSON.stringify({
    type: 'webauthn.get',
    challenge: challengeBase64,
    origin: 'https://localhost',
    crossOrigin: false,
  });

  // Compute message hash: sha256(authenticatorData || sha256(clientDataJSON))
  const clientDataHash = ethers.sha256(ethers.toUtf8Bytes(clientDataJSON));
  const messageHash = ethers.sha256(
    ethers.concat([authenticatorData, clientDataHash])
  );

  // Sign with P256
  const signature = privateKey.sign(Buffer.from(messageHash.slice(2), 'hex'), { canonical: true });

  // Get r and s as 32-byte hex strings
  let r = signature.r.toString('hex').padStart(64, '0');
  let s = signature.s.toString('hex').padStart(64, '0');

  // Ensure s is in lower half (malleability fix)
  const halfN = BigInt('0x7fffffff800000007fffffffffffffffde737d56d38bcf4279dce5617e3192a8');
  const sBigInt = BigInt('0x' + s);
  if (sBigInt > halfN) {
    const n = BigInt('0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551');
    const newS = n - sBigInt;
    s = newS.toString(16).padStart(64, '0');
  }

  // Find challenge and type indices in clientDataJSON
  const challengeIndex = clientDataJSON.indexOf('"challenge"');
  const typeIndex = clientDataJSON.indexOf('"type"');

  // Encode in compact format:
  // uint16(authenticatorData.length) + authenticatorData + clientDataJSON +
  // uint16(challengeIndex) + uint16(typeIndex) + r (32 bytes) + s (32 bytes)
  const authDataLen = authenticatorData.length;
  const lenHex = authDataLen.toString(16).padStart(4, '0');
  const challengeIdxHex = challengeIndex.toString(16).padStart(4, '0');
  const typeIdxHex = typeIndex.toString(16).padStart(4, '0');

  const clientDataHex = Buffer.from(clientDataJSON).toString('hex');

  const encoded = '0x' +
    lenHex +
    authenticatorData.toString('hex') +
    clientDataHex +
    challengeIdxHex +
    typeIdxHex +
    r +
    s;

  return encoded;
}

describe('ForgetlessWallet', function () {
  async function deployWalletFixture() {
    const [owner, depositor, recipient] = await ethers.getSigners();

    const ForgetlessWallet = await ethers.getContractFactory('ForgetlessWallet');
    const wallet = await ForgetlessWallet.deploy();

    // Generate a test passkey
    const passkey = generatePasskey();

    return { wallet, owner, depositor, recipient, passkey };
  }

  async function registeredUserFixture() {
    const { wallet, owner, depositor, recipient, passkey } = await loadFixture(deployWalletFixture);

    // Register the user
    await wallet.register(passkey.credentialId, passkey.publicKeyX, passkey.publicKeyY);

    return { wallet, owner, depositor, recipient, passkey };
  }

  async function fundedUserFixture() {
    const { wallet, owner, depositor, recipient, passkey } = await loadFixture(registeredUserFixture);

    // Deposit ETH
    const depositAmount = ethers.parseEther('1');
    await wallet.connect(depositor).depositETH(passkey.credentialId, { value: depositAmount });

    return { wallet, owner, depositor, recipient, passkey, depositAmount };
  }

  describe('Deployment', function () {
    it('should deploy with correct domain separator', async function () {
      const { wallet } = await loadFixture(deployWalletFixture);

      const domainSeparator = await wallet.DOMAIN_SEPARATOR();
      expect(domainSeparator).to.not.equal(ethers.ZeroHash);
    });
  });

  describe('Registration', function () {
    it('should register a new user with valid public key', async function () {
      const { wallet, passkey } = await loadFixture(deployWalletFixture);

      await expect(wallet.register(passkey.credentialId, passkey.publicKeyX, passkey.publicKeyY))
        .to.emit(wallet, 'UserRegistered')
        .withArgs(
          ethers.keccak256(passkey.credentialId),
          passkey.credentialId,
          passkey.publicKeyX,
          passkey.publicKeyY
        );

      expect(await wallet.isUserRegistered(passkey.credentialId)).to.be.true;
    });

    it('should reject duplicate registration', async function () {
      const { wallet, passkey } = await loadFixture(registeredUserFixture);

      await expect(wallet.register(passkey.credentialId, passkey.publicKeyX, passkey.publicKeyY))
        .to.be.revertedWithCustomError(wallet, 'UserAlreadyRegistered');
    });

    it('should reject empty credential ID', async function () {
      const { wallet, passkey } = await loadFixture(deployWalletFixture);

      await expect(wallet.register('0x', passkey.publicKeyX, passkey.publicKeyY))
        .to.be.revertedWithCustomError(wallet, 'InvalidCredentialId');
    });

    it('should reject zero public key', async function () {
      const { wallet, passkey } = await loadFixture(deployWalletFixture);

      await expect(wallet.register(passkey.credentialId, ethers.ZeroHash, passkey.publicKeyY))
        .to.be.revertedWithCustomError(wallet, 'InvalidPublicKey');
    });

    it('should return correct user data', async function () {
      const { wallet, passkey } = await loadFixture(registeredUserFixture);

      const [publicKeyX, publicKeyY, nonce, isRegistered] = await wallet.getUser(passkey.credentialId);

      expect(publicKeyX).to.equal(passkey.publicKeyX);
      expect(publicKeyY).to.equal(passkey.publicKeyY);
      expect(nonce).to.equal(0);
      expect(isRegistered).to.be.true;
    });
  });

  describe('ETH Deposits', function () {
    it('should accept ETH deposit', async function () {
      const { wallet, depositor, passkey } = await loadFixture(registeredUserFixture);

      const depositAmount = ethers.parseEther('1');

      await expect(wallet.connect(depositor).depositETH(passkey.credentialId, { value: depositAmount }))
        .to.emit(wallet, 'ETHDeposited')
        .withArgs(ethers.keccak256(passkey.credentialId), depositor.address, depositAmount);

      expect(await wallet.getETHBalance(passkey.credentialId)).to.equal(depositAmount);
    });

    it('should reject deposit to unregistered user', async function () {
      const { wallet, depositor } = await loadFixture(deployWalletFixture);

      const fakeCredentialId = ethers.hexlify(ethers.randomBytes(32));

      await expect(wallet.connect(depositor).depositETH(fakeCredentialId, { value: ethers.parseEther('1') }))
        .to.be.revertedWithCustomError(wallet, 'UserNotRegistered');
    });

    it('should reject zero amount deposit', async function () {
      const { wallet, depositor, passkey } = await loadFixture(registeredUserFixture);

      await expect(wallet.connect(depositor).depositETH(passkey.credentialId, { value: 0 }))
        .to.be.revertedWithCustomError(wallet, 'ZeroAmount');
    });

    it('should accumulate multiple deposits', async function () {
      const { wallet, depositor, passkey } = await loadFixture(registeredUserFixture);

      const amount1 = ethers.parseEther('1');
      const amount2 = ethers.parseEther('2');

      await wallet.connect(depositor).depositETH(passkey.credentialId, { value: amount1 });
      await wallet.connect(depositor).depositETH(passkey.credentialId, { value: amount2 });

      expect(await wallet.getETHBalance(passkey.credentialId)).to.equal(amount1 + amount2);
    });

    it('should reject direct ETH transfers', async function () {
      const { wallet, depositor } = await loadFixture(deployWalletFixture);

      await expect(depositor.sendTransaction({
        to: await wallet.getAddress(),
        value: ethers.parseEther('1')
      })).to.be.revertedWithCustomError(wallet, 'UseDepositETH');
    });
  });

  describe('Token Deposits', function () {
    async function deployMockToken() {
      const MockToken = await ethers.getContractFactory('MockERC20');
      const token = await MockToken.deploy('Mock USDC', 'USDC', 6);
      return token;
    }

    it('should accept token deposit', async function () {
      const { wallet, depositor, passkey } = await loadFixture(registeredUserFixture);

      // Deploy mock token
      const MockToken = await ethers.getContractFactory('MockERC20');
      const token = await MockToken.deploy('Mock USDC', 'USDC', 6);

      const depositAmount = 1000n * 10n ** 6n; // 1000 USDC

      // Mint and approve
      await token.mint(depositor.address, depositAmount);
      await token.connect(depositor).approve(await wallet.getAddress(), depositAmount);

      // Deposit
      await expect(wallet.connect(depositor).depositToken(passkey.credentialId, await token.getAddress(), depositAmount))
        .to.emit(wallet, 'TokenDeposited')
        .withArgs(ethers.keccak256(passkey.credentialId), await token.getAddress(), depositor.address, depositAmount);

      expect(await wallet.getTokenBalance(passkey.credentialId, await token.getAddress())).to.equal(depositAmount);
    });
  });

  describe('Nonce Tracking', function () {
    it('should start nonce at 0', async function () {
      const { wallet, passkey } = await loadFixture(registeredUserFixture);

      expect(await wallet.getNonce(passkey.credentialId)).to.equal(0);
    });
  });

  describe('View Functions', function () {
    it('should return false for unregistered user', async function () {
      const { wallet } = await loadFixture(deployWalletFixture);

      const fakeCredentialId = ethers.hexlify(ethers.randomBytes(32));
      expect(await wallet.isUserRegistered(fakeCredentialId)).to.be.false;
    });

    it('should return zero balance for unregistered user', async function () {
      const { wallet } = await loadFixture(deployWalletFixture);

      const fakeCredentialId = ethers.hexlify(ethers.randomBytes(32));
      expect(await wallet.getETHBalance(fakeCredentialId)).to.equal(0);
    });
  });

  describe('Security Validations', function () {
    it('should reject token deposit with zero address token', async function () {
      const { wallet, depositor, passkey } = await loadFixture(registeredUserFixture);

      await expect(wallet.connect(depositor).depositToken(
        passkey.credentialId,
        ethers.ZeroAddress,
        1000
      )).to.be.revertedWithCustomError(wallet, 'InvalidToken');
    });

    it('should reject token deposit with address(0) as token', async function () {
      const { wallet, depositor, passkey } = await loadFixture(registeredUserFixture);

      // This should fail with InvalidToken, not try to call IERC20(0)
      await expect(wallet.connect(depositor).depositToken(
        passkey.credentialId,
        '0x0000000000000000000000000000000000000000',
        ethers.parseEther('1')
      )).to.be.revertedWithCustomError(wallet, 'InvalidToken');
    });
  });
});
