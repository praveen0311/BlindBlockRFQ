import { connectorsForWallets } from '@rainbow-me/rainbowkit';
import { 
  injectedWallet, 
  metaMaskWallet, 
  rainbowWallet, 
  walletConnectWallet,
  coinbaseWallet 
} from '@rainbow-me/rainbowkit/wallets';
import { createConfig, http } from 'wagmi';
import { sepolia } from 'wagmi/chains';

// WalletConnect Project ID
const projectId = process.env.REACT_APP_WALLETCONNECT_PROJECT_ID || '3a8170812b534d0ff9d794f19a901d64';

// Configure connectors - injectedWallet will connect to browser extension directly
const connectors = connectorsForWallets(
  [
    {
      groupName: 'Recommended',
      wallets: [
        injectedWallet,      // This connects to any browser wallet extension directly
        metaMaskWallet,
        coinbaseWallet,
        rainbowWallet,
        walletConnectWallet,
      ],
    },
  ],
  {
    appName: 'Blind RFQ',
    projectId,
  }
);

export const wagmiConfig = createConfig({
  connectors,
  chains: [sepolia],
  transports: {
    [sepolia.id]: http(),
  },
});

// Contract addresses on Sepolia
export const CONTRACTS = {
  // Will be updated after deployment
  ESCROW: process.env.REACT_APP_ESCROW_CONTRACT || '0x0000000000000000000000000000000000000000',
};

// Contract ABI
export const ESCROW_ABI = [
  {
    "inputs": [
      { "name": "orderId", "type": "bytes32" },
      { "name": "commitmentHash", "type": "bytes32" }
    ],
    "name": "depositOrder",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [{ "name": "orderId", "type": "bytes32" }],
    "name": "executeOrder",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "name": "orderId", "type": "bytes32" },
      { "name": "revealedAmount", "type": "uint256" }
    ],
    "name": "revealOrder",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{ "name": "orderId", "type": "bytes32" }],
    "name": "refundOrder",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{ "name": "orderId", "type": "bytes32" }],
    "name": "getOrder",
    "outputs": [
      { "name": "trader", "type": "address" },
      { "name": "lp", "type": "address" },
      { "name": "depositAmount", "type": "uint256" },
      { "name": "commitmentHash", "type": "bytes32" },
      { "name": "isDeposited", "type": "bool" },
      { "name": "isExecuted", "type": "bool" },
      { "name": "isRevealed", "type": "bool" },
      { "name": "createdAt", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getStats",
    "outputs": [
      { "name": "deposits", "type": "uint256" },
      { "name": "executed", "type": "uint256" },
      { "name": "balance", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "name": "orderId", "type": "bytes32" },
      { "indexed": true, "name": "trader", "type": "address" },
      { "indexed": false, "name": "amount", "type": "uint256" },
      { "indexed": false, "name": "commitmentHash", "type": "bytes32" }
    ],
    "name": "OrderDeposited",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "name": "orderId", "type": "bytes32" },
      { "indexed": true, "name": "lp", "type": "address" },
      { "indexed": false, "name": "amount", "type": "uint256" }
    ],
    "name": "OrderExecuted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "name": "orderId", "type": "bytes32" },
      { "indexed": false, "name": "revealedAmount", "type": "uint256" }
    ],
    "name": "OrderRevealed",
    "type": "event"
  }
];

export default wagmiConfig;
