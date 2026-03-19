import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API, useAuth } from "@/App";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { 
  Lock, Eye, EyeOff, LogOut, RefreshCw, Shield, Zap, 
  TrendingUp, TrendingDown, Users, Activity, DollarSign,
  ChevronRight, AlertTriangle
} from "lucide-react";

const LPDashboard = ({ user }) => {
  const navigate = useNavigate();
  const { logout, updateRole } = useAuth();
  const [activeOrders, setActiveOrders] = useState([]);
  const [myBids, setMyBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bidDialogOpen, setBidDialogOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isSubmittingBid, setIsSubmittingBid] = useState(false);
  
  const [bidForm, setBidForm] = useState({
    bid_price: "",
    max_amount: ""
  });

  const fetchActiveOrders = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/orders/active/all`, { withCredentials: true });
      // Show all orders - own orders will be marked but not biddable
      setActiveOrders(response.data);
    } catch (error) {
      console.error("Failed to fetch active orders:", error);
    }
  }, []);

  const fetchMyBids = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/bids/my`, { withCredentials: true });
      setMyBids(response.data);
    } catch (error) {
      console.error("Failed to fetch bids:", error);
    }
  }, []);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchActiveOrders(), fetchMyBids()]);
      setLoading(false);
    };
    loadData();
  }, [fetchActiveOrders, fetchMyBids]);

  const handleOpenBidDialog = (order) => {
    setSelectedOrder(order);
    setBidForm({ bid_price: "", max_amount: "" });
    setBidDialogOpen(true);
  };

  const handleSubmitBid = async () => {
    if (!bidForm.bid_price || !bidForm.max_amount) {
      toast.error("Please fill in all fields");
      return;
    }

    setIsSubmittingBid(true);
    try {
      await axios.post(`${API}/bids`, {
        order_id: selectedOrder.order_id,
        bid_price: parseFloat(bidForm.bid_price),
        max_amount: parseFloat(bidForm.max_amount)
      }, { withCredentials: true });
      
      toast.success("Bid submitted successfully!");
      setBidDialogOpen(false);
      fetchMyBids();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to submit bid");
    } finally {
      setIsSubmittingBid(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const switchToTrader = async () => {
    await updateRole("trader");
    navigate("/dashboard");
  };

  const getStatusBadge = (status) => {
    const styles = {
      active: "badge-active",
      pending: "badge-pending",
      executed: "badge-executed",
      revealed: "badge-revealed",
      rejected: "bg-red-500/20 text-red-400 border-red-500/30",
      accepted: "badge-revealed"
    };
    return styles[status] || "badge-pending";
  };

  return (
    <div className="min-h-screen bg-[#050505] grid-bg" data-testid="lp-dashboard">
      {/* Navigation */}
      <nav className="nav-fixed">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate("/")}>
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#00F0FF] to-[#BF00FF] flex items-center justify-center">
                <Lock className="w-5 h-5 text-black" />
              </div>
              <span className="font-mono font-bold text-xl tracking-tight">BLIND<span className="text-[#00F0FF]">RFQ</span></span>
            </div>
            <div className="hidden md:flex items-center gap-4 ml-8">
              <Button 
                variant="ghost" 
                className="text-[#A1A1AA] font-mono text-sm hover:text-white"
                onClick={switchToTrader}
                data-testid="nav-trader-btn"
              >
                Trader
              </Button>
              <Button 
                variant="ghost" 
                className="text-[#00F0FF] font-mono text-sm"
                data-testid="nav-lp-btn"
              >
                LP Mode
              </Button>
              <Button 
                variant="ghost" 
                className="text-[#A1A1AA] font-mono text-sm hover:text-white"
                onClick={() => navigate("/revealed")}
                data-testid="nav-revealed-btn"
              >
                Revealed
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-[#BF00FF]/10 border border-[#BF00FF]/30">
              <Users className="w-4 h-4 text-[#BF00FF]" />
              <span className="text-sm font-mono text-[#BF00FF]">LP Mode</span>
            </div>
            <Button 
              variant="ghost" 
              size="icon"
              onClick={handleLogout}
              className="text-[#A1A1AA] hover:text-white"
              data-testid="logout-btn"
            >
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-24 pb-12 px-6">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-mono text-3xl md:text-4xl font-bold tracking-tight">
                Liquidity Provider <span className="text-[#BF00FF]">Dashboard</span>
              </h1>
              <p className="text-[#A1A1AA] mt-2">View blind orders and place bids</p>
            </div>
            <Button 
              variant="outline"
              onClick={() => { fetchActiveOrders(); fetchMyBids(); }}
              className="btn-secondary px-6 py-3 rounded-sm flex items-center gap-2"
              data-testid="refresh-btn"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </Button>
          </div>

          {/* Info Banner */}
          <Card className="card-dark border-[#FFD600]/30 bg-[#FFD600]/5">
            <CardContent className="p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#FFD600] flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-[#FFD600] font-medium">Blind Order Information</p>
                <p className="text-xs text-[#A1A1AA] mt-1">
                  Order sizes are hidden using ZK commitments. You can only see the asset pair and side. 
                  Place bids with your maximum fill capacity.
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="grid lg:grid-cols-2 gap-8">
            {/* Active Orders */}
            <Card className="card-dark">
              <CardHeader className="border-b border-white/10">
                <CardTitle className="font-mono text-lg flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#00F0FF]" />
                  Active Blind Orders
                  <span className="ml-auto text-sm font-normal text-[#A1A1AA]">
                    {activeOrders.length} available
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <div className="p-12 text-center">
                    <RefreshCw className="w-8 h-8 text-[#00F0FF] animate-spin mx-auto" />
                  </div>
                ) : activeOrders.length === 0 ? (
                  <div className="p-12 text-center" data-testid="no-active-orders">
                    <EyeOff className="w-12 h-12 text-[#A1A1AA] mx-auto mb-4" />
                    <p className="text-[#A1A1AA]">No active orders to bid on</p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/5 max-h-[500px] overflow-y-auto">
                    {activeOrders.map((order) => (
                      <div 
                        key={order.order_id}
                        className="p-6 hover:bg-white/[0.02] transition-colors"
                        data-testid={`active-order-${order.order_id}`}
                      >
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-4">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                              order.side === 'buy' ? 'bg-[#00FF94]/10' : 'bg-[#FF3B30]/10'
                            }`}>
                              {order.side === 'buy' ? (
                                <TrendingUp className="w-5 h-5 text-[#00FF94]" />
                              ) : (
                                <TrendingDown className="w-5 h-5 text-[#FF3B30]" />
                              )}
                            </div>
                            <div>
                              <span className="font-mono text-lg font-bold">
                                {order.base_asset}/{order.quote_asset}
                              </span>
                              <span className={`ml-3 text-sm font-mono ${
                                order.side === 'buy' ? 'text-[#00FF94]' : 'text-[#FF3B30]'
                              }`}>
                                {order.side.toUpperCase()}
                              </span>
                            </div>
                          </div>
                          {order.is_owner ? (
                            <span className="px-4 py-2 text-sm rounded-sm bg-white/10 text-[#A1A1AA] font-mono">
                              Your Order
                            </span>
                          ) : (
                            <Button
                              onClick={() => handleOpenBidDialog(order)}
                              className="btn-primary px-4 py-2 text-sm rounded-sm"
                              data-testid={`bid-btn-${order.order_id}`}
                            >
                              <DollarSign className="w-4 h-4 mr-1" />
                              Place Bid
                            </Button>
                          )}
                        </div>
                        
                        <div className="zk-hidden p-4 rounded-lg">
                          <div className="flex items-center gap-2 text-[#BF00FF] mb-2 relative z-10">
                            <Lock className="w-4 h-4" />
                            <span className="text-xs font-mono uppercase tracking-widest">ZK Protected</span>
                          </div>
                          <div className="flex items-center justify-between relative z-10">
                            <span className="text-[#A1A1AA] text-sm">Order Size</span>
                            <span className="font-mono text-lg text-[#BF00FF]">████████</span>
                          </div>
                          <p className="text-xs font-mono text-[#A1A1AA] mt-2 truncate relative z-10">
                            Commitment: {order.commitment_hash.slice(0, 16)}...
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* My Bids */}
            <Card className="card-dark">
              <CardHeader className="border-b border-white/10">
                <CardTitle className="font-mono text-lg flex items-center gap-2">
                  <Zap className="w-5 h-5 text-[#FFD600]" />
                  My Bids
                  <span className="ml-auto text-sm font-normal text-[#A1A1AA]">
                    {myBids.length} submitted
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <div className="p-12 text-center">
                    <RefreshCw className="w-8 h-8 text-[#00F0FF] animate-spin mx-auto" />
                  </div>
                ) : myBids.length === 0 ? (
                  <div className="p-12 text-center" data-testid="no-bids">
                    <DollarSign className="w-12 h-12 text-[#A1A1AA] mx-auto mb-4" />
                    <p className="text-[#A1A1AA]">No bids placed yet</p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/5 max-h-[500px] overflow-y-auto">
                    {myBids.map((bid) => (
                      <div 
                        key={bid.bid_id}
                        className="p-6 hover:bg-white/[0.02] transition-colors"
                        data-testid={`bid-row-${bid.bid_id}`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-mono text-sm text-[#A1A1AA]">
                            Order: {bid.order_id.slice(0, 12)}...
                          </span>
                          <span className={`px-2 py-0.5 rounded text-xs font-mono uppercase ${getStatusBadge(bid.status)}`}>
                            {bid.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-[#A1A1AA] uppercase tracking-widest">Bid Price</p>
                            <p className="font-mono text-lg font-bold text-[#00F0FF]">${bid.bid_price}</p>
                          </div>
                          <div>
                            <p className="text-xs text-[#A1A1AA] uppercase tracking-widest">Max Amount</p>
                            <p className="font-mono text-lg font-bold">{bid.max_amount}</p>
                          </div>
                        </div>
                        <p className="text-xs text-[#A1A1AA] mt-3">
                          {new Date(bid.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Bid Dialog */}
      <Dialog open={bidDialogOpen} onOpenChange={setBidDialogOpen}>
        <DialogContent className="bg-[#0A0A0B] border-white/10 text-white max-w-md" data-testid="bid-dialog">
          <DialogHeader>
            <DialogTitle className="font-mono text-xl flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-[#00F0FF]" />
              Place Bid
            </DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-6 py-4">
              <div className="p-4 rounded-lg bg-white/5 border border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[#A1A1AA] text-sm">Pair</span>
                  <span className="font-mono font-bold">
                    {selectedOrder.base_asset}/{selectedOrder.quote_asset}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1AA] text-sm">Side</span>
                  <span className={`font-mono font-semibold ${
                    selectedOrder.side === 'buy' ? 'text-[#00FF94]' : 'text-[#FF3B30]'
                  }`}>
                    {selectedOrder.side.toUpperCase()}
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Your Bid Price ({selectedOrder.quote_asset})</label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={bidForm.bid_price}
                  onChange={(e) => setBidForm({...bidForm, bid_price: e.target.value})}
                  className="input-dark h-12"
                  data-testid="bid-price-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Max Fill Amount ({selectedOrder.base_asset})</label>
                <Input
                  type="number"
                  placeholder="Maximum you can fill"
                  value={bidForm.max_amount}
                  onChange={(e) => setBidForm({...bidForm, max_amount: e.target.value})}
                  className="input-dark h-12"
                  data-testid="bid-max-amount-input"
                />
                <p className="text-xs text-[#A1A1AA] mt-2">
                  This is the maximum amount you're willing to fill
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" className="text-[#A1A1AA]">Cancel</Button>
            </DialogClose>
            <Button 
              onClick={handleSubmitBid}
              disabled={isSubmittingBid}
              className="btn-primary px-6"
              data-testid="submit-bid-btn"
            >
              {isSubmittingBid ? (
                <RefreshCw className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Zap className="w-4 h-4 mr-2" />
              )}
              Submit Bid
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LPDashboard;
