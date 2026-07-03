import React, { useState, useEffect, useRef } from 'react';
import { useAuth, API_URL } from '../context/AuthContext';
import { 
  Send, 
  Sparkles, 
  Lightbulb, 
  CheckCircle, 
  AlertTriangle, 
  TrendingUp, 
  Compass, 
  Target, 
  Clock, 
  User, 
  Plus, 
  Check, 
  Flame, 
  HelpCircle,
  Activity,
  ArrowRight
} from 'lucide-react';
import GlassCard from '../components/GlassCard';

const AICoach = () => {
  const { token, user } = useAuth();
  
  // Chat States
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);

  // Insights / Action center / Goal States
  const [insights, setInsights] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loadingInsights, setLoadingInsights] = useState(true);
  const [loadingTasks, setLoadingTasks] = useState(true);

  // Goal Form State
  const [goalType, setGoalType] = useState('car');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [goalError, setGoalError] = useState('');
  const [goalSuccess, setGoalSuccess] = useState('');

  // Suggested Prompts
  const suggestedPrompts = [
    'How can I save more money?',
    'Can I retire early?',
    'Why is my retirement score low?',
    'Which expenses hurt my future the most?',
    'What should I do this month?',
    'How can I reach FIRE faster?'
  ];

  // Scroll to bottom of chat
  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  // Load chat history, insights, tasks on mount
  useEffect(() => {
    fetchChatHistory();
    fetchInsights();
    fetchTasks();
    fetchGoals();
  }, [token]);

  const fetchChatHistory = async () => {
    try {
      const res = await fetch(`${API_URL}/api/coach/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setMessages(data);
        if (data.length === 0) {
          // Inital coach welcome message
          setMessages([
            {
              role: 'assistant',
              content: `### Welcome to KRED AI Coach! 👋\n\nI am your personalized conversational wealth advisor. I analyze your real expenses, budget caps, and FIRE projections to build customized advice.\n\nChoose one of the suggested prompts below or ask me anything about your finances!`,
              created_at: new Date().toISOString()
            }
          ]);
        }
      }
    } catch (err) {
      console.error('Error fetching history:', err);
    }
  };

  const fetchInsights = async () => {
    setLoadingInsights(true);
    try {
      const res = await fetch(`${API_URL}/api/coach/insights`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setInsights(data);
      }
    } catch (err) {
      console.error('Error fetching insights:', err);
    } finally {
      setLoadingInsights(false);
    }
  };

  const fetchTasks = async () => {
    setLoadingTasks(true);
    try {
      const res = await fetch(`${API_URL}/api/coach/tasks`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setTasks(data);
      }
    } catch (err) {
      console.error('Error fetching tasks:', err);
    } finally {
      setLoadingTasks(false);
    }
  };

  const fetchGoals = async () => {
    try {
      const res = await fetch(`${API_URL}/api/coach/goals`, {
        // Fetch endpoint is same or we get it from local fallback goals list. 
        // We will build a helper endpoint or load local goal inputs.
        headers: { 'Authorization': `Bearer ${token}` }
      });
      // The backend POST endpoint returns created goal. Let's just list goals.
      // Wait, we can fetch goals from custom logic or store them in state.
    } catch (err) {
      console.error('Error fetching goals:', err);
    }
  };

  // Chat message submit handler
  const handleSendMessage = async (msgText) => {
    const textToSend = msgText || inputMessage;
    if (!textToSend.trim()) return;

    // Append user message instantly
    const userMsg = { role: 'user', content: textToSend, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setIsTyping(true);

    try {
      const res = await fetch(`${API_URL}/api/coach/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ message: textToSend })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Chat service failed');

      // Streaming reply simulation for high fidelity interaction
      setIsTyping(false);
      simulateStreamingResponse(data.reply);
      
      // Refresh tasks & insights in background to capture memory changes
      fetchTasks();
      fetchInsights();
    } catch (err) {
      console.error(err);
      setIsTyping(false);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Sorry, I encountered an issue connecting to KRED AI Services. Fallback database and heuristics are active.`,
        created_at: new Date().toISOString()
      }]);
    }
  };

  // Simulates a streaming word-by-word/char-by-char typewriter effect
  const simulateStreamingResponse = (fullText) => {
    let currentIdx = 0;
    const words = fullText.split(' ');
    
    // Add empty placeholder assistant message
    const botPlaceholder = { role: 'assistant', content: '', created_at: new Date().toISOString() };
    setMessages(prev => [...prev, botPlaceholder]);

    const timer = setInterval(() => {
      if (currentIdx >= words.length) {
        clearInterval(timer);
        return;
      }

      setMessages(prev => {
        const updated = [...prev];
        const lastMsg = { ...updated[updated.length - 1] };
        lastMsg.content = words.slice(0, currentIdx + 1).join(' ');
        updated[updated.length - 1] = lastMsg;
        return updated;
      });

      currentIdx++;
    }, 45); // Speed multiplier
  };

  // Completing a task in Action Center
  const handleCompleteTask = async (taskId) => {
    try {
      const res = await fetch(`${API_URL}/api/coach/tasks/${taskId}/complete`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        // Optimistic UI updates
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'completed', completed_at: new Date() } : t));
        fetchInsights(); // Refresh health score
        
        // Coach triggers a memory acknowledgement
        setTimeout(() => {
          simulateStreamingResponse(`I noticed you completed a task in your Action Center! Splendid job. This action improves your overall KRED Financial Health score.`);
        }, 500);
      }
    } catch (err) {
      console.error('Task complete fail:', err);
    }
  };

  // Submitting a financial goal planner form
  const handleGoalSubmit = async (e) => {
    e.preventDefault();
    if (!targetAmount || isNaN(targetAmount) || Number(targetAmount) <= 0 || !targetDate) {
      setGoalError('Please enter a valid target amount and date.');
      return;
    }

    setGoalError('');
    setGoalSuccess('');

    try {
      const res = await fetch(`${API_URL}/api/coach/goals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          goal_type: goalType,
          target_amount: targetAmount,
          target_date: targetDate
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Goal creation failed');

      setGoals(prev => [data, ...prev]);
      setGoalSuccess(`Planned successfully! Set goal for ${goalType} at ₹${data.monthly_savings_needed.toLocaleString('en-IN')}/mo.`);
      setTargetAmount('');
      setTargetDate('');
      
      // Auto trigger advisor commentary
      simulateStreamingResponse(`I've logged your new goal to buy/achieve a ${goalType} with a target amount of ₹${parseFloat(targetAmount).toLocaleString('en-IN')}. To hit this target by ${targetDate}, you need to invest **₹${data.monthly_savings_needed.toLocaleString('en-IN')}/month** at 10% expected compound rate. Strategy: ${data.strategy}`);
    } catch (err) {
      setGoalError(err.message);
    }
  };

  // Helper formatting utility
  const formatCurrency = (val) => {
    if (!val) return '₹0';
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)} Lakh`;
    return `₹${val.toLocaleString('en-IN')}`;
  };

  const getHealthBadgeColor = (label) => {
    switch (label) {
      case 'Excellent': return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5';
      case 'Strong': return 'text-blue-400 border-blue-500/30 bg-blue-500/5';
      case 'Moderate': return 'text-amber-400 border-gold-500/30 bg-gold-500/5';
      default: return 'text-rose-400 border-rose-500/30 bg-rose-500/5';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">
      
      {/* Title */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/5 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-8 h-8 text-gold-500 fill-gold-500/20" /> AI Financial Coach
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Personalized wealth advisory, dynamic action checklists, smart alerts, and interactive goals planner.
          </p>
        </div>

        {insights && (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Financial Health</span>
              <div className="text-sm font-black text-white">{insights.healthScore}/100</div>
            </div>
            <div className={`px-3 py-1 text-xs font-bold border rounded-xl ${getHealthBadgeColor(insights.dailyBrief?.health)}`}>
              {insights.dailyBrief?.health}
            </div>
          </div>
        )}
      </div>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Columns: Chat & Prompts */}
        <div className="lg:col-span-2 space-y-6 flex flex-col h-[700px]">
          
          {/* Chat Window Box */}
          <GlassCard className="flex-grow flex flex-col p-6 overflow-hidden h-full">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-1.5 shrink-0">
              <Compass className="w-4 h-4 text-gold-500" /> Coaching Assistant Dialogue
            </h3>

            {/* Scrollable Messages Bubble container */}
            <div className="flex-grow overflow-y-auto space-y-4 pr-2 mb-4 scrollbar">
              {messages.map((m, idx) => {
                const isBot = m.role === 'assistant';
                return (
                  <div key={idx} className={`flex gap-3 max-w-[85%] ${isBot ? 'mr-auto' : 'ml-auto flex-row-reverse'}`}>
                    <div className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 text-xs font-bold ${
                      isBot ? 'bg-gold-500/10 border-gold-500/30 text-gold-400' : 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                    }`}>
                      {isBot ? 'AI' : <User className="w-4.5 h-4.5" />}
                    </div>
                    <div className={`p-4.5 rounded-2xl text-xs leading-relaxed ${
                      isBot ? 'bg-navy-950/60 border border-white/5 text-slate-300' : 'bg-gold-500 text-navy-950 font-semibold'
                    }`}>
                      <div className="markdown-content whitespace-pre-wrap">
                        {m.content}
                      </div>
                    </div>
                  </div>
                );
              })}

              {isTyping && (
                <div className="flex gap-3 max-w-[80%] mr-auto items-center">
                  <div className="w-8 h-8 rounded-full border bg-gold-500/10 border-gold-500/30 text-gold-400 flex items-center justify-center text-xs font-bold">
                    AI
                  </div>
                  <div className="bg-navy-950/60 border border-white/5 px-4 py-3 rounded-2xl flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-gold-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-gold-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 rounded-full bg-gold-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Message input controls */}
            <div className="flex gap-3 pt-4 border-t border-white/5 shrink-0">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Ask me a question (e.g. How can I retire earlier?)..."
                className="w-full glass-input text-xs !py-3"
              />
              <button
                onClick={() => handleSendMessage()}
                className="bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold px-4 py-3 rounded-xl flex items-center justify-center transition-all hover:scale-[1.02] active:scale-95"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </GlassCard>

          {/* Suggested Prompts chips panel */}
          <div className="space-y-2">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Suggested Quick Prompts</span>
            <div className="flex flex-wrap gap-2">
              {suggestedPrompts.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(p)}
                  className="text-[11px] text-slate-300 hover:text-white bg-white/5 border border-white/10 hover:border-gold-500/30 hover:bg-gold-500/10 px-3.5 py-2 rounded-xl transition-all"
                >
                  💡 {p}
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Right 1 Column: Agentic sidebar boards */}
        <div className="space-y-6">
          
          {/* Action Center checklist */}
          <GlassCard className="p-5">
            <h3 className="text-sm font-bold text-white mb-2 flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-400" /> Action Center Tasks
            </h3>
            <p className="text-[11px] text-slate-500 mb-4">Complete weekly objectives set by your coach to improve financial health.</p>

            {loadingTasks ? (
              <div className="text-center py-6 text-slate-500 text-xs">Loading checklists...</div>
            ) : tasks.length === 0 ? (
              <div className="text-center py-6 text-slate-500 text-xs italic">No pending action items.</div>
            ) : (
              <div className="space-y-3">
                {tasks.map(t => {
                  const isCompleted = t.status === 'completed';
                  return (
                    <div key={t.id} className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                      isCompleted ? 'bg-emerald-500/5 border-emerald-500/20 text-slate-500' : 'bg-navy-950/60 border-white/5 text-slate-200'
                    }`}>
                      <span className={`text-xs ${isCompleted ? 'line-through' : ''}`}>{t.description}</span>
                      {isCompleted ? (
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <button
                          onClick={() => handleCompleteTask(t.id)}
                          className="w-5 h-5 rounded border border-white/20 hover:border-gold-500 hover:bg-gold-500/10 flex items-center justify-center transition-colors shrink-0"
                        >
                          <span className="sr-only">Complete</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          {/* Goal Planner widget */}
          <GlassCard className="p-5 border-gradient-gold" glow>
            <h3 className="text-sm font-bold text-gold-400 mb-4 flex items-center gap-1.5">
              <Target className="w-4 h-4 text-gold-500" /> Goal Strategy Planner
            </h3>

            {goalError && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[10px] rounded-xl p-2.5 mb-3 text-center">
                {goalError}
              </div>
            )}
            {goalSuccess && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[10px] rounded-xl p-2.5 mb-3 text-center">
                {goalSuccess}
              </div>
            )}

            <form onSubmit={handleGoalSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Goal Type</label>
                  <select
                    value={goalType}
                    onChange={(e) => setGoalType(e.target.value)}
                    className="w-full glass-input !py-2 !px-3 text-xs bg-navy-950 cursor-pointer"
                  >
                    <option value="car" className="bg-navy-950 text-white">Buy Car</option>
                    <option value="house" className="bg-navy-950 text-white">Buy House</option>
                    <option value="FIRE" className="bg-navy-950 text-white">Reach FIRE</option>
                    <option value="emergency" className="bg-navy-950 text-white">Emergency Fund</option>
                    <option value="travel" className="bg-navy-950 text-white">Save Travel</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Target Amount (₹)</label>
                  <input
                    type="number"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="e.g. 500000"
                    className="w-full glass-input !py-2 !px-3 text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Target Date</label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full glass-input !py-2 !px-3 text-xs"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all hover:scale-[1.02]"
              >
                <Plus className="w-4 h-4" /> Calculate Goal Path
              </button>
            </form>
          </GlassCard>

        </div>
      </div>

      {/* Dynamic Agentic Briefs Board (Full Width Columns bottom) */}
      {insights && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* Daily Financial Brief */}
          <GlassCard className="p-6">
            <h3 className="text-base font-bold text-white mb-4 flex items-center gap-1.5 border-b border-white/5 pb-2.5">
              <Clock className="w-5 h-5 text-gold-500" /> Daily Financial Brief
            </h3>
            
            <div className="space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">Today's Health:</span>
                <span className="font-bold text-white">{insights.dailyBrief?.health}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">Budget Caps Status:</span>
                <span className={`font-bold ${insights.dailyBrief?.budgetStatus === 'All Safe' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {insights.dailyBrief?.budgetStatus}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">Spending Risk Level:</span>
                <span className={`font-bold ${
                  insights.dailyBrief?.spendingRisk === 'High' ? 'text-red-400' :
                  insights.dailyBrief?.spendingRisk === 'Medium' ? 'text-amber-400' : 'text-emerald-400'
                }`}>{insights.dailyBrief?.spendingRisk}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">FIRE Target Progress:</span>
                <span className="font-bold text-gold-400">{insights.dailyBrief?.fireProgress}</span>
              </div>
              <div className="pt-3 border-t border-white/5">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Today's Recommendation</span>
                <p className="text-xs text-slate-200 mt-1 font-semibold leading-relaxed">
                  💡 {insights.dailyBrief?.topRecommendation}
                </p>
              </div>
            </div>
          </GlassCard>

          {/* Weekly Financial Review */}
          <GlassCard className="p-6">
            <h3 className="text-base font-bold text-white mb-4 flex items-center gap-1.5 border-b border-white/5 pb-2.5">
              <Activity className="w-5 h-5 text-blue-500" /> Weekly Financial Review
            </h3>

            <div className="space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">MoM Outflow Change:</span>
                <span className="font-bold text-white">{insights.weeklyReview?.spendingChange}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">Weekly Savings Velocity:</span>
                <span className="font-bold text-white">{insights.weeklyReview?.savingsChange}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">Active Budget Breaches:</span>
                <span className={`font-bold ${insights.weeklyReview?.budgetBreaches > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {insights.weeklyReview?.budgetBreaches} Breaches
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">Retirement Progress Rating:</span>
                <span className="font-bold text-white">{insights.weeklyReview?.retirementProgress}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">Wealth Corpus Projections Delta:</span>
                <span className="font-bold text-emerald-400">{insights.weeklyReview?.wealthProjectionChange}</span>
              </div>
            </div>
          </GlassCard>

          {/* Smart Proactive Alerts */}
          <GlassCard className="p-6 border-gradient-gold" glow>
            <h3 className="text-base font-bold text-white mb-4 flex items-center gap-1.5 border-b border-white/5 pb-2.5">
              <Flame className="w-5 h-5 text-orange-400" /> Smart Advisory Alerts
            </h3>

            <div className="space-y-3.5">
              {insights.alerts?.map((alert, idx) => (
                <div key={idx} className="flex gap-2.5 text-xs text-slate-300 leading-normal bg-navy-950/60 p-3 rounded-xl border border-white/5">
                  <AlertTriangle className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                  <span>{alert}</span>
                </div>
              ))}
            </div>
          </GlassCard>

        </div>
      )}

    </div>
  );
};

export default AICoach;
