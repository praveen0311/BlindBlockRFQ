import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API, useAuth } from "@/App";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Lock, Eye, EyeOff, Plus, ArrowRight, LogOut, 
  RefreshCw, Shield, Zap, TrendingUp, TrendingDown,
  Users, Activity, ChevronRight, ExternalLink, Wallet, Link2
} from "lucide-react";
import { createZKOrder } from "@/lib/zkProof";
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useEscrow } from "@/lib/useEscrow";
import { Checkbox } from "@/components/ui/checkbox";

const Dashboard = ({ user }) => {
  const navigate = useNavigate();
  const { logout, updateRole } = useAuth();
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [depositOnChain, setDepositOnChain] = useState(false);
  
  // Web3 hooks
  const { 
    isConnected, 
    depositOrder, 
    isPending: isWeb3Pending, 
    isConfirming, 
    isSuccess: txSuccess,
    txHash 
  } = useEscrow();
  
  // Order form state
  const [orderForm, setOrderForm] = useState({
    base_asset: "ETH",
    quote_asset: "USDC",
    side: "buy",
    amount: "",
    price_limit: ""
  });

  const fetchOrders = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/orders`, { withCredentials: true });
      setOrders(response.data);
    } catch (error) {
      console.error("Failed to fetch orders:", error);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/stats`, { withCredentials: true });
      setStats(response.data);
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  }, []);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchOrders(), fetchStats()]);
      setLoading(false);
    };
    loadData();
  }, [fetchOrders, fetchStats]);

  const handleCreateOrder = async () => {
    if (!orderForm.amount || parseFloat(orderForm.amount) <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    // Check if on-chain deposit is requested but wallet not connected
    if (depositOnChain && !isConnected) {
      toast.error("Please connect your wallet for on-chain deposit");
      return;
    }

    setIsCreating(true);
    try {
      // Generate real ZK proof on client side
      toast.info("Generating ZK proof...");
      const zkOrder = await createZKOrder(parseFloat(orderForm.amount));
      
      const payload = {
        base_asset: orderForm.base_asset,
        quote_asset: orderForm.quote_asset,
        side: orderForm.side,
        amount: parseFloat(orderForm.amount),
        price_limit: orderForm.price_limit ? parseFloat(orderForm.price_limit) : null,
        // Include ZK proof data
        commitment_hash: zkOrder.commitment,
        salt: zkOrder.salt,
        zk_proof: zkOrder.proof,
        on_chain: depositOnChain
      };

      // Create order in backend first
      const response = await axios.post(`${API}/orders`, payload, { withCredentials: true });
      const orderId = response.data.order_id;
      
      // If on-chain deposit is enabled, deposit to smart contract
      if (depositOnChain && orderForm.base_asset === 'ETH') {
        toast.info("Depositing to escrow contract...");
        try {
          await depositOrder(orderId, zkOrder.commitment, parseFloat(orderForm.amount));
          toast.success("Order created with on-chain escrow deposit!");
        } catch (web3Error) {
          console.error("On-chain deposit failed:", web3Error);
          toast.warning("Order created off-chain. On-chain deposit failed: " + web3Error.message);
        }
      } else {
        toast.success("Blind order created with ZK proof!");
      }
      
      setCreateDialogOpen(false);
      setOrderForm({
        base_asset: "ETH",
        quote_asset: "USDC",
        side: "buy",
        amount: "",
        price_limit: ""
      });
      setDepositOnChain(false);
      fetchOrders();
      fetchStats();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to create order");
    } finally {
      setIsCreating(false);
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

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const switchToLP = async () => {
    await updateRole("lp");
    navigate("/lp");
  };

  return (
    <div className="min-h-screen bg-[#050505] grid-bg" data-testid="trader-dashboard">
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
                className="text-[#00F0FF] font-mono text-sm"
                data-testid="nav-trader-btn"
              >
                Trader
              </Button>
              <Button 
                variant="ghost" 
                className="text-[#A1A1AA] font-mono text-sm hover:text-white"
                onClick={switchToLP}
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
            <ConnectButton.Custom>
              {({ account, chain, openConnectModal, openChainModal, openAccountModal, mounted }) => {
                const connected = mounted && account && chain;
                return (
                  <div className={!mounted ? 'opacity-0 pointer-events-none' : ''}>
                    {!connected ? (
                      <Button 
                        onClick={openConnectModal}
                        className="bg-[#00F0FF]/20 border border-[#00F0FF]/50 text-[#00F0FF] hover:bg-[#00F0FF]/30 px-4 py-2 text-sm font-mono"
                        data-testid="connect-wallet-btn"
                      >
                        <Wallet className="w-4 h-4 mr-2" />
                        Connect
                      </Button>
                    ) : (
                      <Button 
                        onClick={openAccountModal}
                        className="bg-[#00FF94]/20 border border-[#00FF94]/50 text-[#00FF94] hover:bg-[#00FF94]/30 px-4 py-2 text-sm font-mono"
                        data-testid="wallet-connected-btn"
                      >
                        <Link2 className="w-4 h-4 mr-2" />
                        {account.displayName}
                      </Button>
                    )}
                  </div>
                );
              }}
            </ConnectButton.Custom>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10">
              <div className="w-2 h-2 rounded-full bg-[#00FF94]"></div>
              <span className="text-sm font-mono text-[#A1A1AA]">{user?.name?.split(' ')[0] || 'User'}</span>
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
                Trader <span className="text-[#00F0FF]">Dashboard</span>
              </h1>
              <p className="text-[#A1A1AA] mt-2">Place blind orders with ZK-protected sizes</p>
            </div>
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button className="btn-primary px-6 py-3 rounded-sm flex items-center gap-2" data-testid="create-order-btn">
                  <Plus className="w-5 h-5" />
                  New Blind Order
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-[#0A0A0B] border-white/10 text-white max-w-md" data-testid="create-order-dialog">
                <DialogHeader>
                  <DialogTitle className="font-mono text-xl flex items-center gap-2">
                    <Shield className="w-5 h-5 text-[#BF00FF]" />
                    Create Blind Order
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-6 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="form-group">
                      <label className="form-label">Base Asset</label>
                      <Select 
                        value={orderForm.base_asset} 
                        onValueChange={(v) => setOrderForm({...orderForm, base_asset: v})}
                      >
                        <SelectTrigger className="input-dark h-12" data-testid="base-asset-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#121214] border-white/10">
                          <SelectItem value="ETH">ETH</SelectItem>
                          <SelectItem value="BTC">BTC</SelectItem>
                          <SelectItem value="SOL">SOL</SelectItem>
                          <SelectItem value="ARB">ARB</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Quote Asset</label>
                      <Select 
                        value={orderForm.quote_asset} 
                        onValueChange={(v) => setOrderForm({...orderForm, quote_asset: v})}
                      >
                        <SelectTrigger className="input-dark h-12" data-testid="quote-asset-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#121214] border-white/10">
                          <SelectItem value="USDC">USDC</SelectItem>
                          <SelectItem value="USDT">USDT</SelectItem>
                          <SelectItem value="DAI">DAI</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Side</label>
                    <div className="grid grid-cols-2 gap-4">
                      <Button
                        type="button"
                        className={`h-12 font-mono uppercase ${orderForm.side === 'buy' 
                          ? 'bg-[#00FF94]/20 text-[#00FF94] border-[#00FF94]/50' 
                          : 'bg-white/5 text-[#A1A1AA] border-white/10'} border`}
                        onClick={() => setOrderForm({...orderForm, side: 'buy'})}
                        data-testid="side-buy-btn"
                      >
                        <TrendingUp className="w-4 h-4 mr-2" />
                        Buy
                      </Button>
                      <Button
                        type="button"
                        className={`h-12 font-mono uppercase ${orderForm.side === 'sell' 
                          ? 'bg-[#FF3B30]/20 text-[#FF3B30] border-[#FF3B30]/50' 
                          : 'bg-white/5 text-[#A1A1AA] border-white/10'} border`}
                        onClick={() => setOrderForm({...orderForm, side: 'sell'})}
                        data-testid="side-sell-btn"
                      >
                        <TrendingDown className="w-4 h-4 mr-2" />
                        Sell
                      </Button>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label flex items-center gap-2">
                      <EyeOff className="w-3 h-3 text-[#BF00FF]" />
                      Amount (Hidden)
                    </label>
                    <Input
                      type="number"
                      placeholder="0.00"
                      value={orderForm.amount}
                      onChange={(e) => setOrderForm({...orderForm, amount: e.target.value})}
                      className="input-dark h-12"
                      data-testid="amount-input"
                    />
                    <p className="text-xs text-[#A1A1AA] mt-2 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      This amount will be ZK-committed and hidden from LPs
                    </p>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Price Limit (Optional)</label>
                    <Input
                      type="number"
                      placeholder="Market price"
                      value={orderForm.price_limit}
                      onChange={(e) => setOrderForm({...orderForm, price_limit: e.target.value})}
                      className="input-dark h-12"
                      data-testid="price-limit-input"
                    />
                  </div>

                  {/* On-Chain Deposit Option */}
                  {orderForm.base_asset === 'ETH' && (
                    <div className="form-group">
                      <div className="flex items-center space-x-3 p-4 rounded-lg bg-[#00F0FF]/10 border border-[#00F0FF]/30">
                        <Checkbox 
                          id="onchain"
                          checked={depositOnChain}
                          onCheckedChange={setDepositOnChain}
                          className="border-[#00F0FF] data-[state=checked]:bg-[#00F0FF] data-[state=checked]:text-black"
                        />
                        <div className="flex-1">
                          <label htmlFor="onchain" className="text-sm font-medium text-white cursor-pointer flex items-center gap-2">
                            <Link2 className="w-4 h-4 text-[#00F0FF]" />
                            Deposit to Escrow (Sepolia)
                          </label>
                          <p className="text-xs text-[#A1A1AA] mt-1">
                            Lock funds on-chain for trustless settlement
                          </p>
                        </div>
                      </div>
                      {depositOnChain && !isConnected && (
                        <p className="text-xs text-[#FFD600] mt-2 flex items-center gap-1">
                          <Wallet className="w-3 h-3" />
                          Connect wallet above to enable on-chain deposit
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="ghost" className="text-[#A1A1AA]">Cancel</Button>
                  </DialogClose>
                  <Button 
                    onClick={handleCreateOrder}
                    disabled={isCreating}
                    className="btn-zk px-6"
                    data-testid="submit-order-btn"
                  >
                    {isCreating ? (
                      <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Shield className="w-4 h-4 mr-2" />
                    )}
                    Create ZK Order
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="card-dark p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-[#A1A1AA] uppercase tracking-widest">Active Orders</p>
                  <p className="text-3xl font-mono font-bold text-[#00F0FF] mt-2" data-testid="stat-active-orders">
                    {stats?.active_orders || 0}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-[#00F0FF]/10 flex items-center justify-center">
                  <Activity className="w-6 h-6 text-[#00F0FF]" />
                </div>
              </div>
            </Card>
            <Card className="card-dark p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-[#A1A1AA] uppercase tracking-widest">Executed</p>
                  <p className="text-3xl font-mono font-bold text-[#FFD600] mt-2" data-testid="stat-executed-orders">
                    {stats?.executed_orders || 0}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-[#FFD600]/10 flex items-center justify-center">
                  <Zap className="w-6 h-6 text-[#FFD600]" />
                </div>
              </div>
            </Card>
            <Card className="card-dark p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-[#A1A1AA] uppercase tracking-widest">Revealed</p>
                  <p className="text-3xl font-mono font-bold text-[#00FF94] mt-2" data-testid="stat-revealed-orders">
                    {stats?.revealed_orders || 0}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-[#00FF94]/10 flex items-center justify-center">
                  <Eye className="w-6 h-6 text-[#00FF94]" />
                </div>
              </div>
            </Card>
            <Card className="card-dark p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-[#A1A1AA] uppercase tracking-widest">Total Bids</p>
                  <p className="text-3xl font-mono font-bold text-[#BF00FF] mt-2" data-testid="stat-total-bids">
                    {stats?.total_bids || 0}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-[#BF00FF]/10 flex items-center justify-center">
                  <Users className="w-6 h-6 text-[#BF00FF]" />
                </div>
              </div>
            </Card>
          </div>

          {/* Orders List */}
          <Card className="card-dark">
            <CardHeader className="border-b border-white/10">
              <div className="flex items-center justify-between">
                <CardTitle className="font-mono text-lg flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#BF00FF]" />
                  Your Orders
                </CardTitle>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => { fetchOrders(); fetchStats(); }}
                  className="text-[#A1A1AA]"
                  data-testid="refresh-orders-btn"
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-12 text-center">
                  <RefreshCw className="w-8 h-8 text-[#00F0FF] animate-spin mx-auto" />
                </div>
              ) : orders.length === 0 ? (
                <div className="p-12 text-center" data-testid="no-orders-message">
                  <EyeOff className="w-12 h-12 text-[#A1A1AA] mx-auto mb-4" />
                  <p className="text-[#A1A1AA]">No orders yet. Create your first blind order!</p>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {orders.map((order) => (
                    <div 
                      key={order.order_id}
                      className="p-6 hover:bg-white/[0.02] transition-colors cursor-pointer flex items-center justify-between"
                      onClick={() => navigate(`/order/${order.order_id}`)}
                      data-testid={`order-row-${order.order_id}`}
                    >
                      <div className="flex items-center gap-6">
                        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                          order.side === 'buy' ? 'bg-[#00FF94]/10' : 'bg-[#FF3B30]/10'
                        }`}>
                          {order.side === 'buy' ? (
                            <TrendingUp className={`w-6 h-6 text-[#00FF94]`} />
                          ) : (
                            <TrendingDown className={`w-6 h-6 text-[#FF3B30]`} />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-lg font-bold">
                              {order.base_asset}/{order.quote_asset}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-xs font-mono uppercase ${getStatusBadge(order.status)}`}>
                              {order.status}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 mt-1">
                            <span className={`text-sm font-mono ${order.side === 'buy' ? 'text-[#00FF94]' : 'text-[#FF3B30]'}`}>
                              {order.side.toUpperCase()}
                            </span>
                            {order.status === 'revealed' ? (
                              <span className="text-sm text-[#A1A1AA] font-mono">
                                {order.amount} {order.base_asset}
                              </span>
                            ) : (
                              <span className="text-sm text-[#BF00FF] font-mono flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                Amount Hidden
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right hidden sm:block">
                          <p className="text-xs text-[#A1A1AA] font-mono">
                            {new Date(order.created_at).toLocaleDateString()}
                          </p>
                          <p className="text-xs text-[#A1A1AA] font-mono mt-1 truncate max-w-[120px]">
                            {order.commitment_hash.slice(0, 8)}...
                          </p>
                        </div>
                        <ChevronRight className="w-5 h-5 text-[#A1A1AA]" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
