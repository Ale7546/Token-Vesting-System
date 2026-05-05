import { useState } from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount, useReadContract, useWriteContract, usePublicClient } from 'wagmi';
import { formatEther, parseEther } from 'viem';
import { TOKEN_VESTING_ADDRESS, TOKEN_VESTING_ABI, ERC20_MOCK_ADDRESS, ERC20_ABI } from './contracts';

function App() {
  const { address, isConnected } = useAccount();
  const { writeContract } = useWriteContract();
  
  // Admin Form State
  const [beneficiaryAddr, setBeneficiaryAddr] = useState('');
  const [amount, setAmount] = useState('');
  const [duration, setDuration] = useState('3600'); // 1 hour default
  const [cliff, setCliff] = useState('0');

  // User Data
  // For simplicity, we assume the user might have one schedule at index 0
  // In a real app, we would loop through all schedules
  const { data: scheduleId } = useReadContract({
    address: TOKEN_VESTING_ADDRESS,
    abi: TOKEN_VESTING_ABI,
    functionName: 'computeVestingScheduleIdForAddressAndIndex',
    args: address ? [address, BigInt(0)] : undefined,
    query: { enabled: !!address }
  });

  const { data: schedule } = useReadContract({
    address: TOKEN_VESTING_ADDRESS,
    abi: TOKEN_VESTING_ABI,
    functionName: 'getVestingSchedule',
    args: scheduleId ? [scheduleId] : undefined,
    query: { enabled: !!scheduleId }
  });

  const handleMintTestTokens = () => {
    writeContract({
      address: ERC20_MOCK_ADDRESS,
      abi: ERC20_ABI,
      functionName: 'mint',
      args: [address!, parseEther('10000')],
    });
  };

  const handleApproveVesting = () => {
    writeContract({
      address: ERC20_MOCK_ADDRESS,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [TOKEN_VESTING_ADDRESS, parseEther('1000000')],
    });
  };

  const handleCreateSchedule = () => {
    const start = Math.floor(Date.now() / 1000);
    writeContract({
      address: TOKEN_VESTING_ADDRESS,
      abi: TOKEN_VESTING_ABI,
      functionName: 'createVestingSchedule',
      args: [
        beneficiaryAddr as `0x${string}`,
        ERC20_MOCK_ADDRESS,
        BigInt(start),
        BigInt(cliff),
        BigInt(duration),
        true,
        parseEther(amount)
      ],
    });
  };

  const handleClaim = () => {
    if (scheduleId) {
      writeContract({
        address: TOKEN_VESTING_ADDRESS,
        abi: TOKEN_VESTING_ABI,
        functionName: 'release',
        args: [scheduleId],
      });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 p-8">
      <header className="max-w-4xl mx-auto flex justify-between items-center mb-12">
        <h1 className="text-3xl font-bold text-indigo-600">Token Vesting 🏛️</h1>
        <ConnectButton />
      </header>

      <main className="max-w-4xl mx-auto space-y-8">
        {!isConnected ? (
          <div className="text-center py-20 bg-white rounded-xl shadow-sm border border-gray-100">
            <p className="text-xl text-gray-500">Connect your wallet to manage vesting schedules</p>
          </div>
        ) : (
          <>
            {/* User Dashboard */}
            <section className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <h2 className="text-xl font-semibold mb-4">My Vesting Status</h2>
              {schedule && schedule.initialized ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="p-4 bg-indigo-50 rounded-lg">
                    <p className="text-sm text-indigo-600 font-medium">Total Allocated</p>
                    <p className="text-2xl font-bold">{formatEther(schedule.amountTotal)} tokens</p>
                  </div>
                  <div className="p-4 bg-green-50 rounded-lg">
                    <p className="text-sm text-green-600 font-medium">Already Claimed</p>
                    <p className="text-2xl font-bold">{formatEther(schedule.released)} tokens</p>
                  </div>
                  <div className="p-4 bg-blue-50 rounded-lg flex flex-col justify-between">
                    <div>
                      <p className="text-sm text-blue-600 font-medium">Status</p>
                      <p className="text-lg font-bold">{schedule.revoked ? 'Revoked' : 'Active'}</p>
                    </div>
                    {!schedule.revoked && (
                      <button 
                        onClick={handleClaim}
                        className="mt-4 w-full bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700 transition"
                      >
                        Claim Vested Tokens
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-gray-500">No vesting schedule found for your address.</p>
              )}
            </section>

            {/* Admin Panel */}
            <section className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <h2 className="text-xl font-semibold mb-4">Admin: Setup & Create</h2>
              
              <div className="space-y-6">
                <div className="flex gap-4">
                  <button onClick={handleMintTestTokens} className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition">
                    1. Mint Test Tokens
                  </button>
                  <button onClick={handleApproveVesting} className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition">
                    2. Approve Vesting Contract
                  </button>
                </div>

                <div className="border-t pt-6">
                  <h3 className="text-lg font-medium mb-4">3. Create New Schedule</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input 
                      placeholder="Beneficiary Address" 
                      className="p-2 border rounded-lg"
                      value={beneficiaryAddr}
                      onChange={(e) => setBeneficiaryAddr(e.target.value)}
                    />
                    <input 
                      placeholder="Amount (e.g. 1000)" 
                      type="number"
                      className="p-2 border rounded-lg"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                    <input 
                      placeholder="Duration (seconds)" 
                      type="number"
                      className="p-2 border rounded-lg"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                    />
                    <input 
                      placeholder="Cliff (seconds)" 
                      type="number"
                      className="p-2 border rounded-lg"
                      value={cliff}
                      onChange={(e) => setCliff(e.target.value)}
                    />
                  </div>
                  <button 
                    onClick={handleCreateSchedule}
                    className="mt-4 bg-indigo-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-indigo-700 transition"
                  >
                    Create Schedule
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
