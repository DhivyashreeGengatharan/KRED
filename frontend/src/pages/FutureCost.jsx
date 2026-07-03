import React, { useState, useEffect } from 'react';
import { useAuth, API_URL } from '../context/AuthContext';
import { 
  Calculator, 
  HelpCircle, 
  TrendingUp, 
  Wallet, 
  ShieldCheck,
  ChevronRight,
  TrendingDown
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import GlassCard from '../components/GlassCard';

const FutureCost = () => {
  const { token } = useAuth();
  
  // Input parameters
  const [dailyAmount, setDailyAmount] = useState(200);
  const [years, setYears] = useState(30);
  const [expectedReturn, setExpectedReturn] = useState(12);

  // Result state
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const calculateCost = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/calculator/opportunity-cost`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          dailyAmount,
          years,
          expectedReturn
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Calculation failed');

      setResults(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Recalculate whenever inputs change
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      calculateCost();
    }, 200); // Debounce to prevent immediate fire on sliders slide

    return () => clearTimeout(delayDebounceFn);
  }, [dailyAmount, years, expectedReturn]);

  const formatCurrency = (val) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)} Lakh`;
    return `₹${val.toLocaleString('en-IN')}`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">
      
      {/* Page Title */}
      <div>
        <h1 className="text-3xl font-extrabold text-white">Future Cost Calculator</h1>
        <p className="text-sm text-slate-400 mt-1">
          Evaluate the long-term wealth lost by making minor daily expenses instead of investing the cash.
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-300 rounded-xl p-4">
          {error}
        </div>
      )}

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column (Inputs) */}
        <div className="space-y-6">
          <GlassCard className="p-6 border-gradient-gold" glow>
            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-gold-500" /> Opportunity Settings
            </h3>

            <div className="space-y-6">
              {/* Daily expense slider */}
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-slate-300">Daily Expense Amount</span>
                  <span className="text-gold-400 font-bold">₹{dailyAmount}</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="1500"
                  step="50"
                  value={dailyAmount}
                  onChange={(e) => setDailyAmount(Number(e.target.value))}
                  className="w-full h-2 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
                <div className="flex justify-between text-xs text-slate-500 mt-1">
                  <span>₹50</span>
                  <span>₹1,500</span>
                </div>
              </div>

              {/* Time Horizon Slider */}
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-slate-300">Time Horizon (Years)</span>
                  <span className="text-gold-400 font-bold">{years} Years</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="40"
                  step="1"
                  value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  className="w-full h-2 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
                <div className="flex justify-between text-xs text-slate-500 mt-1">
                  <span>5 years</span>
                  <span>40 years</span>
                </div>
              </div>

              {/* Expected Yield Slider */}
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-slate-300">Expected Annual Return</span>
                  <span className="text-gold-400 font-bold">{expectedReturn}%</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="20"
                  step="0.5"
                  value={expectedReturn}
                  onChange={(e) => setExpectedReturn(Number(e.target.value))}
                  className="w-full h-2 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
                <div className="flex justify-between text-xs text-slate-500 mt-1">
                  <span>4% (Fixed)</span>
                  <span>20% (Equity)</span>
                </div>
              </div>
            </div>

            <div className="mt-8 bg-black/35 rounded-xl p-4 border border-white/5 text-xs text-slate-400">
              📌 KRED uses a monthly compounding ordinary annuity model. The opportunity cost reflects final projected interest earnings minus basic cash values.
            </div>
          </GlassCard>
        </div>

        {/* Right Column (Results and Charts) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Summary results cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Total Spent */}
            <GlassCard className="p-5 flex flex-col justify-between bg-white/5 border border-white/10">
              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Total Cash Spent</span>
                <h3 className="text-xl font-extrabold text-white">
                  {results ? formatCurrency(results.totalSpent) : '₹0'}
                </h3>
              </div>
              <p className="text-[11px] text-slate-400 mt-4 flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5 text-red-400" /> basic uninvested cost
              </p>
            </GlassCard>

            {/* Future Value */}
            <GlassCard className="p-5 flex flex-col justify-between bg-white/5 border border-white/10">
              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Future Value if Invested</span>
                <h3 className="text-xl font-extrabold text-gold-400">
                  {results ? formatCurrency(results.futureValue) : '₹0'}
                </h3>
              </div>
              <p className="text-[11px] text-slate-400 mt-4 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> potential wealth value
              </p>
            </GlassCard>

            {/* Opportunity Cost */}
            <GlassCard className="p-5 flex flex-col justify-between border-gradient-gold" glow>
              <div>
                <span className="text-[10px] text-gold-400 uppercase tracking-wider font-bold block mb-1">Net Opportunity Cost</span>
                <h3 className="text-xl font-extrabold text-gold-500">
                  {results ? formatCurrency(results.opportunityCost) : '₹0'}
                </h3>
              </div>
              <p className="text-[11px] text-slate-300 mt-4 font-semibold flex items-center gap-1">
                <ChevronRight className="w-3.5 h-3.5 text-gold-500" /> lost compounding growth
              </p>
            </GlassCard>

          </div>

          {/* Growth Chart */}
          <GlassCard className="p-6">
            <div className="mb-6">
              <h3 className="text-lg font-bold text-white">Opportunity Cost Growth Trend</h3>
              <p className="text-xs text-slate-500">Yearly comparison between cash spent vs compound growth value</p>
            </div>
            
            <div className="w-full h-80">
              {loading ? (
                <div className="w-full h-full flex items-center justify-center text-slate-500">Calculating compounding metrics...</div>
              ) : results?.yearlyBreakdown ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={results.yearlyBreakdown} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorFv" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#eab308" stopOpacity={0.25}/>
                        <stop offset="95%" stopColor="#eab308" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorSpent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="year" stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `Yr ${v}`} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} tickFormatter={(value) => value >= 10000000 ? `${(value/10000000).toFixed(1)}Cr` : value >= 100000 ? `${(value/100000).toFixed(0)}L` : value} />
                    <Tooltip formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area type="monotone" name="Compound Potential (FV)" dataKey="cumulativeValue" stroke="#eab308" strokeWidth={2.5} fillOpacity={1} fill="url(#colorFv)" />
                    <Area type="monotone" name="Cumulative Cash Spent" dataKey="cumulativeSpent" stroke="#ef4444" strokeWidth={1.5} fillOpacity={1} fill="url(#colorSpent)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">No projection data compiled.</div>
              )}
            </div>
          </GlassCard>

        </div>

      </div>

    </div>
  );
};

export default FutureCost;
