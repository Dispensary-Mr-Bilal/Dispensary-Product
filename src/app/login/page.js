'use client';
import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Plus, Lock, User, AlertCircle, ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/UiElements';
import { FloralPetals } from '@/components/ui/FloralGraphics';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    // Check if initial setup is required
    async function checkSetup() {
      try {
        const res = await fetch('/api/setup', { cache: 'no-store' });
        const json = await res.json();
        if (json.success && json.data?.needsSetup) {
          setNeedsSetup(true);
        }
      } catch {
        // Ignore
      }
    }
    checkSetup();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const form = e.currentTarget;
      const formData = new FormData(form);
      const submittedUsername = (formData.get('username') || username || '').trim();
      const submittedPassword = formData.get('password') || password || '';

      if (!submittedUsername || !submittedPassword) {
        setError('Please enter your username/email and password.');
        setLoading(false);
        return;
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: submittedUsername,
          password: submittedPassword,
          rememberMe
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Authentication failed. Please check credentials.');
      } else {
        const from = searchParams.get('from');
        const redirectUrl = from && from.startsWith('/') && !from.startsWith('//') ? from : '/dashboard';
        window.location.href = redirectUrl;
      }
    } catch (err) {
      setError('Connection failure: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen w-full bg-gradient-to-b from-[#102746] via-[#102D50] to-[#071629] flex flex-col justify-center items-center px-4 sm:px-6 relative overflow-hidden select-none">
      {/* Decorative Floral Graphics - Strictly Behind Content & Contained in Viewport */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0" aria-hidden="true">
        <FloralPetals className="absolute -top-10 -left-10 sm:-top-14 sm:-left-14 w-48 h-48 sm:w-60 sm:h-60 opacity-35" />
        <FloralPetals className="absolute -bottom-10 -right-10 sm:-bottom-14 sm:-right-14 w-56 h-56 sm:w-68 sm:h-68 opacity-45 rotate-45" />
      </div>

      <div className="w-full max-w-sm sm:max-w-md relative z-10 flex flex-col items-center">
        {/* Header Branding */}
        <div className="text-center mb-2.5 sm:mb-3">
          <div className="inline-flex w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-tr from-[#08C5CF] to-[#55DDE5] items-center justify-center text-white shadow-[0_0_20px_rgba(8,197,207,0.4)] mb-1.5 border border-white/25">
            <Plus className="w-6 h-6 stroke-[3]" />
          </div>
          <h2 className="text-xl sm:text-[22px] font-bold tracking-tight text-white leading-tight">
            ERP DOST
          </h2>
          <p className="mt-0.5 text-[10px] sm:text-[11px] text-[#55DDE5] font-semibold uppercase tracking-wider">
            Hospital &amp; Clinical Management Suite
          </p>
        </div>

        {/* Needs Setup Banner */}
        {needsSetup && (
          <div className="w-full mb-2 p-2 rounded-xl bg-[#08C5CF]/15 border border-[#08C5CF]/30 text-white text-[11px] sm:text-xs flex items-center justify-between gap-2 shadow-lg">
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#08C5CF] shrink-0" />
              <span className="truncate">No SuperAdmin provisioned yet.</span>
            </div>
            <Link
              href="/setup"
              className="px-2 py-0.5 rounded-lg bg-[#08C5CF] text-[#10234F] font-bold text-[10px] sm:text-[11px] hover:bg-[#55DDE5] transition-colors whitespace-nowrap shrink-0"
            >
              Run Initial Setup →
            </Link>
          </div>
        )}

        {/* Login Card */}
        <div className="w-full bg-[#102746]/95 backdrop-blur-md py-4 sm:py-5 px-5 sm:px-7 shadow-2xl rounded-2xl border border-[#1E3A63]">
          <div className="mb-2.5 pb-1.5 border-b border-white/10 text-center">
            <h3 className="text-xs sm:text-sm font-bold text-white">Staff &amp; Executive Sign In</h3>
            <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">Enter your MySQL-authenticated credentials</p>
          </div>

          {error && (
            <div className="mb-2 p-2 rounded-xl bg-[#FF8178]/15 border border-[#FF8178]/30 flex items-start gap-2 text-[#FF8178] text-[11px] font-semibold">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-2 text-xs">
            <div>
              <label htmlFor="username" className="block text-[11px] font-semibold text-slate-300 mb-0.5">
                Email or Username
              </label>
              <div className="relative flex items-center">
                <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter email or username"
                  className="w-full pl-10 pr-3 h-8 sm:h-8.5 bg-[#071629] border border-navy-700 rounded-lg text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF] transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label htmlFor="password" className="block text-[11px] font-semibold text-slate-300">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-[10px] sm:text-[11px] text-[#55DDE5] hover:text-[#08C5CF] transition-colors"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 h-8 sm:h-8.5 bg-[#071629] border border-navy-700 rounded-lg text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
                  title={showPassword ? 'Hide password' : 'Show password'}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-navy-700 text-[#08C5CF] focus:ring-[#08C5CF]"
                />
                <span>Remember this workstation</span>
              </label>
            </div>

            <div className="pt-1">
              <Button
                type="submit"
                loading={loading}
                variant="primary"
                size="md"
                className="w-full justify-center text-xs h-8 sm:h-8.5 shadow-md font-semibold cursor-pointer rounded-lg"
              >
                Sign In to System <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
              </Button>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="mt-2 text-center text-[10px] sm:text-[11px] text-[#55DDE5]">
          <p>ERP DOST • Clinical &amp; Hospital Management</p>
          <p className="text-[9px] sm:text-[10px] text-slate-400 mt-0.5">Multi-Tier Role Based Access Control • Encrypted Sessions</p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
