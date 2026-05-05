# Token Vesting System

A full-stack decentralized application (dApp) for managing ERC20 token vesting schedules. This system allows project owners to lock tokens for beneficiaries and release them over time based on specific cliff and duration parameters.

## Project Architecture

The system consists of two main components:

### 1. Blockchain Backend (`/blockchain`)
- **Smart Contracts**: Written in Solidity 0.8.24.
  - `TokenVesting.sol`: The core logic for creating, managing, and releasing vesting schedules. It supports revocable schedules and linear vesting.
  - `ERC20Mock.sol`: A mock token for testing purposes on local or test networks.
- **Framework**: Developed using Hardhat.
- **Testing**: Comprehensive test suite using Chai and Ethers.js.

### 2. Frontend Web Interface (`/frontend`)
- **Framework**: React 19 with TypeScript and Vite.
- **Web3 Integration**: 
  - **Wagmi & Viem**: for interacting with the smart contracts.
  - **RainbowKit**: for a polished wallet connection experience.
- **Styling**: Tailwind CSS for a modern, responsive design.

## Features

- **Admin Dashboard**: Create new vesting schedules by defining beneficiary addresses, amounts, start times, cliff periods, and total durations.
- **User Dashboard**: Beneficiaries can connect their wallets to view their vesting status, including total allocated tokens and already claimed amounts.
- **On-Chain Claims**: Beneficiaries can claim their vested tokens directly through the interface once the cliff period has passed.
- **Revocation Support**: Project owners can revoke specific schedules if they were configured as revocable during creation.

## Getting Started

### Prerequisites
- Node.js installed.
- A browser wallet (e.g., MetaMask).
- Hardhat installed locally.

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Ale7546/Token-Vesting-System.git
   cd Token-Vesting-System
   ```

2. **Setup the Blockchain**:
   ```bash
   cd blockchain
   npm install
   npx hardhat node # Start local network
   # In a new terminal
   npx hardhat run scripts/deploy.js --network localhost
   ```

3. **Setup the Frontend**:
   ```bash
   cd ../frontend
   npm install
   npm run dev
   ```

## Technical Details

- **Vesting Logic**: Uses a linear calculation: `vestedAmount = (totalAmount * timeFromStart) / totalDuration`.
- **Security**: Utilizes OpenZeppelin's `Ownable` and `ReentrancyGuard` to prevent common vulnerabilities.
- **Scaling**: Coordinates are handled in Wei (18 decimals) for precision.
