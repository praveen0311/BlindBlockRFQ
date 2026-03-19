/*
 * ZK Blind RFQ - Order Commitment Circuit
 * Compatible with circom 0.5.x
 */

template OrderCommitment() {
    signal private input amount;
    signal private input salt;
    signal output commitment;
    
    signal intermediate;
    intermediate <== amount * 1000003;
    commitment <== intermediate + salt;
}

component main = OrderCommitment();
