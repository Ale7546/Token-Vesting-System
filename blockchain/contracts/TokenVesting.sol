// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title TokenVesting
 * @dev A contract that handles the vesting of ERC20 tokens for multiple beneficiaries.
 */
contract TokenVesting is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct VestingSchedule {
        bool initialized;
        address beneficiary;
        address token;
        uint256 cliff;
        uint256 start;
        uint256 duration;
        uint256 amountTotal;
        uint256 released;
        bool revocable;
        bool revoked;
    }

    bytes32[] private vestingSchedulesIds;
    mapping(bytes32 => VestingSchedule) private vestingSchedules;
    mapping(address => uint256) private holdersVestingCount;

    event VestingScheduleCreated(bytes32 indexed scheduleId, address indexed beneficiary, uint256 amount);
    event TokensReleased(bytes32 indexed scheduleId, address indexed beneficiary, uint256 amount);
    event VestingScheduleRevoked(bytes32 indexed scheduleId);

    constructor() Ownable(msg.sender) {}

    /**
     * @dev Creates a new vesting schedule for a beneficiary.
     */
    function createVestingSchedule(
        address _beneficiary,
        address _token,
        uint256 _start,
        uint256 _cliff,
        uint256 _duration,
        bool _revocable,
        uint256 _amount
    ) external onlyOwner {
        require(_duration > 0, "TokenVesting: duration must be > 0");
        require(_amount > 0, "TokenVesting: amount must be > 0");
        require(_cliff <= _duration, "TokenVesting: cliff must be <= duration");

        bytes32 scheduleId = computeNextVestingScheduleIdForHolder(_beneficiary);
        uint256 cliffTimestamp = _start + _cliff;
        
        vestingSchedules[scheduleId] = VestingSchedule({
            initialized: true,
            beneficiary: _beneficiary,
            token: _token,
            cliff: cliffTimestamp,
            start: _start,
            duration: _duration,
            amountTotal: _amount,
            released: 0,
            revocable: _revocable,
            revoked: false
        });

        vestingSchedulesIds.push(scheduleId);
        holdersVestingCount[_beneficiary]++;

        // Transfer tokens to this contract
        IERC20(_token).safeTransferFrom(msg.sender, address(this), _amount);

        emit VestingScheduleCreated(scheduleId, _beneficiary, _amount);
    }

    /**
     * @dev Releases vested tokens for a specific schedule.
     */
    function release(bytes32 scheduleId) public nonReentrant {
        VestingSchedule storage schedule = vestingSchedules[scheduleId];
        require(schedule.initialized, "TokenVesting: schedule does not exist");
        require(!schedule.revoked, "TokenVesting: schedule is revoked");
        
        uint256 vested = _computeReleasableAmount(schedule);
        require(vested > 0, "TokenVesting: no tokens are releasable");

        schedule.released += vested;
        IERC20(schedule.token).safeTransfer(schedule.beneficiary, vested);

        emit TokensReleased(scheduleId, schedule.beneficiary, vested);
    }

    /**
     * @dev Revokes a vesting schedule if it's revocable.
     */
    function revoke(bytes32 scheduleId) external onlyOwner {
        VestingSchedule storage schedule = vestingSchedules[scheduleId];
        require(schedule.initialized, "TokenVesting: schedule does not exist");
        require(schedule.revocable, "TokenVesting: schedule is not revocable");
        require(!schedule.revoked, "TokenVesting: schedule already revoked");

        uint256 vested = _computeReleasableAmount(schedule);
        if (vested > 0) {
            release(scheduleId);
        }

        uint256 unreleased = schedule.amountTotal - schedule.released;
        schedule.revoked = true;

        if (unreleased > 0) {
            IERC20(schedule.token).safeTransfer(owner(), unreleased);
        }

        emit VestingScheduleRevoked(scheduleId);
    }

    /**
     * @dev Computes the releasable amount of tokens for a vesting schedule.
     */
    function _computeReleasableAmount(VestingSchedule memory schedule) internal view returns (uint256) {
        uint256 currentTime = block.timestamp;
        if (currentTime < schedule.cliff) {
            return 0;
        } else if (currentTime >= schedule.start + schedule.duration) {
            return schedule.amountTotal - schedule.released;
        } else {
            uint256 timeFromStart = currentTime - schedule.start;
            uint256 vestedAmount = (schedule.amountTotal * timeFromStart) / schedule.duration;
            return vestedAmount - schedule.released;
        }
    }

    function computeNextVestingScheduleIdForHolder(address holder) public view returns (bytes32) {
        return computeVestingScheduleIdForAddressAndIndex(holder, holdersVestingCount[holder]);
    }

    function computeVestingScheduleIdForAddressAndIndex(address holder, uint256 index) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(holder, index));
    }

    function getVestingSchedule(bytes32 scheduleId) public view returns (VestingSchedule memory) {
        return vestingSchedules[scheduleId];
    }

    function getVestingSchedulesCount() public view returns (uint256) {
        return vestingSchedulesIds.length;
    }

    function getVestingScheduleIdAtIndex(uint256 index) public view returns (bytes32) {
        require(index < vestingSchedulesIds.length, "TokenVesting: index out of bounds");
        return vestingSchedulesIds[index];
    }
}
