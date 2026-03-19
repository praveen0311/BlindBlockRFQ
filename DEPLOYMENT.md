# Blind RFQ Smart Contract Deployment Guide

## Prerequisites
1. Node.js 18+
2. MetaMask wallet with Sepolia ETH
3. Sepolia ETH from a faucet (https://sepoliafaucet.com)

## Quick Deployment with Remix

### Step 1: Open Remix
Go to https://remix.ethereum.org

### Step 2: Create Contract File
1. Create new file: `BlindRFQEscrow.sol`
2. Copy the contract from `/app/contracts/BlindRFQEscrow.sol`

### Step 3: Compile
1. Go to "Solidity Compiler" tab
2. Select compiler version: 0.8.20
3. Click "Compile BlindRFQEscrow.sol"

### Step 4: Deploy
1. Go to "Deploy & Run Transactions" tab
2. Environment: "Injected Provider - MetaMask"
3. Make sure MetaMask is connected to Sepolia
4. Click "Deploy"
5. Confirm transaction in MetaMask

### Step 5: Get Contract Address
1. Copy the deployed contract address
2. Update `/app/frontend/.env`:
   ```
   REACT_APP_ESCROW_CONTRACT=0xYourContractAddress
   ```
3. Restart frontend: `sudo supervisorctl restart frontend`

## Contract Functions

### For Traders
- `depositOrder(orderId, commitmentHash)` - Deposit ETH with ZK commitment
- `refundOrder(orderId)` - Refund if not executed

### For LPs
- `executeOrder(orderId)` - Fill the order and receive ETH

### After Execution
- `revealOrder(orderId, revealedAmount)` - Reveal the actual amount

## Testing on Sepolia

### Get Test ETH
- Alchemy Faucet: https://sepoliafaucet.com
- Infura Faucet: https://www.infura.io/faucet/sepolia

### Verify Contract
1. Go to https://sepolia.etherscan.io
2. Search for your contract address
3. Click "Verify and Publish"
4. Select compiler version 0.8.20
5. Paste contract source code

## WalletConnect Setup

### Get Project ID
1. Go to https://cloud.walletconnect.com
2. Create new project
3. Copy Project ID
4. Update `.env`:
   ```
   REACT_APP_WALLETCONNECT_PROJECT_ID=your_project_id
   ```

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────────┐
│   Trader    │     │     LP      │     │  Smart Contract │
│  (Browser)  │     │  (Browser)  │     │   (Sepolia)     │
└──────┬──────┘     └──────┬──────┘     └────────┬────────┘
       │                   │                     │
       │ 1. Create Order   │                     │
       │ + ZK Proof        │                     │
       ├───────────────────┼──────────────────▶ │
       │                   │   depositOrder()    │
       │                   │                     │
       │ 2. Order visible  │                     │
       │ (hidden amount)   │                     │
       │◀──────────────────┤                     │
       │                   │                     │
       │                   │ 3. Submit Bid       │
       │◀──────────────────┤                     │
       │                   │                     │
       │ 4. Accept Bid     │                     │
       │ (Execute)         │                     │
       ├───────────────────┼──────────────────▶ │
       │                   │   executeOrder()    │
       │                   │                     │
       │                   │◀─────── ETH ───────┤
       │                   │                     │
       │ 5. Reveal Amount  │                     │
       ├───────────────────┼──────────────────▶ │
       │                   │   revealOrder()     │
       │                   │                     │
       │◀──────────────────┼──────────────────── │
       │      Public       │                     │
       │      Record       │                     │
       │                   │                     │
```

## Security Notes

1. **ZK Commitment**: The commitment hash proves the trader knew the amount without revealing it
2. **Escrow**: Funds are locked in smart contract until execution
3. **Trustless**: No intermediary needed for settlement
4. **Reveal After**: Amount only revealed after execution to prevent front-running
