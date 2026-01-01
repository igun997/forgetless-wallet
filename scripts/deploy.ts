import { ethers, network } from 'hardhat';

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log('Deploying contracts with account:', deployer.address);
  console.log('Network:', network.name);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log('Account balance:', ethers.formatEther(balance), 'ETH');

  console.log('\nDeploying ForgetlessWallet contract...');

  const ForgetlessWallet = await ethers.getContractFactory('ForgetlessWallet');
  const wallet = await ForgetlessWallet.deploy();

  await wallet.waitForDeployment();

  const address = await wallet.getAddress();
  console.log('\nForgetlessWallet deployed to:', address);

  // Log domain separator for frontend integration
  const domainSeparator = await wallet.DOMAIN_SEPARATOR();
  console.log('Domain Separator:', domainSeparator);

  // Wait for block confirmations on non-local networks
  if (network.name !== 'hardhat' && network.name !== 'localhost') {
    console.log('Waiting for block confirmations...');
    await wallet.deploymentTransaction()?.wait(5);
    console.log('Confirmed!');

    console.log('\nTo verify the contract, run:');
    console.log(`npx hardhat verify --network ${network.name} ${address}`);
  }

  console.log('\nDeployment complete!');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
