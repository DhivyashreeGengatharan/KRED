import React, { useState, useEffect } from 'react';
import { useAuth, API_URL } from '../context/AuthContext';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Filter, 
  Calendar, 
  Tag, 
  FileText,
  AlertCircle,
  X
} from 'lucide-react';
import GlassCard from '../components/GlassCard';

const CATEGORIES = [
  'Food',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Education',
  'Investments',
  'Other'
];

const CATEGORY_COLORS = {
  Food: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  Transport: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  Shopping: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  Bills: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  Entertainment: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  Health: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  Education: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  Investments: 'bg-gold-500/10 text-gold-400 border-gold-500/20',
  Other: 'bg-slate-500/10 text-slate-400 border-slate-500/20'
};

const Expenses = () => {
  const { token } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filtering and search state
  const [selectedFilterCategory, setSelectedFilterCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal / form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentExpenseId, setCurrentExpenseId] = useState(null);
  
  const [formData, setFormData] = useState({
    amount: '',
    category: 'Food',
    description: '',
    date: new Date().toISOString().split('T')[0]
  });

  const [formError, setFormError] = useState('');
  const [activeBudgetAlert, setActiveBudgetAlert] = useState(null);

  // Fetch expenses
  const fetchExpenses = async () => {
    setLoading(true);
    try {
      let url = `${API_URL}/api/expenses`;
      if (selectedFilterCategory) {
        url += `?category=${selectedFilterCategory}`;
      }

      const res = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!res.ok) throw new Error('Failed to retrieve expenses');
      
      const data = await res.json();
      setExpenses(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [selectedFilterCategory]);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (formError) setFormError('');
  };

  const openAddModal = () => {
    setFormData({
      amount: '',
      category: 'Food',
      description: '',
      date: new Date().toISOString().split('T')[0]
    });
    setIsEditing(false);
    setCurrentExpenseId(null);
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (expense) => {
    setFormData({
      amount: expense.amount,
      category: expense.category,
      description: expense.description,
      // Format date correctly to YYYY-MM-DD
      date: new Date(expense.date).toISOString().split('T')[0]
    });
    setIsEditing(true);
    setCurrentExpenseId(expense.id);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { amount, category, description, date } = formData;

    if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
      setFormError('Please enter a valid positive expense amount.');
      return;
    }
    if (!date) {
      setFormError('Please select a date.');
      return;
    }

    try {
      const url = isEditing 
        ? `${API_URL}/api/expenses/${currentExpenseId}`
        : `${API_URL}/api/expenses`;
      
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          amount: parseFloat(amount),
          category,
          description,
          date
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Operation failed');

      setIsModalOpen(false);
      
      // Trigger budget alert warnings if configured limit threshold is breached
      if (data.budgetAlert && ['Warning', 'Danger', 'Exceeded'].includes(data.budgetAlert.alert_level)) {
        setActiveBudgetAlert(data.budgetAlert);
        setTimeout(() => {
          setActiveBudgetAlert(null);
        }, 8000);
      }

      fetchExpenses(); // Refresh items
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this expense record?')) return;

    try {
      const res = await fetch(`${API_URL}/api/expenses/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Deletion failed');

      fetchExpenses(); // Refresh list
    } catch (err) {
      alert(err.message);
    }
  };

  // Filtered expenses based on search query
  const filteredExpenses = expenses.filter(e => {
    const descMatches = e.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const catMatches = e.category?.toLowerCase().includes(searchQuery.toLowerCase());
    return descMatches || catMatches;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8">
      
      {/* Header and Add Button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-white">Expense Tracker</h1>
          <p className="text-sm text-slate-400 mt-1">Add, edit, or delete transactions to keep your AI analytics up to date.</p>
        </div>
        <button
          onClick={openAddModal}
          className="bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold px-5 py-3 rounded-xl flex items-center gap-2 hover:scale-[1.02] active:scale-95 transition-all shadow-gold-glow"
        >
          <Plus className="w-5 h-5" /> Add Expense
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-300 rounded-xl p-4 mb-6 flex items-center gap-3">
          <AlertCircle className="w-5 h-5" />
          <span>Error loading expenses: {error}</span>
        </div>
      )}

      {/* Filtering and Search Controls */}
      <GlassCard className="mb-6 p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
        
        {/* Category Filters */}
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          <button
            onClick={() => setSelectedFilterCategory('')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              selectedFilterCategory === ''
                ? 'bg-gold-500 text-navy-950 border-gold-500'
                : 'bg-white/5 text-slate-300 border-white/5 hover:bg-white/10'
            }`}
          >
            All Categories
          </button>
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedFilterCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                selectedFilterCategory === cat
                  ? 'bg-gold-500 text-navy-950 border-gold-500'
                  : 'bg-white/5 text-slate-300 border-white/5 hover:bg-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Text Search Input */}
        <div className="relative w-full md:w-64">
          <input
            type="text"
            placeholder="Search description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full glass-input !pl-10 pr-4 !py-2 text-sm"
          />
          <Filter className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

      </GlassCard>

      {/* Expenses Table / List */}
      {loading ? (
        <div className="text-center py-20 text-slate-400">Loading your transactions history...</div>
      ) : filteredExpenses.length === 0 ? (
        <GlassCard className="text-center py-16 text-slate-400">
          No transactions found. Try adding an expense or resetting filters.
        </GlassCard>
      ) : (
        <GlassCard className="overflow-x-auto p-0 border border-white/10">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] text-xs font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-4 px-6">Date</th>
                <th className="py-4 px-6">Category</th>
                <th className="py-4 px-6">Description</th>
                <th className="py-4 px-6 text-right">Amount</th>
                <th className="py-4 px-6 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {filteredExpenses.map((expense) => (
                <tr key={expense.id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-4 px-6 whitespace-nowrap text-slate-300">
                    {new Date(expense.date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${CATEGORY_COLORS[expense.category] || CATEGORY_COLORS.Other}`}>
                      {expense.category}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-slate-200">
                    {expense.description || <span className="text-slate-500 italic">No description</span>}
                  </td>
                  <td className="py-4 px-6 text-right font-bold text-white text-base">
                    ₹{expense.amount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-4 px-6 text-center">
                    <div className="flex justify-center items-center gap-2">
                      <button
                        onClick={() => openEditModal(expense)}
                        className="p-2 rounded-lg bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                        title="Edit Record"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(expense.id)}
                        className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors"
                        title="Delete Record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}

      {/* Edit / Add Modal Form Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <GlassCard className="w-full max-w-md p-6 relative overflow-hidden" glow>
            
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-xl font-bold text-white mb-6">
              {isEditing ? 'Modify Expense Record' : 'Log New Expense'}
            </h2>

            {formError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-300 text-xs rounded-xl p-3 mb-4 text-center">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Amount Field */}
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Expense Amount (₹)</label>
                <div className="relative">
                  <span className="absolute left-4 top-3 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    name="amount"
                    step="0.01"
                    required
                    value={formData.amount}
                    onChange={handleInputChange}
                    placeholder="250.00"
                    className="w-full glass-input !pl-8"
                  />
                </div>
              </div>

              {/* Category Dropdown */}
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Category</label>
                <div className="relative">
                  <Tag className="w-5 h-5 text-slate-500 absolute left-4 top-3.5 pointer-events-none" />
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full glass-input !pl-12 appearance-none bg-navy-950 cursor-pointer"
                  >
                    {CATEGORIES.map(cat => (
                      <option key={cat} value={cat} className="bg-navy-950 text-white">
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Date Input */}
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Transaction Date</label>
                <div className="relative">
                  <Calendar className="w-5 h-5 text-slate-500 absolute left-4 top-3.5 pointer-events-none" />
                  <input
                    type="date"
                    name="date"
                    required
                    value={formData.date}
                    onChange={handleInputChange}
                    className="w-full glass-input !pl-12 cursor-pointer"
                  />
                </div>
              </div>

              {/* Description Input */}
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Description (Optional)</label>
                <div className="relative">
                  <FileText className="w-5 h-5 text-slate-500 absolute left-4 top-3.5 pointer-events-none" />
                  <input
                    type="text"
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Lunch with team, Uber ride..."
                    className="w-full glass-input !pl-12"
                  />
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold px-5 py-2.5 rounded-xl text-sm transition-all"
                >
                  {isEditing ? 'Save Changes' : 'Add Expense'}
                </button>
              </div>

            </form>
          </GlassCard>
        </div>
      )}

      {/* Real-time Overspending Alert Toast */}
      {activeBudgetAlert && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full animate-slide-in">
          <div className={`p-5 rounded-2xl border shadow-gold-glow backdrop-blur-md flex gap-3 relative overflow-hidden ${
            activeBudgetAlert.alert_level === 'Exceeded'
              ? 'bg-red-950/90 border-red-500/30 text-red-200'
              : activeBudgetAlert.alert_level === 'Danger'
              ? 'bg-orange-950/90 border-orange-500/30 text-orange-200'
              : 'bg-amber-950/90 border-amber-500/30 text-amber-200'
          }`}>
            <AlertCircle className={`w-6 h-6 shrink-0 mt-0.5 ${
              activeBudgetAlert.alert_level === 'Exceeded'
                ? 'text-red-400'
                : activeBudgetAlert.alert_level === 'Danger'
                ? 'text-orange-400'
                : 'text-amber-400'
            }`} />
            <div>
              <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                Budget Alert: {activeBudgetAlert.alert_level}
              </h4>
              <p className="text-xs mt-1 font-semibold leading-relaxed">
                {activeBudgetAlert.message}
              </p>
              <div className="flex gap-4 mt-2.5 text-[10px] text-slate-300 font-medium">
                <div>Limit: ₹{Math.round(activeBudgetAlert.limit_amount)}</div>
                <div>Spent: ₹{Math.round(activeBudgetAlert.spent_amount)}</div>
                <div>
                  {activeBudgetAlert.remaining_amount >= 0
                    ? `Remaining: ₹${Math.round(activeBudgetAlert.remaining_amount)}`
                    : `Overspent: ₹${Math.round(Math.abs(activeBudgetAlert.remaining_amount))}`
                  }
                </div>
              </div>
            </div>
            <button
              onClick={() => setActiveBudgetAlert(null)}
              className="absolute top-3 right-3 text-slate-400 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default Expenses;
