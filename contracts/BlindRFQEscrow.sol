// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title BlindRFQEscrow
 * @notice Simple escrow contract for ZK Blind RFQ on Sepolia
 * @dev Trader deposits ETH → LP fills order → Funds released
 */
contract BlindRFQEscrow {
    
    struct Order {
        bytes32 orderId;           // Off-chain order ID hash
        address trader;            // Order creator
        address lp;                // Liquidity provider (seller)
        uint256 depositAmount;     // ETH deposited
        bytes32 commitmentHash;    // ZK commitment (hidden amount)
        bool isDeposited;
        bool isExecuted;
        bool isRevealed;
        uint256 createdAt;
    }
    
    mapping(bytes32 => Order) public orders;
    mapping(address => bytes32[]) public traderOrders;
    mapping(address => bytes32[]) public lpOrders;
    
    uint256 public totalDeposits;
    uint256 public totalExecuted;
    
    // Events
    event OrderDeposited(bytes32 indexed orderId, address indexed trader, uint256 amount, bytes32 commitmentHash);
    event OrderExecuted(bytes32 indexed orderId, address indexed lp, uint256 amount);
    event OrderRevealed(bytes32 indexed orderId, uint256 revealedAmount);
    event OrderRefunded(bytes32 indexed orderId, address indexed trader, uint256 amount);
    
    /**
     * @notice Trader deposits ETH for a blind order
     * @param orderId Off-chain order ID (hashed)
     * @param commitmentHash ZK commitment of the order amount
     */
    function depositOrder(bytes32 orderId, bytes32 commitmentHash) external payable {
        require(msg.value > 0, "Must deposit ETH");
        require(!orders[orderId].isDeposited, "Order already deposited");
        
        orders[orderId] = Order({
            orderId: orderId,
            trader: msg.sender,
            lp: address(0),
            depositAmount: msg.value,
            commitmentHash: commitmentHash,
            isDeposited: true,
            isExecuted: false,
            isRevealed: false,
            createdAt: block.timestamp
        });
        
        traderOrders[msg.sender].push(orderId);
        totalDeposits += msg.value;
        
        emit OrderDeposited(orderId, msg.sender, msg.value, commitmentHash);
    }
    
    /**
     * @notice LP executes the order by filling it
     * @param orderId The order to execute
     */
    function executeOrder(bytes32 orderId) external {
        Order storage order = orders[orderId];
        require(order.isDeposited, "Order not deposited");
        require(!order.isExecuted, "Already executed");
        require(msg.sender != order.trader, "Trader cannot self-execute");
        
        order.lp = msg.sender;
        order.isExecuted = true;
        
        lpOrders[msg.sender].push(orderId);
        totalExecuted += order.depositAmount;
        
        // Transfer funds to LP
        payable(msg.sender).transfer(order.depositAmount);
        
        emit OrderExecuted(orderId, msg.sender, order.depositAmount);
    }
    
    /**
     * @notice Reveal the order amount after execution
     * @param orderId The order to reveal
     * @param revealedAmount The actual order amount
     */
    function revealOrder(bytes32 orderId, uint256 revealedAmount) external {
        Order storage order = orders[orderId];
        require(order.isExecuted, "Order not executed");
        require(!order.isRevealed, "Already revealed");
        require(msg.sender == order.trader, "Only trader can reveal");
        
        order.isRevealed = true;
        
        emit OrderRevealed(orderId, revealedAmount);
    }
    
    /**
     * @notice Trader refunds their deposit if order not executed
     * @param orderId The order to refund
     */
    function refundOrder(bytes32 orderId) external {
        Order storage order = orders[orderId];
        require(order.isDeposited, "Order not deposited");
        require(!order.isExecuted, "Cannot refund executed order");
        require(msg.sender == order.trader, "Only trader can refund");
        
        uint256 amount = order.depositAmount;
        order.depositAmount = 0;
        order.isDeposited = false;
        
        totalDeposits -= amount;
        
        payable(msg.sender).transfer(amount);
        
        emit OrderRefunded(orderId, msg.sender, amount);
    }
    
    /**
     * @notice Get order details
     */
    function getOrder(bytes32 orderId) external view returns (
        address trader,
        address lp,
        uint256 depositAmount,
        bytes32 commitmentHash,
        bool isDeposited,
        bool isExecuted,
        bool isRevealed,
        uint256 createdAt
    ) {
        Order storage order = orders[orderId];
        return (
            order.trader,
            order.lp,
            order.depositAmount,
            order.commitmentHash,
            order.isDeposited,
            order.isExecuted,
            order.isRevealed,
            order.createdAt
        );
    }
    
    /**
     * @notice Get trader's orders
     */
    function getTraderOrders(address trader) external view returns (bytes32[] memory) {
        return traderOrders[trader];
    }
    
    /**
     * @notice Get LP's filled orders
     */
    function getLPOrders(address lp) external view returns (bytes32[] memory) {
        return lpOrders[lp];
    }
    
    /**
     * @notice Get contract stats
     */
    function getStats() external view returns (uint256 deposits, uint256 executed, uint256 balance) {
        return (totalDeposits, totalExecuted, address(this).balance);
    }
    
    receive() external payable {}
}
