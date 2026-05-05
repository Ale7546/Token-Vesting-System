import { expect } from "chai";
import pkg from "hardhat";
const { ethers } = pkg;
import { time } from "@nomicfoundation/hardhat-toolbox/network-helpers.js";

describe("TokenVesting", function () {
  let tokenVesting;
  let erc20Mock;
  let owner;
  let beneficiary;
  let addr2;
  const initialSupply = ethers.parseEther("1000000");
  const vestingAmount = ethers.parseEther("1000");

  beforeEach(async function () {
    [owner, beneficiary, addr2] = await ethers.getSigners();

    const ERC20Mock = await ethers.getContractFactory("ERC20Mock");
    erc20Mock = await ERC20Mock.deploy("Test Token", "TT", initialSupply);
    await erc20Mock.waitForDeployment();

    const TokenVesting = await ethers.getContractFactory("TokenVesting");
    tokenVesting = await TokenVesting.deploy();
    await tokenVesting.waitForDeployment();

    // Approve the vesting contract to spend tokens
    await erc20Mock.approve(await tokenVesting.getAddress(), initialSupply);
  });

  it("Should create a vesting schedule correctly", async function () {
    const start = await time.latest();
    const cliff = 3600; // 1 hour
    const duration = 7200; // 2 hours
    
    await tokenVesting.createVestingSchedule(
      beneficiary.address,
      await erc20Mock.getAddress(),
      start,
      cliff,
      duration,
      true, // revocable
      vestingAmount
    );

    const scheduleId = await tokenVesting.computeVestingScheduleIdForAddressAndIndex(beneficiary.address, 0);
    const schedule = await tokenVesting.getVestingSchedule(scheduleId);

    expect(schedule.beneficiary).to.equal(beneficiary.address);
    expect(schedule.amountTotal).to.equal(vestingAmount);
    expect(schedule.initialized).to.equal(true);
  });

  it("Should not release tokens before cliff", async function () {
    const start = await time.latest();
    const cliff = 3600;
    const duration = 7200;

    await tokenVesting.createVestingSchedule(
      beneficiary.address,
      await erc20Mock.getAddress(),
      start,
      cliff,
      duration,
      true,
      vestingAmount
    );

    const scheduleId = await tokenVesting.computeVestingScheduleIdForAddressAndIndex(beneficiary.address, 0);
    
    // Increase time to just before cliff
    await time.increase(3500);

    await expect(tokenVesting.release(scheduleId)).to.be.revertedWith("TokenVesting: no tokens are releasable");
  });

  it("Should release tokens after cliff linearly", async function () {
    const start = await time.latest();
    const cliff = 3600;
    const duration = 7200;

    await tokenVesting.createVestingSchedule(
      beneficiary.address,
      await erc20Mock.getAddress(),
      start,
      cliff,
      duration,
      true,
      vestingAmount
    );

    const scheduleId = await tokenVesting.computeVestingScheduleIdForAddressAndIndex(beneficiary.address, 0);
    
    // Increase time to halfway through duration
    await time.increase(3600); // Now at 1 hour (exactly at cliff)

    await tokenVesting.release(scheduleId);
    
    const released = await erc20Mock.balanceOf(beneficiary.address);
    // Halfway through 2 hours should be roughly half of vestingAmount
    // Note: the block time might advance slightly
    expect(released).to.be.closeTo(ethers.parseEther("500"), ethers.parseEther("1"));
  });

  it("Should release all tokens after duration", async function () {
    const start = await time.latest();
    const cliff = 0;
    const duration = 7200;

    await tokenVesting.createVestingSchedule(
      beneficiary.address,
      await erc20Mock.getAddress(),
      start,
      cliff,
      duration,
      true,
      vestingAmount
    );

    const scheduleId = await tokenVesting.computeVestingScheduleIdForAddressAndIndex(beneficiary.address, 0);
    
    await time.increase(7201);

    await tokenVesting.release(scheduleId);
    
    const released = await erc20Mock.balanceOf(beneficiary.address);
    expect(released).to.equal(vestingAmount);
  });

  it("Should allow owner to revoke revocable schedule", async function () {
    const start = await time.latest();
    const cliff = 0;
    const duration = 7200;

    await tokenVesting.createVestingSchedule(
      beneficiary.address,
      await erc20Mock.getAddress(),
      start,
      cliff,
      duration,
      true,
      vestingAmount
    );

    const scheduleId = await tokenVesting.computeVestingScheduleIdForAddressAndIndex(beneficiary.address, 0);
    
    await time.increase(3600); // 50% vested

    await tokenVesting.revoke(scheduleId);

    const schedule = await tokenVesting.getVestingSchedule(scheduleId);
    expect(schedule.revoked).to.be.true;
    
    const beneficiaryBalance = await erc20Mock.balanceOf(beneficiary.address);
    expect(beneficiaryBalance).to.be.closeTo(ethers.parseEther("500"), ethers.parseEther("1"));

    // Remaining tokens should be back with owner
    // Initial: 1,000,000. Spent: 1,000. Revoked: ~500 returned.
    // We check that owner balance is roughly 1,000,000 - 500 = 999,500
    const ownerBalance = await erc20Mock.balanceOf(owner.address);
    expect(ownerBalance).to.be.closeTo(ethers.parseEther("999500"), ethers.parseEther("1"));
  });
});
