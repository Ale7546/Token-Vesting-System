import pkg from "hardhat";
const { ethers } = pkg;

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);

  // Deploy TokenVesting
  const TokenVesting = await ethers.getContractFactory("TokenVesting");
  const tokenVesting = await TokenVesting.deploy();
  await tokenVesting.waitForDeployment();
  const tokenVestingAddress = await tokenVesting.getAddress();
  console.log("TokenVesting deployed to:", tokenVestingAddress);

  // Deploy ERC20Mock
  const initialSupply = ethers.parseEther("1000000");
  const ERC20Mock = await ethers.getContractFactory("ERC20Mock");
  const erc20Mock = await ERC20Mock.deploy("Test Token", "TT", initialSupply);
  await erc20Mock.waitForDeployment();
  const erc20MockAddress = await erc20Mock.getAddress();
  console.log("ERC20Mock deployed to:", erc20MockAddress);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
