import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi';
import { parseEther, keccak256, toBytes, encodePacked } from 'viem';
import { CONTRACTS, ESCROW_ABI } from './wagmiConfig';

/**
 * Hook for interacting with the BlindRFQ Escrow contract
 */
export function useEscrow() {
  const { address, isConnected } = useAccount();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  /**
   * Convert order ID to bytes32
   */
  const orderIdToBytes32 = (orderId) => {
    return keccak256(toBytes(orderId));
  };

  /**
   * Deposit ETH for an order
   */
  const depositOrder = async (orderId, commitmentHash, amountInEth) => {
    if (!isConnected) throw new Error('Wallet not connected');
    
    const orderIdBytes = orderIdToBytes32(orderId);
    const commitmentBytes = `0x${commitmentHash.padStart(64, '0')}`;
    
    writeContract({
      address: CONTRACTS.ESCROW,
      abi: ESCROW_ABI,
      functionName: 'depositOrder',
      args: [orderIdBytes, commitmentBytes],
      value: parseEther(amountInEth.toString()),
    });
  };

  /**
   * Execute an order (LP fills it)
   */
  const executeOrder = async (orderId) => {
    if (!isConnected) throw new Error('Wallet not connected');
    
    const orderIdBytes = orderIdToBytes32(orderId);
    
    writeContract({
      address: CONTRACTS.ESCROW,
      abi: ESCROW_ABI,
      functionName: 'executeOrder',
      args: [orderIdBytes],
    });
  };

  /**
   * Reveal order amount after execution
   */
  const revealOrder = async (orderId, amount) => {
    if (!isConnected) throw new Error('Wallet not connected');
    
    const orderIdBytes = orderIdToBytes32(orderId);
    const amountWei = parseEther(amount.toString());
    
    writeContract({
      address: CONTRACTS.ESCROW,
      abi: ESCROW_ABI,
      functionName: 'revealOrder',
      args: [orderIdBytes, amountWei],
    });
  };

  /**
   * Refund order (trader only, before execution)
   */
  const refundOrder = async (orderId) => {
    if (!isConnected) throw new Error('Wallet not connected');
    
    const orderIdBytes = orderIdToBytes32(orderId);
    
    writeContract({
      address: CONTRACTS.ESCROW,
      abi: ESCROW_ABI,
      functionName: 'refundOrder',
      args: [orderIdBytes],
    });
  };

  return {
    address,
    isConnected,
    depositOrder,
    executeOrder,
    revealOrder,
    refundOrder,
    isPending,
    isConfirming,
    isSuccess,
    error,
    txHash: hash,
    orderIdToBytes32,
  };
}

/**
 * Hook to read order details from contract
 */
export function useOrderOnChain(orderId) {
  const orderIdBytes = orderId ? keccak256(toBytes(orderId)) : null;
  
  const { data, isLoading, error, refetch } = useReadContract({
    address: CONTRACTS.ESCROW,
    abi: ESCROW_ABI,
    functionName: 'getOrder',
    args: orderIdBytes ? [orderIdBytes] : undefined,
    enabled: !!orderIdBytes && CONTRACTS.ESCROW !== '0x0000000000000000000000000000000000000000',
  });

  const order = data ? {
    trader: data[0],
    lp: data[1],
    depositAmount: data[2],
    commitmentHash: data[3],
    isDeposited: data[4],
    isExecuted: data[5],
    isRevealed: data[6],
    createdAt: data[7],
  } : null;

  return { order, isLoading, error, refetch };
}

/**
 * Hook to read contract stats
 */
export function useContractStats() {
  const { data, isLoading, error } = useReadContract({
    address: CONTRACTS.ESCROW,
    abi: ESCROW_ABI,
    functionName: 'getStats',
    enabled: CONTRACTS.ESCROW !== '0x0000000000000000000000000000000000000000',
  });

  const stats = data ? {
    totalDeposits: data[0],
    totalExecuted: data[1],
    contractBalance: data[2],
  } : null;

  return { stats, isLoading, error };
}

export default useEscrow;
