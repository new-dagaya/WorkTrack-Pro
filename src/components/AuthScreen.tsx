import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Play, Sun, Moon, User as UserIcon } from 'lucide-react';
import {
  loginWithUsername,
  registerWithUsername,
  validateUsername,
} from '../lib/firebase';
import { ThemeMode } from '../types';
import { WorkTrackLogo } from './WorkTrackLogo';

interface AuthScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onStartDemo: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  theme,
  onToggleTheme,
  onStartDemo,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const usernameError = validateUsername(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await loginWithUsername(username, password);
      } else {
        await registerWithUsername(username, password);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError('Invalid username or password.');
      } else if (code === 'auth/email-already-in-use') {
        setError('That username is already registered. Try signing in.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many attempts. Please wait a moment and try again.');
      } else {
        setError('Unable to authenticate. Check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[#f4f9f6] dark:bg-[#050807] text-slate-900 dark:text-white px-4 pb-8 safe-top relative overflow-hidden">
      {/* Subtle atmospheric emerald radial aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 w-[520px] h-[340px] rounded-full bg-[#00ff88]/15 dark:bg-[#00ff88]/12 blur-[110px]"
      />

      {/* Top minimal bar */}
      <div className="w-full max-w-md mx-auto flex items-center justify-between pt-2 relative z-10">
        <div className="flex items-center gap-2.5">
          <WorkTrackLogo size={34} />
          <span className="text-xl font-extrabold tracking-tight">
            <span className="text-slate-900 dark:text-white">Work</span>
            <span className="text-[#00b862] dark:text-[#00ff88]">Track</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="min-h-[44px] min-w-[44px] rounded-xl glass-card flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-[#00b862]/50 dark:hover:border-[#00ff88]/50 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-md mx-auto my-auto py-8 relative z-10">
        <div className="glass-card rounded-3xl p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'signin' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Track attendance, gate passes, outings, and leave quotas across all your jobs.
            </p>
          </div>

          {/* Auth mode tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900/5 dark:bg-white/5 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                mode === 'signin'
                  ? 'bg-white dark:bg-[#0f1d16] text-slate-900 dark:text-[#00ff88] shadow-sm border border-emerald-600/20 dark:border-[#00ff88]/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#0f1d16] text-slate-900 dark:text-[#00ff88] shadow-sm border border-emerald-600/20 dark:border-[#00ff88]/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="wt-username"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="wt-username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. chamith.dev"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="wt-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="wt-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full min-h-[46px] pl-10 pr-12 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-0.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl px-3.5 py-2.5 text-xs font-medium bg-red-500/12 border border-red-500/30 text-red-700 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl text-sm bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] font-semibold shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)] active:scale-[0.99] transition-all disabled:opacity-60"
            >
              {loading
                ? mode === 'signin'
                  ? 'Signing In...'
                  : 'Creating Account...'
                : mode === 'signin'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-300/70 dark:bg-white/10" />
            <span className="text-xs text-slate-500 dark:text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-300/70 dark:bg-white/10" />
          </div>

          <button
            type="button"
            onClick={onStartDemo}
            className="w-full min-h-[46px] px-4 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold border border-emerald-600/30 dark:border-[#00ff88]/30 text-slate-800 dark:text-[#00ff88] bg-emerald-500/5 dark:bg-[#00ff88]/5 hover:bg-emerald-500/10 dark:hover:bg-[#00ff88]/12 transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Try Test Mode (Demo)</span>
          </button>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500 dark:text-slate-500 relative z-10">
        WorkTrack · Offline-First Attendance &amp; Gate Pass Tracker
      </p>
    </div>
  );
};
