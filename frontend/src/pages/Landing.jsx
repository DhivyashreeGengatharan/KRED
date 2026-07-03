import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Sparkles, 
  TrendingUp, 
  Wallet, 
  Zap, 
  ChevronRight, 
  Calculator, 
  ArrowRight,
  ShieldCheck,
  Compass
} from 'lucide-react';
import GlassCard from '../components/GlassCard';

const Landing = () => {
  // Teaser state
  const [dailyTea, setDailyTea] = useState(150);
  const [returnRate, setReturnRate] = useState(12);

  // Quick compound calculations: Monthly contribution P = dailyTea * 365 / 12
  const p = (dailyTea * 365) / 12;
  const r = (returnRate / 100) / 12;

  const getFV = (years) => {
    const months = years * 12;
    if (r === 0) return p * months;
    return p * ((Math.pow(1 + r, months) - 1) / r);
  };

  const cost10 = Math.round(getFV(10));
  const cost20 = Math.round(getFV(20));
  const cost30 = Math.round(getFV(30));

  const formatCurrency = (val) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)} Lakh`;
    return `₹${val.toLocaleString('en-IN')}`;
  };

  return (
    <div className="relative min-h-screen text-slate-300">
      
      {/* Decorative glowing orb background blobs */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-gold-500/10 rounded-full blur-[100px] glow-orb pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[400px] h-[400px] bg-indigo-500/10 rounded-full blur-[120px] glow-orb pointer-events-none" />

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 lg:px-8 pt-16 pb-20 text-center relative z-10">
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-gold-400 mb-6 uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5 fill-gold-400/20 animate-pulse" /> AI-Powered Financial Intelligence
        </div>

        <h1 className="text-4xl md:text-6xl lg:text-7xl font-extrabold text-white tracking-tight leading-none mb-6">
          Compound Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-400 via-gold-500 to-amber-500">Daily Choices.</span>
        </h1>
        
        <p className="max-w-3xl mx-auto text-lg md:text-xl text-slate-400 leading-relaxed mb-10">
          KRED isn't just an expense tracker. It calculates the true opportunity cost of your daily spending, models retirement readiness, and builds alternative financial futures using cognitive behavioral analysis.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            to="/signup"
            className="w-full sm:w-auto bg-gradient-to-r from-gold-500 to-amber-500 hover:from-gold-600 hover:to-amber-600 text-navy-950 font-bold px-8 py-4 rounded-2xl flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all shadow-gold-glow"
          >
            Start Analyzing Free <ArrowRight className="w-5 h-5" />
          </Link>
          <a
            href="#teaser"
            className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-white/5 border border-white/10 font-semibold hover:bg-white/10 hover:border-gold-500/20 text-white transition-all flex items-center justify-center"
          >
            Calculate Opportunity Cost
          </a>
        </div>
      </section>

      {/* Interactive Opportunity Cost Teaser Widget */}
      <section id="teaser" className="max-w-4xl mx-auto px-4 pb-24 relative z-10">
        <GlassCard className="border-gradient-gold p-8 md:p-10 relative overflow-hidden" glow>
          <div className="absolute top-0 right-0 w-24 h-24 bg-gold-500/5 rounded-full blur-2xl pointer-events-none" />
          
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white mb-2">
              The True Value of a Daily Expense
            </h2>
            <p className="text-sm text-slate-400">
              Change the sliders to see what your small daily expenses could become if invested instead.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 items-center">
            {/* Input Controls */}
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-slate-300">Daily Spending Amount</span>
                  <span className="text-gold-400 font-bold">₹{dailyTea}</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="2000"
                  step="50"
                  value={dailyTea}
                  onChange={(e) => setDailyTea(Number(e.target.value))}
                  className="w-full h-2 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
                <div className="flex justify-between text-xs text-slate-500 mt-1">
                  <span>₹50 (e.g. coffee)</span>
                  <span>₹2,000 (e.g. fine dining)</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-slate-300">Expected Annual Return</span>
                  <span className="text-gold-400 font-bold">{returnRate}%</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="20"
                  step="1"
                  value={returnRate}
                  onChange={(e) => setReturnRate(Number(e.target.value))}
                  className="w-full h-2 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
                <div className="flex justify-between text-xs text-slate-500 mt-1">
                  <span>4% (Savings A/C)</span>
                  <span>20% (Aggressive stocks)</span>
                </div>
              </div>
            </div>

            {/* Opportunity Results */}
            <div className="bg-navy-950/60 rounded-2xl p-6 border border-white/5 space-y-4">
              <div className="border-b border-white/5 pb-3">
                <span className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Total Cumulative Cash Spent</span>
                <div className="text-xl font-bold text-slate-200 mt-0.5">
                  ₹{Math.round(dailyTea * 365 * 20).toLocaleString('en-IN')} <span className="text-xs text-slate-500 font-normal">over 20 years</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                  <span className="text-[10px] text-slate-500 uppercase font-semibold">10 Years</span>
                  <div className="text-sm font-black text-gold-400 mt-1">{formatCurrency(cost10)}</div>
                </div>
                <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                  <span className="text-[10px] text-slate-500 uppercase font-semibold">20 Years</span>
                  <div className="text-sm font-black text-gold-400 mt-1">{formatCurrency(cost20)}</div>
                </div>
                <div className="bg-gold-500/10 rounded-xl p-3 border border-gold-500/20">
                  <span className="text-[10px] text-gold-400 uppercase font-bold">30 Years</span>
                  <div className="text-sm font-black text-gold-500 mt-1">{formatCurrency(cost30)}</div>
                </div>
              </div>

              <div className="text-xs text-slate-400 italic text-center pt-2">
                Compound growth calculations based on monthly compounding.
              </div>
            </div>

          </div>
        </GlassCard>
      </section>

      {/* Features Grid */}
      <section id="features" className="max-w-7xl mx-auto px-4 lg:px-8 pb-32 relative z-10">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-extrabold text-white">
            Engineered for Modern Wealth Creators
          </h2>
          <p className="text-slate-400 max-w-xl mx-auto mt-2">
            A comprehensive suite of tools built to optimize your financial habits.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          
          <GlassCard className="flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400 mb-6">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">AI Behavior Analysis</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Connects directly to your expense tracker patterns to flag weekend surges, subscription leakages, and opportunity cost optimizations.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-white/5">
              <span className="text-xs text-gold-400 font-semibold flex items-center gap-1">OpenAI API Integrated <Zap className="w-3.5 h-3.5 fill-gold-400/20" /></span>
            </div>
          </GlassCard>

          <GlassCard className="flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-6">
                <Compass className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Micro Life Simulator</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Compare your current spending path directly against optimized alternative futures side-by-side using sliding variables and rich compound calculations.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-white/5">
              <span className="text-xs text-indigo-400 font-semibold flex items-center gap-1">Wealth Projections <ChevronRight className="w-3.5 h-3.5" /></span>
            </div>
          </GlassCard>

          <GlassCard className="flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Retirement Score</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Get a score from 0-100 indicating your path to freedom. Factors include investment ratios, emergency fund margins, and spending category disciplines.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-white/5">
              <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">Actionable Recommendations <ChevronRight className="w-3.5 h-3.5" /></span>
            </div>
          </GlassCard>

        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-4 lg:px-8 py-8 border-t border-white/5 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} KRED Financial Technologies Inc. All Rights Reserved. Built for premium fintech SaaS intelligence.
      </footer>

    </div>
  );
};

export default Landing;
