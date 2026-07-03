import React, { useState, useEffect } from 'react';
import { useAuth, API_URL } from '../context/AuthContext';
import { 
  Calculator, 
  HelpCircle, 
  TrendingUp, 
  Wallet, 
  ShieldCheck,
  ChevronRight,
  TrendingDown,
  Sparkles,
  Info,
  Clock,
  Compass,
  AlertTriangle,
  Lightbulb
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell
} from 'recharts';
import GlassCard from '../components/GlassCard';

const FutureProjection = () => {
  const { token, user } = useAuth();

  // Input states
  const [age, setAge] = useState(30);
  const [retAge, setRetAge] = useState(60);
  const [income, setIncome] = useState(user?.income || 80000);
  const [expenses, setExpenses] = useState(35000);
  const [savings, setSavings] = useState(25000);
  const [investments, setInvestments] = useState(20000);
  const [salaryGrowth, setSalaryGrowth] = useState(8);
  const [returnRate, setReturnRate] = useState(12);
  const [netWorth, setNetWorth] = useState(500000);

  // Sync income from user
  useEffect(() => {
    if (user?.income) {
      setIncome(user.income);
      // Sensible defaults based on income
      setExpenses(Math.round(user.income * 0.45));
      setSavings(Math.round(user.income * 0.3));
      setInvestments(Math.round(user.income * 0.25));
    }
  }, [user]);

  // Results state
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const calculateFutureProjections = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/future/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          current_age: age,
          retirement_age: retAge,
          monthly_income: income,
          monthly_expenses: expenses,
          monthly_savings: savings,
          monthly_investments: investments,
          salary_growth: salaryGrowth,
          investment_return: returnRate,
          current_net_worth: netWorth
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Projections failed to run');

      setResults(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Debounced input sync triggers calculations re-execution
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      calculateFutureProjections();
    }, 250);

    return () => clearTimeout(delayDebounceFn);
  }, [age, retAge, income, expenses, savings, investments, salaryGrowth, returnRate, netWorth]);

  const formatCurrency = (val) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)} Lakh`;
    return `₹${val.toLocaleString('en-IN')}`;
  };

  const getProbabilityColor = (label) => {
    switch (label) {
      case 'Excellent': return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30';
      case 'Strong': return 'bg-blue-500/10 text-blue-400 border border-blue-500/30';
      case 'Moderate': return 'bg-amber-500/10 text-amber-400 border border-amber-500/30';
      default: return 'bg-rose-500/10 text-rose-400 border border-rose-500/30';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">
      
      {/* Title */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white flex items-center gap-2">
            Future Life Projection
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Predict wealth growth trends, locate your target FIRE milestones, and simulate budget scenario reallocations.
          </p>
        </div>
        
        {results?.trend?.message && (
          <div className="text-xs text-gold-400 bg-gold-500/10 border border-gold-500/25 px-4.5 py-2.5 rounded-xl font-semibold max-w-xs shadow-gold-glow animate-scale-in">
            📈 {results.trend.message}
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-300 rounded-xl p-4">
          {error}
        </div>
      )}

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Input Sliders Controller Panel */}
        <div className="space-y-6">
          <GlassCard className="p-6 border-gradient-gold" glow>
            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-gold-500" /> Projection Sliders
            </h3>

            <div className="space-y-6">
              
              {/* Age inputs side by side */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Current Age</label>
                  <input
                    type="number"
                    value={age}
                    min="18"
                    max="80"
                    onChange={(e) => setAge(Number(e.target.value))}
                    className="w-full glass-input text-sm !py-2"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Retirement Age</label>
                  <input
                    type="number"
                    value={retAge}
                    min={age + 1}
                    max="90"
                    onChange={(e) => setRetAge(Number(e.target.value))}
                    className="w-full glass-input text-sm !py-2"
                  />
                </div>
              </div>

              {/* Monthly Income slider */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-400">Monthly Net Income</span>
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
                    if (expenses > inc) setExpenses(Math.round(inc * 0.5));
                  }}
                  className="w-full h-1.5 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
              </div>

              {/* Monthly Expenses slider */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-400">Monthly Expenses</span>
                  <span className="text-rose-400 font-bold">₹{expenses.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min="10000"
                  max={income}
                  step="2000"
                  value={expenses}
                  onChange={(e) => setExpenses(Number(e.target.value))}
                  className="w-full h-1.5 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
              </div>

              {/* Monthly Savings slider */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-400">Monthly Cash Savings</span>
                  <span className="text-blue-400 font-bold">₹{savings.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={income}
                  step="2000"
                  value={savings}
                  onChange={(e) => setSavings(Number(e.target.value))}
                  className="w-full h-1.5 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
              </div>

              {/* Monthly Investments slider */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-400">Monthly Active Investments</span>
                  <span className="text-emerald-400 font-bold">₹{investments.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={income}
                  step="2000"
                  value={investments}
                  onChange={(e) => setInvestments(Number(e.target.value))}
                  className="w-full h-1.5 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
              </div>

              {/* Salary Growth Slider */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-400">Annual Salary Growth</span>
                  <span className="text-gold-400 font-bold">{salaryGrowth}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="30"
                  step="1"
                  value={salaryGrowth}
                  onChange={(e) => setSalaryGrowth(Number(e.target.value))}
                  className="w-full h-1.5 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
              </div>

              {/* Investment Returns Slider */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-400">Annual Portfolio Yield</span>
                  <span className="text-gold-400 font-bold">{returnRate}%</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="20"
                  step="0.5"
                  value={returnRate}
                  onChange={(e) => setReturnRate(Number(e.target.value))}
                  className="w-full h-1.5 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-gold-500"
                />
              </div>

              {/* Current Net Worth */}
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Current Total Net Worth (₹)</label>
                <input
                  type="number"
                  value={netWorth}
                  onChange={(e) => setNetWorth(Number(e.target.value))}
                  className="w-full glass-input text-sm !py-2"
                />
              </div>

            </div>
          </GlassCard>
        </div>

        {/* Right Dashboard Results & Graphs */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Key summaries dashboard widgets */}
          {results && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Projected Corpus Card */}
              <GlassCard className="p-5 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Retirement Corpus (Net Worth)</span>
                  <h3 className="text-2xl font-black text-white mt-1">
                    {formatCurrency(results.retirementCorpus)}
                  </h3>
                </div>
                <p className="text-[10px] text-slate-400 mt-4 font-semibold uppercase tracking-wider flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Corpus at Age {retAge}
                </p>
              </GlassCard>

              {/* expected FIRE Age Card */}
              <GlassCard className="p-5 flex flex-col justify-between border-gradient-gold" glow>
                <div>
                  <span className="text-[10px] text-gold-400 uppercase tracking-wider font-bold block mb-1">Financial Freedom (FIRE)</span>
                  <h3 className="text-2xl font-black text-gold-400 mt-1">
                    Age {results.fireResults.expectedFireAge}
                  </h3>
                </div>
                <p className="text-[10px] text-slate-200 mt-4 font-semibold uppercase tracking-wider flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-gold-500 animate-pulse" /> Target Date: {results.fireResults.expectedFireDate}
                </p>
              </GlassCard>

              {/* Retirement Probability score Card */}
              <GlassCard className="p-5 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Success Probability</span>
                  <h3 className="text-2xl font-black text-white mt-1">
                    {results.probabilityDetails.score}%
                  </h3>
                </div>
                <div className="mt-4">
                  <span className={`px-2.5 py-1 rounded text-[10px] font-bold border uppercase tracking-wider ${getProbabilityColor(results.probabilityDetails.label)}`}>
                    {results.probabilityDetails.label} Goal Path
                  </span>
                </div>
              </GlassCard>
            </div>
          )}

          {/* Projection Area Graph */}
          <GlassCard className="p-6">
            <div className="mb-6 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-white">Compound Wealth Accumulation Curve</h3>
                <p className="text-xs text-slate-500">Yearly progression comparing total net worth assets up to retirement age</p>
              </div>
            </div>
            
            <div className="w-full h-72">
              {loading ? (
                <div className="w-full h-full flex items-center justify-center text-slate-500">Processing simulation trajectories...</div>
              ) : results?.projection ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={results.projection} margin={{ top: 10, right: 10, left: -5, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorNetWorth" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#eab308" stopOpacity={0.25}/>
                        <stop offset="95%" stopColor="#eab308" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorPortfolio" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="age" stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `Age ${v}`} />
                    <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} tickFormatter={(value) => value >= 10000000 ? `${(value/10000000).toFixed(1)}Cr` : value >= 100000 ? `${(value/100000).toFixed(0)}L` : value} />
                    <Tooltip formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area type="monotone" name="Total Net Worth" dataKey="netWorth" stroke="#eab308" strokeWidth={2.5} fillOpacity={1} fill="url(#colorNetWorth)" />
                    <Area type="monotone" name="Portfolio Value" dataKey="portfolio" stroke="#10b981" strokeWidth={1.5} fillOpacity={1} fill="url(#colorPortfolio)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">No trajectory metrics calculated.</div>
              )}
            </div>
          </GlassCard>
        </div>
      </div>

      {/* FIRE Dates Timeline comparative block */}
      {results && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* FIRE Dates Target Ranges */}
          <GlassCard className="p-6 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-gold-500" /> FIRE Target Milestones
              </h3>
              
              <div className="space-y-4">
                <div className="border-b border-white/5 pb-3">
                  <span className="text-[10px] text-emerald-400 uppercase font-semibold">Aggressive FIRE Date</span>
                  <div className="text-lg font-black text-white mt-0.5">{results.fireResults.aggressiveFireDate}</div>
                  <p className="text-[10px] text-slate-500 leading-normal">Age {results.fireResults.aggressiveFireAge} (20% cuts, returns +3%)</p>
                </div>
                <div className="border-b border-white/5 pb-3">
                  <span className="text-[10px] text-gold-400 uppercase font-semibold">Expected FIRE Date</span>
                  <div className="text-lg font-black text-white mt-0.5">{results.fireResults.expectedFireDate}</div>
                  <p className="text-[10px] text-slate-500 leading-normal">Age {results.fireResults.expectedFireAge} (Target budgets settings)</p>
                </div>
                <div className="pb-1">
                  <span className="text-[10px] text-rose-400 uppercase font-semibold">Conservative FIRE Date</span>
                  <div className="text-lg font-black text-white mt-0.5">{results.fireResults.conservativeFireDate}</div>
                  <p className="text-[10px] text-slate-500 leading-normal">Age {results.fireResults.conservativeFireAge} (Inflation drags, returns -2%)</p>
                </div>
              </div>
            </div>
            
            <div className="bg-white/5 rounded-xl p-3.5 border border-white/5 text-xs text-slate-400 mt-4">
              ✨ Financial Independence (FIRE) is reached when your net worth covers 25x annual expenses (₹{results.fireResults.fireNumber?.toLocaleString('en-IN')}).
            </div>
          </GlassCard>

          {/* Career Trajectory Paths Chart */}
          <GlassCard className="p-6">
            <h3 className="text-base font-bold text-white mb-2">10-Year Income Projections</h3>
            <p className="text-xs text-slate-500 mb-4">Salary trajectory comparisons based on growth variants</p>
            <div className="w-full h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={results.trajectoryPaths} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={9} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} tickFormatter={(v) => `₹${v/100000}L`} />
                  <Tooltip formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                  <Legend wrapperStyle={{ fontSize: '9px' }} />
                  <Line type="monotone" name="Aggressive (+40%)" dataKey="aggressive" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" name="Expected" dataKey="expected" stroke="#eab308" strokeWidth={2} dot={false} />
                  <Line type="monotone" name="Conservative (-40%)" dataKey="conservative" stroke="#ef4444" strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          {/* Life Impact Engine insights */}
          <GlassCard className="p-6 border-gradient-gold flex flex-col justify-between" glow>
            <div>
              <h3 className="text-sm font-bold text-gold-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-gold-500 fill-gold-500/20" /> Life Impact Insights
              </h3>
              <div className="space-y-4">
                {results.insights.map((insight, idx) => (
                  <div key={idx} className="flex gap-2.5 text-xs text-slate-300 leading-relaxed bg-navy-950/60 p-3 rounded-xl border border-white/5">
                    <Lightbulb className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                    <span>{insight}</span>
                  </div>
                ))}
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Wealth Milestones Timeline visual stepper */}
      {results && (
        <GlassCard className="p-6">
          <h3 className="text-base font-bold text-white mb-2">Wealth Milestone Pipeline</h3>
          <p className="text-xs text-slate-500 mb-6">Target dates when your net worth is projected to cross key figures</p>
          
          <div className="relative flex flex-col md:flex-row justify-between items-center gap-8 md:gap-4 md:px-10">
            {/* Timeline connection line */}
            <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-white/10 -translate-y-1/2 hidden md:block" />
            
            {[
              { label: 'First ₹10 Lakhs', value: results.milestoneDates.cross10L, icon: '🌱' },
              { label: 'First ₹25 Lakhs', value: results.milestoneDates.cross25L, icon: '🌿' },
              { label: 'First ₹50 Lakhs', value: results.milestoneDates.cross50L, icon: '🌳' },
              { label: 'First ₹1 Crore', value: results.milestoneDates.cross1Cr, icon: '💎' },
              { label: 'First ₹5 Crores', value: results.milestoneDates.cross5Cr, icon: '🏆' }
            ].map((milestone, idx) => {
              const isPastOrCurrent = milestone.value !== 'Projected > 40 Yrs';
              return (
                <div key={idx} className="relative z-10 text-center flex flex-col items-center max-w-[140px] w-full bg-navy-900/60 p-4.5 rounded-2xl border border-white/5 hover:border-gold-500/20 transition-all hover:scale-[1.02]">
                  <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-lg mb-2 shadow-glass">
                    {milestone.icon}
                  </div>
                  <span className="text-xs font-bold text-white block">{milestone.label}</span>
                  <span className={`text-[10px] font-black uppercase mt-1 px-1.5 py-0.5 rounded tracking-wide ${
                    isPastOrCurrent ? 'text-gold-400 bg-gold-500/10' : 'text-slate-500 bg-white/5'
                  }`}>
                    {milestone.value}
                  </span>
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}

      {/* Side-by-side scenarios comparison block */}
      {results?.scenarios && (
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-bold text-white">Alternative Budget Scenarios</h3>
            <p className="text-sm text-slate-400 mt-1">Check how adjusting minor daily activities impacts your final corpus and FIRE timeline.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {results.scenarios.map((sc, idx) => {
              const isCurrent = sc.name === 'Current Path';
              return (
                <GlassCard key={idx} className={`p-5 flex flex-col justify-between h-[230px] ${
                  isCurrent ? 'border-gradient-gold' : 'border border-white/5 bg-white/[0.02]'
                }`} glow={isCurrent}>
                  <div className="space-y-2">
                    <span className={`text-[9px] font-bold uppercase tracking-wider block ${
                      isCurrent ? 'text-gold-400' : 'text-slate-400'
                    }`}>
                      {sc.name}
                    </span>
                    <h4 className="text-lg font-black text-white leading-tight">
                      {formatCurrency(sc.retirementCorpus)}
                    </h4>
                    <p className="text-[10px] text-slate-400 leading-relaxed font-semibold">
                      {sc.recommendation}
                    </p>
                  </div>
                  
                  <div className="border-t border-white/5 pt-3 mt-4 text-[10px] text-slate-500 space-y-1">
                    <div>FIRE Age: <span className="font-bold text-white">{sc.fireAge}</span></div>
                    {sc.yearsSaved > 0 && (
                      <div className="text-emerald-400 font-bold">Achieved {sc.yearsSaved} Years Earlier</div>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}

      {/* Future Risks Analysis Details */}
      {results?.risks && (
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-bold text-white">Future Risk Diagnostics</h3>
            <p className="text-sm text-slate-400 mt-1">Identification of key risk channels threatening your wealth creation targets.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { name: 'Inflation Risk', key: 'inflation' },
              { name: 'Low Savings Risk', key: 'savings' },
              { name: 'Overspending Risk', key: 'overspending' },
              { name: 'Delayed Retirement Risk', key: 'delayedRetirement' }
            ].map(r => {
              const risk = results.risks[r.key];
              let riskColor = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
              if (risk.label === 'High') riskColor = 'text-red-400 bg-red-500/10 border-red-500/30';
              else if (risk.label === 'Medium') riskColor = 'text-amber-400 bg-amber-500/10 border-amber-500/30';

              return (
                <GlassCard key={r.key} className="p-5 flex flex-col justify-between min-h-[220px]">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-white">{r.name}</span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${riskColor}`}>
                        {risk.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
                      {risk.recommendation}
                    </p>
                  </div>
                  
                  <div className="mt-4 border-t border-white/5 pt-3 flex justify-between items-center text-[10px] text-slate-500">
                    <span>Risk Index:</span>
                    <span className="font-bold text-white">{risk.score}/100</span>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
};

export default FutureProjection;
