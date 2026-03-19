import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { API, useAuth } from "@/App";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { 
  Lock, Eye, EyeOff, ArrowLeft, RefreshCw, Shield, Zap, 
  TrendingUp, TrendingDown, Check, X, DollarSign, Clock,
  CheckCircle, AlertTriangle, Sparkles, Cpu
} from "lucide-react";
import { verifyProof } from "@/lib/zkProof";

const OrderDetails = ({ user }) => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [revealData, setRevealData] = useState(null);
  const [showRevealDialog, setShowRevealDialog] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/orders/${orderId}`, { withCredentials: true });
      setOrder(response.data);
    } catch (error) {
      console.error("Failed to fetch order:", error);
      toast.error("Order not found");
      navigate("/dashboard");
    }
  }, [orderId, navigate]);

  const fetchBids = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/bids/order/${orderId}`, { withCredentials: true });
      setBids(response.data);
    } catch (error) {
      // User might not be owner, which is fine
      console.log("Could not fetch bids");
    }
  }, [orderId]);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchOrder(), fetchBids()]);
      setLoading(false);
    };
    loadData();
    
    // Auto-refresh bids every 10 seconds for active orders
    const interval = setInterval(() => {
      fetchBids();
    }, 10000);
    
    return () => clearInterval(interval);
  }, [fetchOrder, fetchBids]);

  const handleExecute = async (bidId) => {
    setExecuting(true);
    try {
      await axios.post(`${API}/orders/execute`, {
        order_id: orderId,
        bid_id: bidId
      }, { withCredentials: true });
      
      toast.success("Order executed successfully!");
      fetchOrder();
      fetchBids();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to execute order");
    } finally {
      setExecuting(false);
    }
  };

  const handleReveal = async () => {
    setRevealing(true);
    try {
      const response = await axios.post(`${API}/orders/${orderId}/reveal`, {}, { withCredentials: true });
      setRevealData(response.data);
      setShowRevealDialog(true);
      toast.success("Order revealed successfully!");
      fetchOrder();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to reveal order");
    } finally {
      setRevealing(false);
    }
  };

  const getStatusBadge = (status) => {
    const styles = {
      active: "badge-active",
      pending: "badge-pending",
      executed: "badge-executed",
      revealed: "badge-revealed",
      cancelled: "bg-red-500/20 text-red-400 border-red-500/30"
    };
    return styles[status] || "badge-pending";
  };

  const isOwner = order?.user_id === user?.user_id;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <RefreshCw className="w-12 h-12 text-[#00F0FF] animate-spin" />
      </div>
    );
  }

  if (!order) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#050505] grid-bg" data-testid="order-details-page">
      {/* Navigation */}
      <nav className="nav-fixed">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigate("/dashboard")}
              className="text-[#A1A1AA] hover:text-white"
              data-testid="back-btn"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#00F0FF] to-[#BF00FF] flex items-center justify-center">
                <Lock className="w-5 h-5 text-black" />
              </div>
              <span className="font-mono font-bold text-xl tracking-tight">BLIND<span className="text-[#00F0FF]">RFQ</span></span>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-24 pb-12 px-6">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="font-mono text-3xl md:text-4xl font-bold tracking-tight">
                  {order.base_asset}/{order.quote_asset}
                </h1>
                <span className={`px-3 py-1 rounded text-sm font-mono uppercase ${getStatusBadge(order.status)}`}>
                  {order.status}
                </span>
              </div>
              <p className="text-[#A1A1AA] font-mono text-sm">Order ID: {order.order_id}</p>
            </div>
            <div className="flex gap-3">
              {order.status === 'executed' && isOwner && (
                <Button 
                  onClick={handleReveal}
                  disabled={revealing}
                  className="btn-zk px-6 py-3 rounded-sm flex items-center gap-2"
                  data-testid="reveal-btn"
                >
                  {revealing ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                  Reveal Order
                </Button>
              )}
              <Button 
                variant="outline"
                onClick={() => { fetchOrder(); fetchBids(); }}
                className="btn-secondary px-4 py-3 rounded-sm"
                data-testid="refresh-btn"
              >
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Order Details Card */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Public Information */}
            <Card className="card-dark">
              <CardHeader className="border-b border-white/10">
                <CardTitle className="font-mono text-lg flex items-center gap-2">
                  <Eye className="w-5 h-5 text-[#00FF94]" />
                  Public Information
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between py-3 border-b border-white/5">
                  <span className="text-[#A1A1AA]">Asset Pair</span>
                  <span className="font-mono font-bold text-xl">{order.base_asset}/{order.quote_asset}</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-white/5">
                  <span className="text-[#A1A1AA]">Side</span>
                  <div className={`flex items-center gap-2 ${order.side === 'buy' ? 'text-[#00FF94]' : 'text-[#FF3B30]'}`}>
                    {order.side === 'buy' ? (
                      <TrendingUp className="w-5 h-5" />
                    ) : (
                      <TrendingDown className="w-5 h-5" />
                    )}
                    <span className="font-mono font-semibold">{order.side.toUpperCase()}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-white/5">
                  <span className="text-[#A1A1AA]">Status</span>
                  <span className={`px-3 py-1 rounded text-sm font-mono uppercase ${getStatusBadge(order.status)}`}>
                    {order.status}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-[#A1A1AA]">Created</span>
                  <span className="font-mono text-sm">{new Date(order.created_at).toLocaleString()}</span>
                </div>
              </CardContent>
            </Card>

            {/* Private Information */}
            <Card className={`card-dark ${order.status === 'revealed' ? 'border-[#00FF94]/30' : 'border-[#BF00FF]/30'}`}>
              <CardHeader className="border-b border-white/10">
                <CardTitle className="font-mono text-lg flex items-center gap-2">
                  {order.status === 'revealed' ? (
                    <>
                      <Eye className="w-5 h-5 text-[#00FF94]" />
                      Revealed Information
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-5 h-5 text-[#BF00FF]" />
                      ZK Protected
                    </>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {order.status === 'revealed' || (isOwner && order.amount !== 'HIDDEN (ZK Protected)') ? (
                  <div className="space-y-4 animate-reveal">
                    <div className="flex items-center justify-between py-3 border-b border-white/5">
                      <span className="text-[#A1A1AA]">Amount</span>
                      <span className="font-mono font-bold text-2xl text-[#00FF94]">
                        {order.amount} {order.base_asset}
                      </span>
                    </div>
                    {order.price_limit && (
                      <div className="flex items-center justify-between py-3 border-b border-white/5">
                        <span className="text-[#A1A1AA]">Price Limit</span>
                        <span className="font-mono font-bold text-lg">
                          ${order.price_limit}
                        </span>
                      </div>
                    )}
                    {order.status === 'revealed' && (
                      <div className="mt-4 p-4 rounded-lg bg-[#00FF94]/10 border border-[#00FF94]/30">
                        <div className="flex items-center gap-2 text-[#00FF94]">
                          <CheckCircle className="w-5 h-5" />
                          <span className="font-mono text-sm">ZK Proof Verified</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="zk-hidden p-6 rounded-lg">
                    <div className="space-y-4 relative z-10">
                      <div className="flex items-center justify-between py-3">
                        <span className="text-[#A1A1AA]">Amount</span>
                        <span className="font-mono text-2xl text-[#BF00FF]">████████</span>
                      </div>
                      <div className="flex items-center justify-between py-3">
                        <span className="text-[#A1A1AA]">Price Limit</span>
                        <span className="font-mono text-lg text-[#BF00FF]">████</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* ZK Proof Section */}
          <Card className="card-dark">
            <CardHeader className="border-b border-white/10">
              <CardTitle className="font-mono text-lg flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#BF00FF]" />
                ZK Commitment
                {order.proof_source === 'client_groth16' && (
                  <span className="ml-2 px-2 py-0.5 rounded text-xs font-mono bg-[#00F0FF]/20 text-[#00F0FF] border border-[#00F0FF]/30">
                    <Cpu className="w-3 h-3 inline mr-1" />
                    Groth16
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-4">
                {order.proof_source === 'client_groth16' && (
                  <div className="p-4 rounded-lg bg-[#00F0FF]/10 border border-[#00F0FF]/30 mb-4">
                    <div className="flex items-center gap-2 text-[#00F0FF]">
                      <Cpu className="w-5 h-5" />
                      <span className="font-mono text-sm font-semibold">Real ZK Proof (Browser-Generated)</span>
                    </div>
                    <p className="text-xs text-[#A1A1AA] mt-2">
                      This proof was generated client-side using BN128 elliptic curve cryptography.
                      The amount is cryptographically committed without being revealed.
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-xs font-mono text-[#A1A1AA] uppercase tracking-widest mb-2">Commitment Hash</p>
                  <div className="p-4 rounded-lg bg-black/30 border border-white/10">
                    <code className="font-mono text-sm text-[#00F0FF] break-all">{order.commitment_hash}</code>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-mono text-[#A1A1AA] uppercase tracking-widest mb-2">ZK Proof</p>
                  <div className="p-4 rounded-lg bg-black/30 border border-white/10 max-h-32 overflow-y-auto">
                    <code className="font-mono text-xs text-[#BF00FF] break-all">{order.zk_proof}</code>
                  </div>
                </div>
                <p className="text-xs text-[#A1A1AA]">
                  The commitment hash cryptographically binds the order size without revealing it. 
                  The ZK proof proves knowledge of the committed value using {order.proof_source === 'client_groth16' ? 'Groth16 protocol on BN128 curve' : 'SHA-256 hash function'}.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Bids Section (Only for owner) */}
          {isOwner && bids.length > 0 && (
            <Card className="card-dark">
              <CardHeader className="border-b border-white/10">
                <CardTitle className="font-mono text-lg flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-[#FFD600]" />
                  Received Bids
                  <span className="ml-auto text-sm font-normal text-[#A1A1AA]">
                    {bids.length} bids
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-white/5">
                  {bids.map((bid) => (
                    <div 
                      key={bid.bid_id}
                      className="p-6 flex items-center justify-between"
                      data-testid={`bid-${bid.bid_id}`}
                    >
                      <div>
                        <p className="font-mono font-medium">{bid.lp_name}</p>
                        <div className="flex items-center gap-4 mt-2">
                          <span className="text-sm text-[#A1A1AA]">
                            Price: <span className="text-[#00F0FF] font-mono">${bid.bid_price}</span>
                          </span>
                          <span className="text-sm text-[#A1A1AA]">
                            Max: <span className="text-white font-mono">{bid.max_amount}</span>
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {bid.status === 'pending' && order.status === 'active' && (
                          <Button
                            onClick={() => handleExecute(bid.bid_id)}
                            disabled={executing}
                            className="btn-primary px-4 py-2 text-sm rounded-sm"
                            data-testid={`accept-bid-${bid.bid_id}`}
                          >
                            {executing ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <Check className="w-4 h-4 mr-1" />
                                Accept
                              </>
                            )}
                          </Button>
                        )}
                        {bid.status === 'executed' && (
                          <span className="badge-executed px-3 py-1 rounded text-sm font-mono uppercase">
                            Executed
                          </span>
                        )}
                        {bid.status === 'rejected' && (
                          <span className="bg-red-500/20 text-red-400 border border-red-500/30 px-3 py-1 rounded text-sm font-mono uppercase">
                            Rejected
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* No Bids Message */}
          {isOwner && bids.length === 0 && order.status === 'active' && (
            <Card className="card-dark">
              <CardContent className="p-12 text-center">
                <Clock className="w-12 h-12 text-[#A1A1AA] mx-auto mb-4" />
                <p className="text-[#A1A1AA]">Waiting for LP bids...</p>
                <p className="text-xs text-[#A1A1AA] mt-2">LPs can only see your asset pair and side</p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* Reveal Dialog */}
      <Dialog open={showRevealDialog} onOpenChange={setShowRevealDialog}>
        <DialogContent className="bg-[#0A0A0B] border-[#00FF94]/30 text-white max-w-md" data-testid="reveal-dialog">
          <DialogHeader>
            <DialogTitle className="font-mono text-xl flex items-center gap-2 text-[#00FF94]">
              <Sparkles className="w-5 h-5" />
              Order Revealed!
            </DialogTitle>
          </DialogHeader>
          {revealData && (
            <div className="py-6 space-y-6">
              <div className="p-6 rounded-lg zk-revealed animate-reveal">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Amount</span>
                    <span className="font-mono font-bold text-2xl text-[#00FF94]">
                      {revealData.revealed_data.amount} {revealData.revealed_data.base_asset}
                    </span>
                  </div>
                  {revealData.revealed_data.price_limit && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#A1A1AA]">Price Limit</span>
                      <span className="font-mono font-bold text-lg">
                        ${revealData.revealed_data.price_limit}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-lg bg-[#00FF94]/10 border border-[#00FF94]/30">
                <div className="flex items-center gap-2 text-[#00FF94]">
                  <CheckCircle className="w-5 h-5" />
                  <span className="font-mono text-sm">ZK Verification: {revealData.zk_verification}</span>
                </div>
              </div>

              <p className="text-xs text-[#A1A1AA] text-center">
                The order details are now public and verifiable by all participants.
              </p>
            </div>
          )}
          <DialogFooter>
            <Button 
              onClick={() => setShowRevealDialog(false)}
              className="btn-primary px-6 w-full"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OrderDetails;
