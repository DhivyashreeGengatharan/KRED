import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, Mail, Lock, DollarSign, Sparkles, CheckCircle2, ShieldAlert } from 'lucide-react';
import GlassCard from '../components/GlassCard';

const Profile = () => {
  const { user, updateProfile } = useAuth();
  
  // Local form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    income: '',
    password: '',
    confirmPassword: ''
  });

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Load user data on mount
  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        income: user.income !== undefined ? user.income.toString() : '0',
        password: '',
        confirmPassword: ''
      });
    }
  }, [user]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (message) setMessage('');
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, email, income, password, confirmPassword } = formData;

    if (!name || !email) {
      setError('Name and Email are required fields.');
      return;
    }

    if (password && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password && password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    const incomeVal = parseFloat(income);
    if (isNaN(incomeVal) || incomeVal < 0) {
      setError('Monthly income must be a valid positive number.');
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    const profileData = {
      name,
      email,
      income: incomeVal
    };

    if (password && password.trim() !== '') {
      profileData.password = password;
    }

    const result = await updateProfile(profileData);
    setLoading(false);

    if (result.success) {
      setMessage('Profile settings successfully updated!');
      setFormData(prev => ({
        ...prev,
        password: '',
        confirmPassword: ''
      }));
    } else {
      setError(result.error || 'Failed to update profile settings.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      
      {/* Page Title */}
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-white">Profile Settings</h1>
        <p className="text-sm text-slate-400 mt-1">Configure your personal information and adjust income baselines.</p>
      </div>

      <GlassCard className="p-8 relative overflow-hidden" glow>
        <div className="absolute top-0 right-0 w-32 h-32 bg-gold-500/5 rounded-full blur-3xl pointer-events-none" />
        
        {/* Section title */}
        <div className="flex items-center gap-2 mb-6 border-b border-white/5 pb-4">
          <Sparkles className="w-5 h-5 text-gold-500" />
          <h2 className="text-lg font-bold text-white">Account Details</h2>
        </div>

        {message && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs rounded-xl p-4 mb-6 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-300 text-xs rounded-xl p-4 mb-6 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* User Name */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">Full Name</label>
              <div className="relative">
                <User className="w-5 h-5 text-slate-500 absolute left-4 top-3.5" />
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full glass-input !pl-12"
                />
              </div>
            </div>

            {/* Email Address */}
            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">Email Address</label>
              <div className="relative">
                <Mail className="w-5 h-5 text-slate-500 absolute left-4 top-3.5" />
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full glass-input !pl-12"
                />
              </div>
            </div>
          </div>

          {/* Monthly income input (CRITICAL) */}
          <div className="flex flex-col">
            <label className="text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider flex items-center gap-1.5">
              Monthly Net Income (₹) <span className="text-[10px] text-gold-400 bg-gold-500/10 px-1.5 py-0.5 rounded font-bold uppercase">KPI Base</span>
            </label>
            <div className="relative">
              <DollarSign className="w-5 h-5 text-slate-500 absolute left-4 top-3.5" />
              <input
                type="number"
                name="income"
                required
                value={formData.income}
                onChange={handleChange}
                placeholder="Monthly income amount..."
                className="w-full glass-input !pl-12"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              💡 This value serves as the baseline for savings rates, discretionary budgets, emergency fund coverage, and retirement security readiness indices.
            </p>
          </div>

          <div className="border-t border-white/5 my-6 pt-6" />

          {/* Change password (optional) */}
          <h3 className="text-sm font-bold text-white mb-2 uppercase tracking-wider">Change Password</h3>
          <p className="text-xs text-slate-500 mb-4">Leave fields blank if you do not want to alter your password.</p>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">New Password</label>
              <div className="relative">
                <Lock className="w-5 h-5 text-slate-500 absolute left-4 top-3.5" />
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full glass-input !pl-12"
                />
              </div>
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">Confirm New Password</label>
              <div className="relative">
                <Lock className="w-5 h-5 text-slate-500 absolute left-4 top-3.5" />
                <input
                  type="password"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full glass-input !pl-12"
                />
              </div>
            </div>
          </div>

          {/* Submit Action */}
          <div className="flex justify-end pt-4 border-t border-white/5">
            <button
              type="submit"
              disabled={loading}
              className="bg-gold-500 hover:bg-gold-600 disabled:opacity-50 text-navy-950 font-bold px-6 py-3 rounded-xl transition-all duration-200 hover:scale-[1.02] shadow-gold-glow"
            >
              {loading ? 'Saving settings...' : 'Update Settings'}
            </button>
          </div>

        </form>
      </GlassCard>

    </div>
  );
};

export default Profile;
