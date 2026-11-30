'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Lock, User, AlertCircle, ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/UiElements';

export default function LoginPage() {
  const router = useRouter();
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
          router.replace('/setup');
        }
      } catch {
        // Ignore
      }
    }
    checkSetup();
  }, [router]);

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
        let redirectUrl = '/dashboard';
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const from = params.get('from');
          if (from && from.startsWith('/') && !from.startsWith('//')) {
            redirectUrl = from;
          }
        }
        window.location.href = redirectUrl;
      }
    } catch (err) {
      setError('Connection failure: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="h-dvh w-full flex flex-col justify-center items-center px-3 py-2 sm:px-6 sm:py-4 relative overflow-hidden select-none bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/img/back.jpeg')" }}
    >
      <div className="w-full max-w-[440px] relative z-10 flex flex-col items-center">
        {/* Exact Reference Card with Gradient, Rounded Corners, Top-Left Accent & Glow */}
        <div className="w-full relative overflow-hidden rounded-[28px] sm:rounded-[34px] bg-gradient-to-b from-white via-[#F8FCFD] to-[#EDF6FA] px-5 py-6 sm:px-8 sm:py-8 shadow-[0_25px_60px_-15px_rgba(8,127,140,0.35),0_0_35px_rgba(255,255,255,0.8)] border-2 border-white/90 backdrop-blur-xs">
          {/* Top-Left Lime-to-Fresh-Green Curved Accent Swoosh matching Reference */}
          <div className="absolute top-0 left-0 w-24 h-24 sm:w-28 sm:h-28 pointer-events-none select-none overflow-hidden">
            <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
              <path
                d="M 0,0 L 56,0 C 38,18 18,38 0,56 Z"
                fill="url(#cardCornerGreen)"
              />
              <path
                d="M 0,0 L 64,0 C 44,24 24,44 0,64 Z"
                fill="url(#cardCornerGreen)"
                opacity="0.85"
              />
              <defs>
                <linearGradient id="cardCornerGreen" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#84E1BC" />
                  <stop offset="35%" stopColor="#31C48D" />
                  <stop offset="100%" stopColor="#16C79A" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* Logo inside card */}
          <div className="flex justify-center mb-4 sm:mb-6 relative z-10">
            <Image
              src="/img/logo.png"
              alt="DMS Dispensary Management System"
              width={280}
              height={95}
              className="h-12 sm:h-16 w-auto max-w-[210px] sm:max-w-[260px] object-contain"
              priority
            />
          </div>

          {/* Needs Setup Banner */}
          {needsSetup && (
            <div className="mb-4 p-2.5 rounded-xl bg-[#087F8C]/10 border border-[#087F8C]/25 text-[#102746] text-xs flex items-center justify-between gap-2 shadow-xs relative z-10">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#087F8C] shrink-0" />
                <span className="truncate font-medium">Initial setup required.</span>
              </div>
              <Link
                href="/setup"
                className="px-2.5 py-1 rounded-lg bg-[#087F8C] text-white font-bold text-xs hover:bg-[#076F7B] transition-colors whitespace-nowrap shrink-0"
              >
                Run Setup →
              </Link>
            </div>
          )}

          {error && (
            <div className="mb-4 p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-700 text-xs font-semibold relative z-10">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3 sm:space-y-3.5 text-xs relative z-10">
            {/* Email or Username input */}
            <div className="relative flex items-center">
              <User className="w-4 h-4 sm:w-5 sm:h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none" />
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Email or Username"
                className="w-full pl-10 sm:pl-11 pr-4 h-10 sm:h-11 bg-white/95 border border-[#D5E4EC] rounded-2xl text-[#102746] placeholder-[#94A3B8] text-sm font-medium shadow-[0_2px_6px_rgba(16,39,70,0.04)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all"
              />
            </div>

            {/* Password input with show/hide toggle */}
            <div className="relative flex items-center">
              <Lock className="w-4 h-4 sm:w-5 sm:h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none" />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full pl-10 sm:pl-11 pr-11 h-10 sm:h-11 bg-white/95 border border-[#D5E4EC] rounded-2xl text-[#102746] placeholder-[#94A3B8] text-sm font-medium shadow-[0_2px_6px_rgba(16,39,70,0.04)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#102746] cursor-pointer p-1"
                title={showPassword ? 'Hide password' : 'Show password'}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
              </button>
            </div>

            {/* Remember me and Forgot Password row */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-[#475569] font-medium select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded-md border-slate-300 text-[#087F8C] focus:ring-[#087F8C]"
                />
                <span>Remember me</span>
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-[#087F8C] hover:text-[#076F7B] hover:underline transition-colors"
              >
                Forgot Password?
              </Link>
            </div>

            {/* Vibrant Fresh Green Gradient Sign In Button */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 sm:h-11 rounded-2xl bg-gradient-to-r from-[#1DD1A1] via-[#16C79A] to-[#0A8A64] hover:from-[#16C79A] hover:to-[#087352] text-white font-bold text-sm sm:text-base shadow-[0_10px_25px_-5px_rgba(22,199,154,0.45)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <span>Signing In...</span>
                ) : (
                  <>
                    <span>Sign In to System</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
