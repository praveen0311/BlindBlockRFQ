import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/App";
import { Shield, Lock, Eye, EyeOff, Zap, ArrowRight, ChevronDown } from "lucide-react";

const LandingPage = () => {
  const { user, login, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user && !loading) {
      navigate("/dashboard");
    }
  }, [user, loading, navigate]);

  const features = [
    {
      icon: <Lock className="w-8 h-8" />,
      title: "Blind Order Placement",
      description: "Place large orders without revealing your size. Only the asset pair is visible to LPs.",
      color: "#BF00FF"
    },
    {
      icon: <Shield className="w-8 h-8" />,
      title: "ZK Commitment",
      description: "Your order size is cryptographically committed using zero-knowledge proofs.",
      color: "#00F0FF"
    },
    {
      icon: <Eye className="w-8 h-8" />,
      title: "Selective Disclosure",
      description: "Control exactly what information is revealed and when during the RFQ lifecycle.",
      color: "#00FF94"
    },
    {
      icon: <Zap className="w-8 h-8" />,
      title: "Post-Execution Reveal",
      description: "Order details are only revealed after execution, preventing front-running.",
      color: "#FFD600"
    }
  ];

  const howItWorks = [
    {
      step: "01",
      title: "Place Blind Order",
      description: "Enter your order with hidden size. A ZK commitment is generated.",
      status: "hidden"
    },
    {
      step: "02",
      title: "LPs Submit Bids",
      description: "Liquidity providers bid based only on the asset pair and side.",
      status: "bidding"
    },
    {
      step: "03",
      title: "Execute Trade",
      description: "Accept the best bid. The trade executes on-chain.",
      status: "executing"
    },
    {
      step: "04",
      title: "Reveal Details",
      description: "Post-execution, reveal your order size with ZK proof verification.",
      status: "revealed"
    }
  ];

  return (
    <div className="min-h-screen bg-[#050505] grid-bg overflow-hidden">
      {/* Navigation */}
      <nav className="nav-fixed" data-testid="landing-nav">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#00F0FF] to-[#BF00FF] flex items-center justify-center">
              <Lock className="w-5 h-5 text-black" />
            </div>
            <span className="font-mono font-bold text-xl tracking-tight">BLIND<span className="text-[#00F0FF]">RFQ</span></span>
          </div>
          <Button 
            onClick={login}
            className="btn-primary px-6 py-2 rounded-sm"
            data-testid="nav-login-btn"
          >
            Launch App
          </Button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-24 px-6 hero-gradient" data-testid="hero-section">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div className="space-y-8">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#BF00FF]/10 border border-[#BF00FF]/30">
                <Shield className="w-4 h-4 text-[#BF00FF]" />
                <span className="text-sm font-mono text-[#BF00FF]">Powered by Zero-Knowledge Proofs</span>
              </div>
              
              <h1 className="font-mono text-5xl md:text-7xl font-bold tracking-tighter uppercase leading-tight">
                <span className="text-white">Blind</span>
                <br />
                <span className="text-[#00F0FF] text-glow-primary">Block RFQ</span>
              </h1>
              
              <p className="text-lg text-[#A1A1AA] leading-relaxed max-w-lg">
                Execute large DeFi orders without revealing your hand. 
                Zero-knowledge proofs ensure selective disclosure — 
                LPs see the pair, not your size.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4">
                <Button 
                  onClick={login}
                  className="btn-primary px-8 py-4 text-lg rounded-sm flex items-center gap-2"
                  data-testid="hero-get-started-btn"
                >
                  Get Started
                  <ArrowRight className="w-5 h-5" />
                </Button>
                <Button 
                  variant="outline"
                  className="btn-secondary px-8 py-4 text-lg rounded-sm"
                  onClick={() => document.getElementById('how-it-works').scrollIntoView({ behavior: 'smooth' })}
                  data-testid="hero-learn-more-btn"
                >
                  Learn More
                </Button>
              </div>
            </div>

            {/* Visual Demo */}
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-[#00F0FF]/10 to-[#BF00FF]/10 rounded-2xl blur-3xl"></div>
              <div className="relative card-dark p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-mono text-[#A1A1AA] uppercase tracking-widest">Order Preview</span>
                  <div className="flex items-center gap-2 px-3 py-1 rounded-full badge-active">
                    <div className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse"></div>
                    <span className="text-xs font-mono">LIVE</span>
                  </div>
                </div>

                {/* Public Info */}
                <div className="space-y-4 p-6 rounded-lg bg-[#0A0A0B] border border-white/10">
                  <div className="flex items-center gap-2 text-[#00FF94]">
                    <Eye className="w-4 h-4" />
                    <span className="text-xs font-mono uppercase tracking-widest">Visible to LPs</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Pair</span>
                    <span className="font-mono text-2xl font-bold text-white">ETH/USDC</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Side</span>
                    <span className="font-mono text-lg font-semibold text-[#00FF94]">BUY</span>
                  </div>
                </div>

                {/* Hidden Info */}
                <div className="space-y-4 p-6 rounded-lg zk-hidden">
                  <div className="flex items-center gap-2 text-[#BF00FF] relative z-10">
                    <EyeOff className="w-4 h-4" />
                    <span className="text-xs font-mono uppercase tracking-widest">ZK Protected</span>
                  </div>
                  <div className="flex items-center justify-between relative z-10">
                    <span className="text-[#A1A1AA]">Amount</span>
                    <span className="font-mono text-2xl font-bold text-[#BF00FF]">████████</span>
                  </div>
                  <div className="text-xs font-mono text-[#A1A1AA] relative z-10">
                    Commitment: 0x7f3a...9e2c
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <ChevronDown className="w-8 h-8 text-[#A1A1AA]" />
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-6 bg-[#0A0A0B]" data-testid="features-section">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <span className="text-sm font-mono text-[#00F0FF] uppercase tracking-widest">Features</span>
            <h2 className="font-mono text-3xl md:text-5xl font-semibold tracking-tight mt-4">
              Privacy-First <span className="text-[#BF00FF]">Trading</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <div 
                key={index}
                className="card-dark p-8 hover:-translate-y-1 transition-all duration-300 group"
              >
                <div 
                  className="w-14 h-14 rounded-lg mb-6 flex items-center justify-center transition-all duration-300 group-hover:scale-110"
                  style={{ 
                    backgroundColor: `${feature.color}20`,
                    color: feature.color,
                    boxShadow: `0 0 20px ${feature.color}20`
                  }}
                >
                  {feature.icon}
                </div>
                <h3 className="font-mono text-lg font-semibold mb-3">{feature.title}</h3>
                <p className="text-[#A1A1AA] text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-24 px-6" data-testid="how-it-works-section">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <span className="text-sm font-mono text-[#00FF94] uppercase tracking-widest">Process</span>
            <h2 className="font-mono text-3xl md:text-5xl font-semibold tracking-tight mt-4">
              How It <span className="text-[#00F0FF]">Works</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {howItWorks.map((item, index) => (
              <div key={index} className="relative">
                <div className="card-dark p-8 h-full">
                  <span className="font-mono text-5xl font-bold text-white/5">{item.step}</span>
                  <h3 className="font-mono text-lg font-semibold mt-4 mb-3">{item.title}</h3>
                  <p className="text-[#A1A1AA] text-sm leading-relaxed">{item.description}</p>
                  <div className={`mt-6 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono uppercase ${
                    item.status === 'hidden' ? 'badge-pending' :
                    item.status === 'bidding' ? 'badge-active' :
                    item.status === 'executing' ? 'badge-executed' :
                    'badge-revealed'
                  }`}>
                    {item.status === 'hidden' && <EyeOff className="w-3 h-3" />}
                    {item.status === 'bidding' && <Zap className="w-3 h-3" />}
                    {item.status === 'executing' && <Lock className="w-3 h-3" />}
                    {item.status === 'revealed' && <Eye className="w-3 h-3" />}
                    {item.status}
                  </div>
                </div>
                {index < 3 && (
                  <div className="hidden lg:block absolute top-1/2 -right-3 w-6 h-0.5 bg-gradient-to-r from-[#00F0FF] to-transparent"></div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-6 bg-gradient-to-b from-[#0A0A0B] to-[#050505]" data-testid="cta-section">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="font-mono text-3xl md:text-5xl font-bold tracking-tight mb-6">
            Ready to Trade <span className="text-[#00F0FF]">Privately</span>?
          </h2>
          <p className="text-lg text-[#A1A1AA] mb-10">
            Join the future of DeFi trading where your order size stays hidden until execution.
          </p>
          <Button 
            onClick={login}
            className="btn-primary px-12 py-5 text-lg rounded-sm"
            data-testid="cta-launch-btn"
          >
            Launch App
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-white/5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#00F0FF]" />
            <span className="font-mono font-bold">BLINDRFQ</span>
          </div>
          <p className="text-sm text-[#A1A1AA]">
            ZK Blind RFQ Demo • Built with Aztec
          </p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
