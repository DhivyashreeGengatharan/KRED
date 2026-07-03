import React, { useState, useEffect } from 'react';
import { useAuth, API_URL } from '../context/AuthContext';
import { 
  Compass, 
  HelpCircle, 
  Sparkles, 
  TrendingUp, 
  ChevronRight,
  TrendingDown,
  ArrowRight,
  Info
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

const LifeSimulator = () => {
  const { token, user } = useAuth();

  // Input states
  const [income, setIncome] = useState(user?.income || 80000);
  const [currentSpending, setCurrentSpending] = useState(45000);
  const [increasedSavings, setIncreasedSavings] = useState(10000);
  const [returnRate, setReturnRate] = useState(12);

  // Result state
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Sync user income once loaded
  useEffect(() => {
    if (user?.income) {
      setIncome(user.income);
      // Set sensible initial spending based on income (e.g. 60%)
      setCurrentSpending(Math.round(user.income * 0.6));
    }
  }, [user]);

  const simulateLifePath = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/calculator/simulator`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          income,
          currentSpending,
          increasedSavings,
          returnRate
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Simulation execution failed');

      setResults(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      simulateLifePath();
    }, 200);

    return () => clearTimeout(delayDebounceFn);
  }, [income, currentSpending, increasedSavings, returnRate]);

  const formatCurrency = (val) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)} Lakh`;
    return `₹${val.toLocaleString('en-IN')}`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">
      
      {/* Title */}
      <div>
        <h1 className="text-3xl font-extrabold text-white">Micro Life Simulator</h1>
        <p className="text-sm text-slate-400 mt-1">
          Compare your current projection curve side-by-side with an optimized budget configuration.
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-300 rounded-xl p-4">
          {error}
        </div>
      )}

      {/* Simulator Interface Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column (Inputs) */}
        <div className="space-y-6">
          <GlassCard className="p-6 border-gradient-gold" glow>
            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <Compass className="w-5 h-5 text-gold-500" /> Life Path Settings
            </h3>

            <div className="space-y-6">
              
              {/* Income input */}
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-slate-300">Monthly Net Income</span>
                  <span className="text-gold-400 font-bold">₹{income.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min="20000"
                  max="500000"
                  step="5000"
                  value={income}
                  onChange={(e) => {
                    const inc = Number(e.target.value);
                    setIncome(inc);
                    // Prevent spending exceeding new income slider value
                    if (currentSpending > inc) setCurrentSpending(Math.round(inc * 0.8));
                  }}
                  className="w-full h-2 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
              </div>

              {/* Monthly Spending */}
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-slate-300">Current Monthly Spending</span>
                  <span className="text-rose-400 font-bold">₹{currentSpending.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min="10000"
                  max={income}
                  step="2000"
                  value={currentSpending}
                  onChange={(e) => setCurrentSpending(Number(e.target.value))}
                  className="w-full h-2 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
                <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                  <span>Current savings: ₹{Math.max(0, income - currentSpending).toLocaleString('en-IN')}/mo</span>
                </div>
              </div>

              {/* Increased Savings (Optimization variable) */}
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2 flex-col sm:flex-row">
                  <span className="text-slate-300 flex items-center gap-1">
                    Optimized Extra Savings <Sparkles className="w-3.5 h-3.5 text-gold-500 fill-gold-500/20" />
                  </span>
                  <span className="text-emerald-400 font-bold">₹{increasedSavings.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min="1000"
                  max={currentSpending}
                  step="1000"
                  value={increasedSavings}
                  onChange={(e) => setIncreasedSavings(Number(e.target.value))}
                  className="w-full h-2 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
                <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                  <span>Reduces monthly spending to: ₹{(currentSpending - increasedSavings).toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Return Rate */}
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-slate-300">Investment Return (APV)</span>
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
              </div>

            </div>

            <div className="mt-8 bg-gold-500/5 rounded-xl p-4 border border-gold-500/10 text-xs text-slate-400 flex items-start gap-2">
              <Info className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
              <span>
                <strong>Optimized Path:</strong> Assumes you reduce spending by ₹{increasedSavings.toLocaleString('en-IN')}/mo and direct it, alongside existing monthly savings of ₹{Math.max(0, income - currentSpending).toLocaleString('en-IN')}, into investments compounding at {returnRate}%.
              </span>
            </div>
          </GlassCard>
        </div>

        {/* Right Column (Results plots) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Side by side stats details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* 10 Year Wealth */}
            <GlassCard className="p-5 flex flex-col justify-between">
              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Wealth at 10 Years</span>
                <div className="space-y-1.5 mt-2">
                  <div className="text-xs text-slate-400">Current: <span className="font-bold text-white">{results ? formatCurrency(results.wealth10Year.current) : '₹0'}</span></div>
                  <div className="text-xs text-emerald-400 font-medium">Optimized: <span className="font-bold text-emerald-400 text-sm">{results ? formatCurrency(results.wealth10Year.optimized) : '₹0'}</span></div>
                </div>
              </div>
              <div className="text-[10px] text-gold-400 font-bold mt-4 border-t border-white/5 pt-2">
                Gain: {results ? formatCurrency(results.wealth10Year.optimized - results.wealth10Year.current) : '₹0'}
              </div>
            </GlassCard>

            {/* 20 Year Wealth */}
            <GlassCard className="p-5 flex flex-col justify-between">
              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Wealth at 20 Years</span>
                <div className="space-y-1.5 mt-2">
                  <div className="text-xs text-slate-400">Current: <span className="font-bold text-white">{results ? formatCurrency(results.wealth20Year.current) : '₹0'}</span></div>
                  <div className="text-xs text-emerald-400 font-medium">Optimized: <span className="font-bold text-emerald-400 text-sm">{results ? formatCurrency(results.wealth20Year.optimized) : '₹0'}</span></div>
                </div>
              </div>
              <div className="text-[10px] text-gold-400 font-bold mt-4 border-t border-white/5 pt-2">
                Gain: {results ? formatCurrency(results.wealth20Year.optimized - results.wealth20Year.current) : '₹0'}
              </div>
            </GlassCard>

            {/* 30 Year Wealth */}
            <GlassCard className="p-5 flex flex-col justify-between border-gradient-gold" glow>
              <div>
                <span className="text-[10px] text-gold-400 uppercase tracking-wider font-bold block mb-1">Wealth at 30 Years</span>
                <div className="space-y-1.5 mt-2">
                  <div className="text-xs text-slate-300">Current: <span className="font-bold text-white">{results ? formatCurrency(results.wealth30Year.current) : '₹0'}</span></div>
                  <div className="text-xs text-gold-500 font-semibold">Optimized: <span className="font-bold text-gold-400 text-base">{results ? formatCurrency(results.wealth30Year.optimized) : '₹0'}</span></div>
                </div>
              </div>
              <div className="text-[10px] text-gold-500 font-bold mt-4 border-t border-gold-500/20 pt-2">
                Gain: {results ? formatCurrency(results.wealth30Year.optimized - results.wealth30Year.current) : '₹0'}
              </div>
            </GlassCard>

          </div>

          {/* Path projection graph */}
          <GlassCard className="p-6">
            <div className="mb-6 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">Path Comparison Projections</h3>
                <p className="text-xs text-slate-500">Compounding curves for Current Path vs Optimized Path</p>
              </div>
            </div>

            <div className="w-full h-80">
              {loading ? (
                <div className="w-full h-full flex items-center justify-center text-slate-500">Simulating path vectors...</div>
              ) : results?.yearlyBreakdown ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={results.yearlyBreakdown} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorCurrent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#475569" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#475569" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorOptimized" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#eab308" stopOpacity={0.25}/>
                        <stop offset="95%" stopColor="#eab308" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="year" stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `Yr ${v}`} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} tickFormatter={(value) => value >= 10000000 ? `${(value/10000000).toFixed(1)}Cr` : value >= 100000 ? `${(value/100000).toFixed(0)}L` : value} />
                    <Tooltip formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area type="monotone" name="Optimized Path Wealth" dataKey="optimizedPathWealth" stroke="#eab308" strokeWidth={2.5} fillOpacity={1} fill="url(#colorOptimized)" />
                    <Area type="monotone" name="Current Path Wealth" dataKey="currentPathWealth" stroke="#64748b" strokeWidth={1.5} fillOpacity={1} fill="url(#colorCurrent)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">No simulation data returned.</div>
              )}
            </div>
          </GlassCard>

        </div>

      </div>

    </div>
  );
};

export default LifeSimulator;
