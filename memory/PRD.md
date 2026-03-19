# ZK Blind RFQ Demo - Product Requirements Document

## Original Problem Statement
Create a UI for placing orders to liquidity providers with order intent using selective disclosure (ZK proofs). Demo how blind block ZK RFQ can be solved for large orders in DeFi. Once execution happens, others should come to know the details.

## User Personas
1. **Trader**: Places large orders without revealing order size to prevent front-running
2. **Liquidity Provider (LP)**: Views blind orders and places bids based on asset pair/side only
3. **Market Observer**: Views revealed orders post-execution for market transparency

## Core Requirements

### Authentication
- Emergent-managed Google OAuth social login
- Session-based authentication with cookies
- Role switching between Trader and LP modes

### Order Placement (Trader)
- Create blind orders with hidden order size
- ZK commitment generated (SHA256 simulation of Aztec-style proofs)
- Public fields: asset pair, side (buy/sell)
- Private fields: amount, price limit (hidden via ZK)

### LP Bidding
- View active blind orders (only see asset pair + side)
- Place bids with max fill capacity and price
- Cannot see order sizes until reveal

### Order Execution
- Trader accepts best bid
- Order status transitions: active → executed
- Other bids automatically rejected

### Post-Execution Reveal
- Trader reveals order details with ZK proof verification
- All market participants can view revealed orders
- Full transparency post-execution

## Architecture

### Backend (FastAPI)
- MongoDB collections: users, user_sessions, orders, bids
- ZK proof simulation using SHA256 hashing
- RESTful API with /api prefix

### Frontend (React)
- Shadcn UI components with crypto aesthetic
- Pages: Landing, Dashboard (Trader), LP Dashboard, Order Details, Revealed Orders
- Real-time status updates

## What's Been Implemented (March 19, 2026)

### Phase 1 - Core MVP ✅
- [x] Emergent Google OAuth authentication
- [x] Trader dashboard with order creation
- [x] ZK commitment generation (simulated)
- [x] Selective disclosure (hide amount, show pair/side)
- [x] LP dashboard to view blind orders
- [x] Bidding system for LPs
- [x] Order execution flow
- [x] Post-execution reveal mechanism
- [x] Revealed orders public view
- [x] Crypto aesthetic dark theme

### API Endpoints
- POST /api/auth/session - Exchange session_id for token
- GET /api/auth/me - Get current user
- POST /api/orders - Create blind order
- GET /api/orders - Get user orders
- GET /api/orders/active/all - Get active orders for LP
- POST /api/bids - Create bid
- POST /api/orders/execute - Execute order with bid
- POST /api/orders/{id}/reveal - Reveal order details
- GET /api/orders/revealed/all - Get revealed orders
- GET /api/stats - Platform statistics

## Prioritized Backlog

### P0 (Critical)
- All core features implemented ✅

### P1 (High Priority)
- [ ] Real Aztec SDK integration for actual ZK proofs
- [ ] On-chain settlement integration
- [ ] WebSocket for real-time updates

### P2 (Medium Priority)
- [ ] Order book visualization
- [ ] Price history charts
- [ ] Email notifications for bid updates
- [ ] Advanced order types (partial fills)

### P3 (Nice to Have)
- [ ] Mobile-responsive improvements
- [ ] Dark/light theme toggle
- [ ] Export order history
- [ ] API key generation for programmatic access

## Next Action Items
1. Integrate real Aztec SDK when production-ready
2. Add WebSocket support for real-time bid notifications
3. Consider on-chain settlement for production use
