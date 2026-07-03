import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, API_URL } from '../context/AuthContext';
import { 
  TrendingUp, 
  Wallet, 
  Percent, 
  ShieldAlert, 
  AlertTriangle,
  Lightbulb,
  CheckCircle,
  HelpCircle,
  Sparkles,
  ArrowRight,
  Brain,
  Plus,
  Flame,
  ShieldCheck,
  Settings,
  X,
  Clock,
  Compass,
  ChevronRight
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
  Legend,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  ZAxis
} from 'recharts';
import GlassCard from '../components/GlassCard';
import ReelCard from '../components/ReelCard';

// Recharts colors
const CHART_COLORS = [
  '#eab308', // gold
  '#3b82f6', // blue
  '#a855f7', // purple
  '#10b981', // emerald
  '#f43f5e', // rose
  '#06b6d4', // cyan
  '#ec4899', // pink
  '#14b8a6', // teal
  '#64748b'  // slate
];

const getBadgeColor = (cluster) => {
  switch (cluster) {
    case 'Wealth Builder':
      return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30';
    case 'Balanced Planner':
      return 'bg-blue-500/10 text-blue-400 border border-blue-500/30';
    case 'Impulsive Spender':
      return 'bg-rose-500/10 text-rose-400 border border-rose-500/30';
    case 'Lifestyle Maximizer':
      return 'bg-purple-500/10 text-purple-400 border border-purple-500/30';
    case 'Risk Taker':
      return 'bg-amber-500/10 text-amber-400 border border-amber-500/30';
    default:
      return 'bg-slate-500/10 text-slate-400 border border-slate-500/30';
  }
};

const getClusterColor = (cluster) => {
  switch (cluster) {
    case 'Wealth Builder': return '#10b981';
    case 'Balanced Planner': return '#3b82f6';
    case 'Impulsive Spender': return '#f43f5e';
    case 'Lifestyle Maximizer': return '#a855f7';
    case 'Risk Taker': return '#f59e0b';
    default: return '#64748b';
  }
};

const Dashboard = () => {
  const { token, user } = useAuth();
  
  // Dashboard stats & charts
  const [stats, setStats] = useState(null);
  const [charts, setCharts] = useState(null);
  const [insights, setInsights] = useState([]);
  const [reels, setReels] = useState([]);
  const [mlData, setMlData] = useState(null);
  const [projectionData, setProjectionData] = useState(null);
  const [coachInsights, setCoachInsights] = useState(null);

  // Budget status states
  const [budgetStatus, setBudgetStatus] = useState([]);
  const [budgetRecommendations, setBudgetRecommendations] = useState([]);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [budgetForm, setBudgetForm] = useState({ category: 'Food', limit: '' });
  const [budgetFormError, setBudgetFormError] = useState('');
  const [budgetFormSuccess, setBudgetFormSuccess] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const formatCurrency = (val) => {
    if (!val) return '₹0';
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)} Lakh`;
    return `₹${val.toLocaleString('en-IN')}`;
  };

  const getFutureIntelligenceMeters = () => {
    if (!projectionData || !projectionData.hasProjection) return null;

    const netWorth = projectionData.inputs?.netWorth || 0;
    const income = projectionData.inputs?.income || 1;
    const savings = projectionData.inputs?.savings || 0;
    const investments = projectionData.inputs?.investments || 0;
    const returnRate = projectionData.inputs?.returnRate || 0;
    const retAge = projectionData.inputs?.retAge || 60;
    const age = projectionData.inputs?.age || 30;
    const expenses = projectionData.inputs?.expenses || 0;

    // 1. Future Wealth Score (0-100 indicating target portfolio size progress/health)
    const savingsRate = income > 0 ? (savings / income) * 100 : 0;
    const investmentRate = income > 0 ? (investments / income) * 100 : 0;
    const futureWealthScore = Math.max(10, Math.min(100, Math.round((savingsRate * 1.2) + (investmentRate * 1.5) + (returnRate * 2))));

    // 2. FIRE Progress Meter: Current Net Worth vs FIRE Target
    const fireNumber = projectionData.fireResults?.fireNumber || 1;
    const fireProgress = Math.min(100, Math.round((netWorth / fireNumber) * 100));

    // 3. Retirement Readiness Meter: Projected Corpus vs inflation-adjusted target corpus
    const targetRetCorpus = expenses * 12 * Math.pow(1 + 0.06, Math.max(1, retAge - age)) * 25;
    const retirementReadiness = Math.min(100, Math.round((projectionData.retirementCorpus / targetRetCorpus) * 100));

    // 4. Future Risk Score: Composite average risk score
    const risks = projectionData.risks;
    const futureRiskScore = risks 
      ? Math.round((risks.inflation.score + risks.savings.score + risks.overspending.score + risks.delayedRetirement.score) / 4)
      : 30;

    return {
      futureWealthScore,
      fireProgress,
      retirementReadiness,
      futureRiskScore,
      fireNumber
    };
  };

  const meters = getFutureIntelligenceMeters();

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const headers = { 'Authorization': `Bearer ${token}` };

      // Parallel fetches for performance
      const [statsRes, chartsRes, insightsRes, reelsRes, mlRes, budgetRes, projRes, coachRes] = await Promise.all([
        fetch(`${API_URL}/api/dashboard/stats`, { headers }),
        fetch(`${API_URL}/api/dashboard/charts`, { headers }),
        fetch(`${API_URL}/api/ai/insights`, { headers }),
        fetch(`${API_URL}/api/ai/reels`, { headers }),
        fetch(`${API_URL}/api/ml/my-segment`, { headers }).catch(err => {
          console.error("ML segment fetch failed:", err);
          return { ok: false };
        }),
        fetch(`${API_URL}/api/budget/status`, { headers }).catch(err => {
          console.error("Budget status fetch failed:", err);
          return { ok: false };
        }),
        fetch(`${API_URL}/api/future/latest`, { headers }).catch(err => {
          console.error("Future projection fetch failed:", err);
          return { ok: false };
        }),
        fetch(`${API_URL}/api/coach/insights`, { headers }).catch(err => {
          console.error("Coach insights fetch failed:", err);
          return { ok: false };
        })
      ]);

      if (!statsRes.ok || !chartsRes.ok) {
        throw new Error('Failed to retrieve dashboard summaries. Please ensure expenses are logged.');
      }

      const statsData = await statsRes.json();
      const chartsData = await chartsRes.json();
      const insightsData = await insightsRes.json();
      const reelsData = await reelsRes.json();
      
      let processedMlData = null;
      if (mlRes && mlRes.ok) {
        processedMlData = await mlRes.json();
      }

      let processedBudget = null;
      if (budgetRes && budgetRes.ok) {
        processedBudget = await budgetRes.json();
      }

      let processedProj = null;
      if (projRes && projRes.ok) {
        processedProj = await projRes.json();
      }

      let processedCoach = null;
      if (coachRes && coachRes.ok) {
        processedCoach = await coachRes.json();
      }

      setStats(statsData);
      setCharts(chartsData);
      setInsights(insightsData);
      setReels(reelsData);
      setMlData(processedMlData);
      setProjectionData(processedProj);
      setCoachInsights(processedCoach);
      if (processedBudget) {
        setBudgetStatus(processedBudget.status || []);
        setBudgetRecommendations(processedBudget.recommendations || []);
      }
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [token, user]);

  const handleBudgetFormChange = (e) => {
    setBudgetForm({ ...budgetForm, [e.target.name]: e.target.value });
    if (budgetFormError) setBudgetFormError('');
    if (budgetFormSuccess) setBudgetFormSuccess('');
  };

  const handleBudgetSubmit = async (e) => {
    e.preventDefault();
    const { category, limit } = budgetForm;
    if (!limit || isNaN(limit) || parseFloat(limit) < 0) {
      setBudgetFormError('Please enter a valid monthly spending limit.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/budget`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ category, monthly_limit: parseFloat(limit) })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update spending limit.');

      setBudgetFormSuccess(`Successfully set budget for ${category} to ₹${parseFloat(limit).toLocaleString('en-IN')}`);
      setBudgetForm({ ...budgetForm, limit: '' });
      
      // Refresh budget status
      const budgetRes = await fetch(`${API_URL}/api/budget/status`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (budgetRes.ok) {
        const processedBudget = await budgetRes.json();
        setBudgetStatus(processedBudget.status || []);
        setBudgetRecommendations(processedBudget.recommendations || []);
      }
    } catch (err) {
      setBudgetFormError(err.message);
    }
  };

  const handleBudgetDelete = async (category) => {
    if (!window.confirm(`Are you sure you want to remove the budget limit for ${category}?`)) return;

    try {
      const res = await fetch(`${API_URL}/api/budget/${category}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to delete limit.');

      // Refresh budget status
      const budgetRes = await fetch(`${API_URL}/api/budget/status`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (budgetRes.ok) {
        const processedBudget = await budgetRes.json();
        setBudgetStatus(processedBudget.status || []);
        setBudgetRecommendations(processedBudget.recommendations || []);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] text-slate-400">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-gold-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p>Processing financial metrics...</p>
        </div>
      </div>
    );
  }

  // Get alert icons
  const getInsightIcon = (type) => {
    switch (type) {
      case 'warning': return <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />;
      case 'success': return <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />;
      default: return <Lightbulb className="w-5 h-5 text-gold-400 shrink-0" />;
    }
  };

  const getScoreColorClass = (score) => {
    if (score >= 80) return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5';
    if (score >= 60) return 'text-gold-400 border-gold-500/30 bg-gold-500/5';
    return 'text-rose-400 border-rose-500/30 bg-rose-500/5';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">
      
      {/* Dashboard Greeting Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white">Financial Intelligence</h1>
          <p className="text-sm text-slate-400 mt-1">
            Welcome back, <span className="text-white font-semibold">{user?.name}</span>. Here is your opportunity cost breakdown.
          </p>
        </div>
        <div className="text-xs text-slate-400 bg-white/5 border border-white/10 rounded-xl px-4 py-2 font-medium">
          Last analyzed: {new Date().toLocaleDateString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl p-4 flex items-center gap-3">
          <ShieldAlert className="w-5 h-5" />
          <span>Notice: {error}</span>
        </div>
      )}

      {/* Financial Future Snapshot Hero Card */}
      {projectionData && (
        projectionData.hasProjection ? (
          <GlassCard className="p-6 border-gradient-gold relative overflow-hidden" glow>
            {/* Background decorative glow elements */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-gold-500/10 rounded-full blur-3xl glow-orb -z-10" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl glow-orb -z-10" />

            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-gold-500 fill-gold-500/20" />
                  <span className="text-xs font-bold text-gold-400 uppercase tracking-wider">Financial Future Snapshot</span>
                </div>
                <h2 className="text-2xl font-black text-white">Your projected Financial Independence is within reach</h2>
                {projectionData.trend?.message && (
                  <p className="text-xs text-gold-300 font-semibold mt-1 flex items-center gap-1.5 animate-pulse">
                    📈 {projectionData.trend.message}
                  </p>
                )}
              </div>
              <Link
                to="/future-projection"
                className="shrink-0 bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold px-5 py-3 rounded-xl text-sm flex items-center gap-2 hover:scale-[1.02] transition-all shadow-gold-glow"
              >
                Optimize Trajectory <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-6 pt-6 border-t border-white/10">
              <div>
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Projected Corpus</span>
                <div className="text-xl font-black text-white mt-1">
                  {formatCurrency(projectionData.retirementCorpus)}
                </div>
                <span className="text-[9px] text-slate-400 block mt-0.5">At age {projectionData.inputs?.retAge || projectionData.inputs?.retirement_age}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Expected FIRE Age</span>
                <div className="text-xl font-black text-white mt-1">
                  Age {projectionData.fireResults?.expectedFireAge}
                </div>
                <span className="text-[9px] text-slate-400 block mt-0.5">Years left: {projectionData.fireResults?.yearsRemainingToFire}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Independence Date</span>
                <div className="text-xl font-black text-white mt-1">
                  {projectionData.fireResults?.expectedFireDate}
                </div>
                <span className="text-[9px] text-slate-400 block mt-0.5">Projected timeline</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Retirement Success</span>
                <div className="text-xl font-black text-white mt-1 flex items-center gap-1.5">
                  {projectionData.probabilityDetails?.score}%
                  <span className={`px-2 py-0.5 text-[9px] font-bold rounded border tracking-wide uppercase ${
                    projectionData.probabilityDetails?.label === 'Excellent' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                    projectionData.probabilityDetails?.label === 'Strong' ? 'bg-blue-500/10 text-blue-400 border-blue-500/30' :
                    projectionData.probabilityDetails?.label === 'Moderate' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                    'bg-rose-500/10 text-rose-400 border-rose-500/30'
                  }`}>
                    {projectionData.probabilityDetails?.label}
                  </span>
                </div>
                <span className="text-[9px] text-slate-400 block mt-0.5">Goal path probability</span>
              </div>
            </div>
          </GlassCard>
        ) : (
          <GlassCard className="p-6 border-gradient-gold relative overflow-hidden" glow>
            <div className="absolute top-0 right-0 w-64 h-64 bg-gold-500/10 rounded-full blur-3xl glow-orb -z-10" />
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-gold-500 fill-gold-500/20" />
                  <span className="text-xs font-bold text-gold-400 uppercase tracking-wider">Financial Future Snapshot</span>
                </div>
                <h2 className="text-2xl font-black text-white">Unlock your Predictive Financial Planning</h2>
                <p className="text-sm text-slate-400">
                  Predict compound wealth, estimate exact Financial Independence (FIRE) milestones, and test alternative budget scenarios.
                </p>
              </div>
              <Link
                to="/future-projection"
                className="shrink-0 bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold px-5 py-3 rounded-xl text-sm flex items-center gap-2 hover:scale-[1.02] transition-all shadow-gold-glow animate-pulse"
              >
                Build Future Projection <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </GlassCard>
        )
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Income Card */}
        <GlassCard className="flex items-center gap-4 p-5" glow>
          <div className="w-12 h-12 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Monthly Income</span>
            <h3 className="text-2xl font-black text-white mt-0.5">
              ₹{stats?.monthlyIncome?.toLocaleString('en-IN') || '0'}
            </h3>
          </div>
        </GlassCard>

        {/* Expenses Card */}
        <GlassCard className="flex items-center gap-4 p-5" glow>
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Current Month Expenses</span>
            <h3 className="text-2xl font-black text-white mt-0.5">
              ₹{stats?.monthlyExpenses?.toLocaleString('en-IN') || '0'}
            </h3>
          </div>
        </GlassCard>

        {/* Savings Rate Card */}
        <GlassCard className="flex items-center gap-4 p-5" glow>
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <Percent className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Savings Rate</span>
            <h3 className="text-2xl font-black text-white mt-0.5">
              {stats?.savingsRate}%
            </h3>
          </div>
        </GlassCard>

        {/* Retirement Score Card */}
        <GlassCard className="flex items-center gap-4 p-5" glow>
          <div className={`w-12 h-12 rounded-xl border flex items-center justify-center font-black text-lg ${getScoreColorClass(stats?.retirementScore)}`}>
            {stats?.retirementScore}
          </div>
          <div>
            <span className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Retirement Score</span>
            <h3 className="text-2xl font-black text-white mt-0.5">
              {stats?.retirementScore}/100
            </h3>
          </div>
        </GlassCard>

      </div>

      {/* AI Coach Summary Card & Daily Financial Brief */}
      {coachInsights && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Daily Financial Brief Widget */}
          <GlassCard className="p-6 lg:col-span-2 flex flex-col justify-between" glow>
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-5 h-5 text-gold-500" />
                <h3 className="text-base font-bold text-white">Daily Financial Brief</h3>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div className="bg-navy-900/60 p-3.5 rounded-xl border border-white/5">
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Today's Health</span>
                  <div className="text-sm font-black text-white mt-1">{coachInsights.dailyBrief?.health}</div>
                </div>
                <div className="bg-navy-900/60 p-3.5 rounded-xl border border-white/5">
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Budget Caps</span>
                  <div className={`text-sm font-black mt-1 ${coachInsights.dailyBrief?.budgetStatus === 'All Safe' ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {coachInsights.dailyBrief?.budgetStatus}
                  </div>
                </div>
                <div className="bg-navy-900/60 p-3.5 rounded-xl border border-white/5">
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Spending Risk</span>
                  <div className={`text-sm font-black mt-1 ${
                    coachInsights.dailyBrief?.spendingRisk === 'High' ? 'text-red-400' :
                    coachInsights.dailyBrief?.spendingRisk === 'Medium' ? 'text-amber-400' : 'text-emerald-400'
                  }`}>
                    {coachInsights.dailyBrief?.spendingRisk}
                  </div>
                </div>
                <div className="bg-navy-900/60 p-3.5 rounded-xl border border-white/5">
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">FIRE Progress</span>
                  <div className="text-sm font-black text-gold-400 mt-1">{coachInsights.dailyBrief?.fireProgress}</div>
                </div>
              </div>

              {/* Alert tickers */}
              <div className="space-y-2 mt-4">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Proactive Alerts</span>
                {coachInsights.alerts?.slice(0, 2).map((alert, idx) => (
                  <div key={idx} className="flex gap-2 text-xs text-slate-300 bg-white/[0.02] p-2.5 rounded-xl border border-white/5">
                    <AlertTriangle className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                    <span>{alert}</span>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="mt-4 pt-3 border-t border-white/5 text-xs text-slate-500 flex items-center justify-between">
              <span>Dynamic briefing compiled automatically from current month logs</span>
            </div>
          </GlassCard>

          {/* AI Coach Summary Card */}
          <GlassCard className="p-6 border-gradient-gold flex flex-col justify-between" glow>
            <div>
              <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-gold-500 fill-gold-500/20" />
                  <h3 className="text-sm font-bold text-white">AI Coach Insights</h3>
                </div>
                <span className="text-[10px] font-black text-gold-400 bg-gold-500/10 px-2 py-0.5 rounded border border-gold-500/25">
                  Health: {coachInsights.healthScore}/100
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <span className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Top Recommendation</span>
                  <p className="text-xs text-slate-200 mt-1 font-semibold leading-relaxed">
                    👉 {coachInsights.topRecommendation}
                  </p>
                </div>
                
                <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/5">
                  <div>
                    <span className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Biggest Risk</span>
                    <span className="text-xs text-rose-400 font-bold mt-1 block">
                      ⚠️ {coachInsights.biggestRisk}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Next Action</span>
                    <span className="text-xs text-blue-400 font-bold mt-1 block">
                      ⚡ {coachInsights.nextAction}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-white/5">
              <Link
                to="/ai-coach"
                className="w-full bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all hover:scale-[1.02] shadow-gold-glow"
              >
                Consult AI Coach <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Main Charts & Side Columns Container */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column (Charts) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Top Charts: Spending Trend & Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Spending Trend Line Chart */}
            <GlassCard className="p-5 flex flex-col justify-between h-[360px]">
              <div className="mb-4">
                <h3 className="text-base font-bold text-white">Monthly Spending Trend</h3>
                <p className="text-xs text-slate-500">Expenses logged over past 6 months</p>
              </div>
              <div className="w-full h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={charts?.monthlySpendingTrend || []} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.02)' }} />
                    <Line type="monotone" dataKey="amount" stroke="#eab308" strokeWidth={2.5} dot={{ r: 4, fill: '#eab308' }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>

            {/* Expense Breakdown Pie Chart */}
            <GlassCard className="p-5 flex flex-col justify-between h-[360px]">
              <div className="mb-4">
                <h3 className="text-base font-bold text-white">Expense Breakdown</h3>
                <p className="text-xs text-slate-500">Category allocation for this month</p>
              </div>
              <div className="w-full h-64 relative flex items-center justify-center">
                {charts?.categoryBreakdown?.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.categoryBreakdown}
                        cx="50%"
                        cy="45%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {charts.categoryBreakdown.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                      <Legend 
                        layout="horizontal" 
                        verticalAlign="bottom" 
                        align="center"
                        iconSize={10} 
                        iconType="circle"
                        wrapperStyle={{ fontSize: '10px', bottom: 0 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-xs text-slate-500 italic">No category data logged.</div>
                )}
              </div>
            </GlassCard>

          </div>

          {/* Bottom Chart: Savings Growth Projection Area Chart */}
          <GlassCard className="p-5 h-[380px] flex flex-col justify-between">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-white">Compound Savings Projection</h3>
                <p className="text-xs text-slate-500">30-Year Compounding at 10% APY vs basic Cash Savings</p>
              </div>
              <span className="text-[10px] font-bold text-gold-400 bg-gold-500/10 px-2 py-1 rounded-md">10% Expected Yield</span>
            </div>
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts?.savingsGrowthProjection || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorWealth" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#eab308" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#eab308" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorCash" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="year" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} tickFormatter={(value) => value >= 10000000 ? `${(value/10000000).toFixed(1)}Cr` : value >= 100000 ? `${(value/100000).toFixed(0)}L` : value} />
                  <Tooltip formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Area type="monotone" name="Compounded Wealth" dataKey="wealth" stroke="#eab308" strokeWidth={2} fillOpacity={1} fill="url(#colorWealth)" />
                  <Area type="monotone" name="Uninvested Cash" dataKey="cash" stroke="#3b82f6" strokeWidth={1.5} fillOpacity={1} fill="url(#colorCash)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

        </div>

        {/* Right Column (Insights & Reels) */}
        <div className="space-y-8">
          
          {/* KRED Reels Widget */}
          <div>
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-gold-500 fill-gold-500/20" /> Financial Opportunity Reels
            </h3>
            <ReelCard reels={reels} />
          </div>

          {/* Retirement Score Breakdown Card */}
          <GlassCard className="p-5 border-gradient-gold" glow>
            <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">Retirement Assessment</h3>
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Scoring Breakdown</span>
              </div>
              <span className="text-xs font-black text-gold-500 bg-gold-500/10 px-2.5 py-1 rounded-lg">
                Score: {stats?.retirementDetails?.score}/100
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              {stats?.retirementDetails?.explanation}
            </p>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">Improvement Tips</h4>
              {stats?.retirementDetails?.suggestions?.map((tip, idx) => (
                <div key={idx} className="flex gap-2 text-xs text-slate-400">
                  <span className="text-gold-500 shrink-0">▸</span>
                  <span>{tip}</span>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* AI Behavioral Insights Cards */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">AI Behavior Diagnostics</h3>
            
            {insights.map((insight) => (
              <GlassCard key={insight.id} className="p-4 relative overflow-hidden">
                <div className="flex gap-3">
                  {getInsightIcon(insight.type)}
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-white">{insight.title}</h4>
                      <span className="text-[9px] font-bold bg-white/5 border border-white/10 text-slate-400 px-1.5 py-0.5 rounded uppercase">
                        {insight.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-normal">{insight.content}</p>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>

        </div>

      </div>

      {/* Budget Intelligence Section */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-gold-500" /> Budget Intelligence
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Category spending limits, current targets usage, and real-time overspending prevention metrics.
            </p>
          </div>
          <button
            onClick={() => {
              setBudgetFormError('');
              setBudgetFormSuccess('');
              setIsBudgetModalOpen(true);
            }}
            className="bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 hover:scale-[1.02] active:scale-95 transition-all shadow-gold-glow"
          >
            <Settings className="w-4 h-4" /> Manage Budgets
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Progress Bars & Status */}
          <GlassCard className="p-6 lg:col-span-2 space-y-6">
            <h3 className="text-base font-bold text-white mb-2">Category Spending Limits</h3>
            {budgetStatus.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">
                No budget limits configured. Click "Manage Budgets" to configure spending thresholds.
              </div>
            ) : (
              <div className="space-y-5">
                {budgetStatus.map((status) => {
                  const { category, spent_amount, limit_amount, percentage_used, remaining_amount, alert_level } = status;
                  
                  // Progress bar color mapping
                  let barColor = 'bg-emerald-500';
                  let textColor = 'text-emerald-400';
                  let bgBadge = 'bg-emerald-500/10 border-emerald-500/30';
                  
                  if (alert_level === 'Exceeded') {
                    barColor = 'bg-red-500';
                    textColor = 'text-red-400';
                    bgBadge = 'bg-red-500/10 border-red-500/30';
                  } else if (alert_level === 'Danger') {
                    barColor = 'bg-orange-500';
                    textColor = 'text-orange-400';
                    bgBadge = 'bg-orange-500/10 border-orange-500/30';
                  } else if (alert_level === 'Warning') {
                    barColor = 'bg-amber-500';
                    textColor = 'text-amber-400';
                    bgBadge = 'bg-amber-500/10 border-amber-500/30';
                  }

                  return (
                    <div key={category} className="space-y-2 border-b border-white/5 pb-4 last:border-b-0 last:pb-0">
                      <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">{category}</span>
                          {limit_amount > 0 && (
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${bgBadge}`}>
                              {alert_level}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-400">
                          <span className="font-bold text-white">₹{Math.round(spent_amount).toLocaleString('en-IN')}</span>
                          {limit_amount > 0 ? (
                            <> of <span className="font-bold text-slate-300">₹{Math.round(limit_amount).toLocaleString('en-IN')}</span></>
                          ) : (
                            ' (No Limit)'
                          )}
                        </div>
                      </div>

                      {limit_amount > 0 && (
                        <div className="space-y-1">
                          {/* Progress bar container */}
                          <div className="w-full bg-navy-950/60 rounded-full h-2.5 overflow-hidden border border-white/5">
                            <div 
                              className={`h-full rounded-full transition-all duration-500 ${barColor}`} 
                              style={{ width: `${Math.min(100, percentage_used)}%` }} 
                            />
                          </div>
                          <div className="flex justify-between items-center text-[10px] text-slate-500">
                            <span>{percentage_used}% Consumed</span>
                            <span>
                              {remaining_amount >= 0 
                                ? `Remaining: ₹${Math.round(remaining_amount).toLocaleString('en-IN')}` 
                                : `Overspent: ₹${Math.round(Math.abs(remaining_amount)).toLocaleString('en-IN')}`
                              }
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          {/* Right Column: Recommendations & Risk */}
          <div className="space-y-6">
            {/* AI Advisor Card */}
            <GlassCard className="p-5 border-gradient-gold" glow>
              <div className="flex items-center gap-2 mb-4 border-b border-white/5 pb-3">
                <Sparkles className="w-4 h-4 text-gold-500 fill-gold-500/20" />
                <h3 className="text-sm font-bold text-white">AI Budget Recommendations</h3>
              </div>
              <div className="space-y-3">
                {budgetRecommendations.map((rec, idx) => (
                  <div key={idx} className="flex gap-2.5 text-xs text-slate-300 leading-relaxed bg-white/[0.02] p-2.5 rounded-xl border border-white/5">
                    <Lightbulb className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                    <span>{rec}</span>
                  </div>
                ))}
              </div>
            </GlassCard>

            {/* Risk Category Summary */}
            <GlassCard className="p-5 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-orange-400" /> Overspending Threat Level
              </h3>
              
              {(() => {
                const threatCategories = budgetStatus.filter(b => b.alert_level === 'Danger' || b.alert_level === 'Exceeded');
                if (threatCategories.length === 0) {
                  return (
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 text-xs text-emerald-400 flex items-center gap-2">
                      <CheckCircle className="w-4 h-4" />
                      <span>All category spending limits are within safe levels.</span>
                    </div>
                  );
                }
                return (
                  <div className="space-y-2">
                    {threatCategories.map(c => (
                      <div key={c.category} className="flex items-center justify-between text-xs bg-red-500/5 border border-red-500/15 p-2.5 rounded-xl">
                        <span className="font-bold text-white">{c.category}</span>
                        <span className={`font-black ${c.alert_level === 'Exceeded' ? 'text-red-400' : 'text-orange-400'}`}>
                          {c.percentage_used}% Used
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </GlassCard>
          </div>
        </div>

        {/* Charts: Budget vs Actual & Risk Spectra */}
        {budgetStatus.filter(b => b.limit_amount > 0).length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Chart 1: Budget vs Actual double bar chart */}
            <GlassCard className="p-5 h-[340px] flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Budget vs Actual Spend</h3>
                <p className="text-[10px] text-slate-500">Comparison of allocated limits and monthly outputs</p>
              </div>
              <div className="w-full h-56 mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart 
                    data={budgetStatus.filter(b => b.limit_amount > 0)} 
                    margin={{ top: 10, right: 10, left: -25, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="category" stroke="#94a3b8" fontSize={9} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                    <Tooltip formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                    <Bar name="Monthly Limit" dataKey="limit_amount" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                    <Bar name="Actual Spent" dataKey="spent_amount" fill="#eab308" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>

            {/* Chart 2: Category Risk Analysis bar chart */}
            <GlassCard className="p-5 h-[340px] flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Category Risk Spectrum</h3>
                <p className="text-[10px] text-slate-500">Percentage of budget limit consumed per category</p>
              </div>
              <div className="w-full h-56 mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart 
                    data={budgetStatus.filter(b => b.limit_amount > 0)} 
                    margin={{ top: 10, right: 10, left: -25, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="category" stroke="#94a3b8" fontSize={9} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} unit="%" />
                    <Tooltip formatter={(value) => `${value}%`} />
                    <Bar dataKey="percentage_used" radius={[3, 3, 0, 0]}>
                      {budgetStatus.filter(b => b.limit_amount > 0).map((entry, idx) => {
                        let cellColor = '#10b981'; // safe green
                        if (entry.alert_level === 'Exceeded') cellColor = '#ef4444'; // exceeded red
                        else if (entry.alert_level === 'Danger') cellColor = '#f97316'; // danger orange
                        else if (entry.alert_level === 'Warning') cellColor = '#eab308'; // warning gold
                        return <Cell key={`cell-${idx}`} fill={cellColor} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>
          </div>
        )}
      </div>

      {/* Budget Management Form Modal */}
      {isBudgetModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <GlassCard className="w-full max-w-md p-6 relative overflow-hidden" glow>
            <button
              onClick={() => setIsBudgetModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-xl font-bold text-white mb-6">Manage Budget Targets</h2>

            {budgetFormError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-300 text-xs rounded-xl p-3 mb-4 text-center">
                {budgetFormError}
              </div>
            )}
            {budgetFormSuccess && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs rounded-xl p-3 mb-4 text-center">
                {budgetFormSuccess}
              </div>
            )}

            <form onSubmit={handleBudgetSubmit} className="space-y-5">
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Select Category</label>
                <select
                  name="category"
                  value={budgetForm.category}
                  onChange={handleBudgetFormChange}
                  className="w-full glass-input bg-navy-950 cursor-pointer"
                >
                  {[
                    'Food',
                    'Transport',
                    'Shopping',
                    'Bills',
                    'Entertainment',
                    'Health',
                    'Education',
                    'Investments',
                    'Other'
                  ].map(cat => (
                    <option key={cat} value={cat} className="bg-navy-950 text-white">{cat}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col">
                <label className="text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Monthly Limit (₹)</label>
                <div className="relative">
                  <span className="absolute left-4 top-3 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    name="limit"
                    required
                    value={budgetForm.limit}
                    onChange={handleBudgetFormChange}
                    placeholder="e.g. 5000"
                    className="w-full glass-input !pl-8"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => handleBudgetDelete(budgetForm.category)}
                  className="px-4 py-2.5 rounded-xl border border-red-500/20 text-red-400 hover:bg-red-500/10 text-xs font-semibold transition-colors"
                >
                  Remove Target
                </button>
                <div className="flex-grow flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsBudgetModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-white/10 text-slate-300 hover:text-white text-xs font-semibold transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold px-5 py-2.5 rounded-xl text-xs transition-all"
                  >
                    Save Target
                  </button>
                </div>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* Future Intelligence Section */}
      {projectionData && projectionData.hasProjection && meters && (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
              <Compass className="w-6 h-6 text-gold-500" /> Future Intelligence Meter
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Multi-factor forecasting diagnostics measuring target retirement safety, risk exposures, and wealth growth speeds.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {/* Future Wealth Score Card */}
            <GlassCard className="p-5 flex flex-col justify-between" glow>
              <div className="space-y-3">
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Future Wealth Score</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-white">{meters.futureWealthScore}</span>
                  <span className="text-xs text-slate-500">/100</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal font-medium">
                  Reflects savings velocity, active investment allocation ratios, and targeted portfolio compounding power.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/5">
                <div className="w-full bg-navy-950/60 rounded-full h-1.5 overflow-hidden border border-white/5">
                  <div className="h-full rounded-full bg-gold-500 transition-all duration-500" style={{ width: `${meters.futureWealthScore}%` }} />
                </div>
              </div>
            </GlassCard>

            {/* FIRE Progress Card */}
            <GlassCard className="p-5 flex flex-col justify-between" glow>
              <div className="space-y-3">
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">FIRE Progress Meter</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-white">{meters.fireProgress}%</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal font-medium">
                  Measures your current Net Worth ({formatCurrency(projectionData.inputs?.netWorth)}) relative to your FIRE target corpus ({formatCurrency(meters.fireNumber)}).
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/5">
                <div className="w-full bg-navy-950/60 rounded-full h-1.5 overflow-hidden border border-white/5">
                  <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${meters.fireProgress}%` }} />
                </div>
              </div>
            </GlassCard>

            {/* Retirement Readiness Card */}
            <GlassCard className="p-5 flex flex-col justify-between" glow>
              <div className="space-y-3">
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Retirement Readiness</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-white">{meters.retirementReadiness}%</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal font-medium">
                  Compares your projected retirement corpus ({formatCurrency(projectionData.retirementCorpus)}) to inflation-adjusted spending targets at retirement.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/5">
                <div className="w-full bg-navy-950/60 rounded-full h-1.5 overflow-hidden border border-white/5">
                  <div className="h-full rounded-full bg-blue-500 transition-all duration-500" style={{ width: `${meters.retirementReadiness}%` }} />
                </div>
              </div>
            </GlassCard>

            {/* Future Risk Score Card */}
            <GlassCard className="p-5 flex flex-col justify-between" glow>
              <div className="space-y-3">
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Future Risk Score</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-white">{meters.futureRiskScore}</span>
                  <span className="text-xs text-slate-500">/100</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal font-medium">
                  Composite exposure index reflecting inflation erosion, savings deficits, overspending levels, and retirement delays.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/5 flex justify-between items-center">
                <span className={`px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${
                  meters.futureRiskScore >= 70 ? 'bg-red-500/10 text-red-400 border-red-500/30' :
                  meters.futureRiskScore >= 40 ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                  'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                }`}>
                  {meters.futureRiskScore >= 70 ? 'High Risk' : meters.futureRiskScore >= 40 ? 'Medium Risk' : 'Low Risk'}
                </span>
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {/* Financial Personality (ML Clustering) */}
      {mlData && mlData.user_segment && (
        <GlassCard className="p-6 border-gradient-gold" glow>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column: Segment Title, Description, Recommendations */}
            <div className="flex flex-col justify-between h-full space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400">
                    <Brain className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">AI Clustering Analysis</span>
                    <h3 className="text-lg font-bold text-white">Financial Personality</h3>
                  </div>
                </div>
                
                <div>
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase ${getBadgeColor(mlData.user_segment.cluster)}`}>
                    {mlData.user_segment.cluster}
                  </span>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Features: Income (₹{mlData.user_features.income?.toLocaleString('en-IN')}), Savings Rate ({mlData.user_features.savings_rate}%), Investment Rate ({mlData.user_features.investment_rate}%)
                  </p>
                  <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                    {mlData.user_segment.description}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Recommended Action Steps</h4>
                {mlData.user_segment.recommendations?.map((rec, idx) => (
                  <div key={idx} className="flex gap-2 text-xs text-slate-400">
                    <span className="text-gold-500 shrink-0">▸</span>
                    <span>{rec}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Middle Column: Cluster Distribution Bar Chart */}
            <div className="flex flex-col justify-between h-[320px] lg:h-full">
              <div className="mb-2">
                <h4 className="text-sm font-bold text-white">Cluster Distribution</h4>
                <p className="text-xs text-slate-500">How you compare to the KRED community</p>
              </div>
              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mlData.cluster_distribution || []} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} allowDecimals={false} />
                    <Tooltip 
                      cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                      formatter={(value) => [`${value} users`, 'Group Size']}
                    />
                    <Bar dataKey="users" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                      {(mlData.cluster_distribution || []).map((entry, index) => {
                        const isUserCluster = entry.name === mlData.user_segment.cluster;
                        return <Cell key={`cell-${index}`} fill={isUserCluster ? '#eab308' : '#3b82f6'} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Right Column: User Position Scatter Plot */}
            <div className="flex flex-col justify-between h-[320px] lg:h-full">
              <div className="mb-2">
                <h4 className="text-sm font-bold text-white">Financial Position Map</h4>
                <p className="text-xs text-slate-500">Savings Rate (X) vs Investment Rate (Y)</p>
              </div>
              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: -25 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis 
                      type="number" 
                      dataKey="x" 
                      name="Savings Rate" 
                      unit="%" 
                      stroke="#94a3b8" 
                      fontSize={9} 
                      tickLine={false} 
                      domain={[-50, 100]}
                    />
                    <YAxis 
                      type="number" 
                      dataKey="y" 
                      name="Investment Rate" 
                      unit="%" 
                      stroke="#94a3b8" 
                      fontSize={9} 
                      tickLine={false} 
                      domain={[0, 100]}
                    />
                    <ZAxis type="number" range={[45, 45]} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(value, name) => [`${value}%`, name]} />
                    <Legend iconSize={8} wrapperStyle={{ fontSize: '9px', bottom: -5 }} />
                    {Object.entries(
                      (mlData.scatter_data || []).reduce((acc, pt) => {
                        if (!acc[pt.cluster]) acc[pt.cluster] = [];
                        acc[pt.cluster].push(pt);
                        return acc;
                      }, {})
                    ).map(([clusterName, points]) => (
                      <Scatter
                        key={clusterName}
                        name={clusterName}
                        data={points}
                        fill={getClusterColor(clusterName)}
                        shape="circle"
                      />
                    ))}
                    <Scatter
                      name="You"
                      data={[{ x: mlData.user_features.savings_rate, y: mlData.user_features.investment_rate }]}
                      fill="#eab308"
                      shape={(props) => {
                        const { cx, cy } = props;
                        return (
                          <g key="user-dot">
                            <circle cx={cx} cy={cy} r={12} fill="#eab308" fillOpacity={0.4} className="animate-ping" />
                            <circle cx={cx} cy={cy} r={7} fill="#eab308" stroke="#ffffff" strokeWidth={2} />
                          </g>
                        );
                      }}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>
        </GlassCard>
      )}

    </div>
  );
};

export default Dashboard;
