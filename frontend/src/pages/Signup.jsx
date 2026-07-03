import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { User, Mail, Lock, UserPlus, Sparkles } from 'lucide-react';
import GlassCard from '../components/GlassCard';

const Signup = () => {
  const { signup, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.password) {
      setError('Please fill in all fields');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    setLoading(true);
    const result = await signup(formData.name, formData.email, formData.password);
    setLoading(false);

    if (result.success) {
      navigate('/dashboard');
    } else {
      setError(result.error || 'Registration failed. Try again.');
    }
  };

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const isProduction = import.meta.env.PROD || false;

  const handleCredentialResponse = useCallback(async (response) => {
    setError('');
    setLoading(true);
    const result = await loginWithGoogle({ credential: response.credential });
    setLoading(false);

    if (result.success) {
      navigate('/dashboard');
    } else {
      setError(result.error || 'Google Sign-in failed. Please verify connection.');
    }
  }, [loginWithGoogle, navigate]);

  useEffect(() => {
    if (googleClientId) {
      const initializeGoogle = () => {
        if (window.google && window.google.accounts && window.google.accounts.id) {
          window.google.accounts.id.initialize({
            client_id: googleClientId,
            callback: handleCredentialResponse,
            auto_select: false
          });
          window.google.accounts.id.renderButton(
            document.getElementById('google-signup-btn'),
            { theme: 'outline', size: 'large', width: '100%' }
          );
        } else {
          setTimeout(initializeGoogle, 100);
        }
      };
      initializeGoogle();
    }
  }, [googleClientId, handleCredentialResponse]);

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    const demoGoogleUser = {
      name: 'Sarah Connor',
      email: 'sarah.connor@gmail.com',
      googleId: 'google_1092837461928'
    };

    const result = await loginWithGoogle(demoGoogleUser.name, demoGoogleUser.email, demoGoogleUser.googleId);
    setLoading(false);

    if (result.success) {
      navigate('/dashboard');
    } else {
      setError(result.error || 'Google Sign-in failed. Please verify connection.');
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-76px)] flex items-center justify-center px-4 py-12">
      {/* Background blobs */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-gold-500/5 rounded-full blur-[80px] pointer-events-none" />

      <GlassCard className="w-full max-w-md p-8 relative overflow-hidden" glow>
        
        {/* Header logo & labels */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gold-500/10 border border-gold-500/20 text-gold-400 mb-4">
            <Sparkles className="w-6 h-6 fill-gold-400/20" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">Create Your KRED Account</h1>
          <p className="text-sm text-slate-400 mt-1">Start tracking and compounding your wealth today</p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-300 text-xs rounded-xl p-3 mb-6 text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Full Name field */}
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
                placeholder="Jane Doe"
                className="w-full glass-input !pl-12"
              />
            </div>
          </div>

          {/* Email field */}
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
                placeholder="you@example.com"
                className="w-full glass-input !pl-12"
              />
            </div>
          </div>

          {/* Password field */}
          <div className="flex flex-col">
            <label className="text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">Password</label>
            <div className="relative">
              <Lock className="w-5 h-5 text-slate-500 absolute left-4 top-3.5" />
              <input
                type="password"
                name="password"
                required
                value={formData.password}
                onChange={handleChange}
                placeholder="Min 6 characters"
                className="w-full glass-input !pl-12"
              />
            </div>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gold-500 hover:bg-gold-600 disabled:opacity-50 text-navy-950 font-bold py-3.5 rounded-xl transition-all duration-200 hover:scale-[1.02] flex items-center justify-center gap-2 shadow-gold-glow mt-2"
          >
            {loading ? 'Creating Account...' : (
              <>
                <UserPlus className="w-5 h-5" />
                <span>Create Account</span>
              </>
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="relative my-6 flex items-center justify-center">
          <div className="border-t border-white/10 w-full" />
          <span className="absolute bg-navy-850 px-3 text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Or join with</span>
        </div>

        {/* Google Sign-in Button Container */}
        {googleClientId ? (
          <div id="google-signup-btn" className="w-full flex justify-center mt-2 min-h-[44px] relative z-10" />
        ) : (
          !isProduction && (
            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold py-3.5 rounded-xl transition-all flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#EA4335"
                  d="M12 5.04c1.62 0 3.08.56 4.22 1.64l3.15-3.15C17.45 1.74 14.96 1 12 1 7.35 1 3.39 3.67 1.39 7.56l3.8 2.95C6.11 7.02 8.84 5.04 12 5.04z"
                />
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.81-.07-1.59-.2-2.34H12v4.43h6.44c-.28 1.47-1.11 2.71-2.36 3.55l3.66 2.84c2.14-1.97 3.38-4.88 3.38-8.48z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.19 14.59c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29L1.39 7.06C.5 8.84 0 10.86 0 13s.5 4.16 1.39 5.94l3.8-2.95z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.66-2.84c-1.1.74-2.51 1.18-4.3 1.18-3.16 0-5.89-1.98-6.84-4.96l-3.8 2.95C3.39 20.33 7.35 23 12 23z"
                />
              </svg>
              <span>Register with Google (Mock Mode)</span>
            </button>
          )
        )}

        {/* Footer sign in link */}
        <p className="text-center text-xs text-slate-500 mt-8">
          Already have an account?{' '}
          <Link to="/login" className="text-gold-400 hover:text-gold-300 font-semibold underline">
            Log In
          </Link>
        </p>

      </GlassCard>
    </div>
  );
};

export default Signup;
