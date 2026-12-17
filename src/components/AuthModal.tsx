import React, { useState } from 'react';
import { X, Mail, Lock, LogIn, UserPlus, ShieldCheck } from 'lucide-react';
import { useKronosStore } from '../store/useKronosStore';
import {
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail
} from '../lib/supabase';

export const AuthModal: React.FC = () => {
  const { isAuthOpen, setAuthOpen, setAuthUser } = useKronosStore();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!isAuthOpen) return null;

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    const res = await signInWithGoogle();
    if (res.error) {
      setError(res.error);
    }
    setLoading(false);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    if (mode === 'signin') {
      const res = await signInWithEmail(email.trim(), password);
      if (res.error) {
        setError(res.error);
      } else if (res.user) {
        setAuthUser(res.user);
        setAuthOpen(false);
      }
    } else {
      const res = await signUpWithEmail(email.trim(), password);
      if (res.error) {
        setError(res.error);
      } else if (res.needsConfirmation) {
        setNotice('Account created! Check your email to confirm your address.');
      } else if (res.user) {
        setAuthUser(res.user);
        setAuthOpen(false);
      }
    }

    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl bg-[#0b1120] border border-cyan-500/35 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-base font-bold tracking-wider text-cyan-300">
              KRONOS CLOUD SYNC
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Optional sign-in to sync chats & Memory Vault across devices.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthOpen(false)}
            aria-label="Close auth modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1-Click Google Sign-In */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-xl bg-white text-slate-900 font-semibold text-xs sm:text-sm hover:bg-slate-100 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          Continue with Google
        </button>

        <div className="my-4 flex items-center gap-3">
          <div className="flex-1 h-px bg-slate-800" />
          <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500">
            or email
          </span>
          <div className="flex-1 h-px bg-slate-800" />
        </div>

        {/* Email + Password Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-3">
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#060912] border border-slate-700 focus:border-cyan-400 text-xs text-slate-100 focus:outline-none"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#060912] border border-slate-700 focus:border-cyan-400 text-xs text-slate-100 focus:outline-none"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-300">
              {error}
            </div>
          )}

          {notice && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-300">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl font-semibold text-xs bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 hover:brightness-110 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {mode === 'signin' ? (
              <>
                <LogIn className="w-4 h-4" />
                Sign In with Email
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                Create Account
              </>
            )}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
              setError(null);
              setNotice(null);
            }}
            className="text-cyan-400 hover:text-cyan-300"
          >
            {mode === 'signin' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
          </button>

          <button
            type="button"
            onClick={() => setAuthOpen(false)}
            className="text-slate-400 hover:text-slate-200"
          >
            Stay in Guest Mode
          </button>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>API keys never leave your device.</span>
        </div>
      </div>
    </div>
  );
};
