import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API, useAuth } from "@/App";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Lock, Eye, ArrowLeft, RefreshCw, TrendingUp, TrendingDown,
  CheckCircle, ExternalLink
} from "lucide-react";

const RevealedOrders = ({ user }) => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRevealedOrders = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/orders/revealed/all`, { withCredentials: true });
      setOrders(response.data);
    } catch (error) {
      console.error("Failed to fetch revealed orders:", error);
    }
  }, []);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await fetchRevealedOrders();
      setLoading(false);
    };
    loadData();
  }, [fetchRevealedOrders]);

  return (
    <div className="min-h-screen bg-[#050505] grid-bg" data-testid="revealed-orders-page">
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
          <Button 
            variant="outline"
            onClick={fetchRevealedOrders}
            className="btn-secondary px-4 py-2 rounded-sm flex items-center gap-2"
            data-testid="refresh-btn"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-24 pb-12 px-6">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Header */}
          <div>
            <h1 className="font-mono text-3xl md:text-4xl font-bold tracking-tight">
              Revealed <span className="text-[#00FF94]">Orders</span>
            </h1>
            <p className="text-[#A1A1AA] mt-2">
              Post-execution revealed orders with verified ZK proofs
            </p>
          </div>

          {/* Orders Grid */}
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <RefreshCw className="w-12 h-12 text-[#00F0FF] animate-spin" />
            </div>
          ) : orders.length === 0 ? (
            <Card className="card-dark">
              <CardContent className="p-12 text-center">
                <Eye className="w-16 h-16 text-[#A1A1AA] mx-auto mb-4" />
                <h3 className="font-mono text-xl mb-2">No Revealed Orders Yet</h3>
                <p className="text-[#A1A1AA]">
                  Orders will appear here after they are executed and revealed by traders.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {orders.map((order) => (
                <Card 
                  key={order.order_id}
                  className="card-dark border-[#00FF94]/20 hover:border-[#00FF94]/40 transition-colors cursor-pointer"
                  onClick={() => navigate(`/order/${order.order_id}`)}
                  data-testid={`revealed-order-${order.order_id}`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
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
                          <CardTitle className="font-mono text-lg">
                            {order.base_asset}/{order.quote_asset}
                          </CardTitle>
                          <span className={`text-sm font-mono ${
                            order.side === 'buy' ? 'text-[#00FF94]' : 'text-[#FF3B30]'
                          }`}>
                            {order.side.toUpperCase()}
                          </span>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-[#A1A1AA]" />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="p-4 rounded-lg zk-revealed animate-reveal">
                      <div className="flex items-center justify-between">
                        <span className="text-[#A1A1AA] text-sm">Revealed Amount</span>
                        <span className="font-mono font-bold text-xl text-[#00FF94]">
                          {order.amount} {order.base_asset}
                        </span>
                      </div>
                      {order.price_limit && (
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-[#A1A1AA] text-sm">Price Limit</span>
                          <span className="font-mono font-medium">${order.price_limit}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-[#00FF94]">
                      <CheckCircle className="w-4 h-4" />
                      <span className="text-xs font-mono">ZK Verified</span>
                    </div>

                    <div className="pt-3 border-t border-white/10">
                      <p className="text-xs text-[#A1A1AA]">
                        Revealed: {order.revealed_at ? new Date(order.revealed_at).toLocaleString() : 'N/A'}
                      </p>
                      <p className="text-xs text-[#A1A1AA] truncate mt-1">
                        Commitment: {order.commitment_hash.slice(0, 20)}...
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default RevealedOrders;
