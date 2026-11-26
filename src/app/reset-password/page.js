'use client';
import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Lock, AlertCircle, CheckCircle2, ArrowRight, KeyRound, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/UiElements';
import { FloralPetals } from '@/components/ui/FloralGraphics';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const t = searchParams.get('token');
    if (t) setToken(t);
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!token.trim()) return setError('Password reset token is missing');
    if (newPassword.length < 8) return setError('New password must be at least 8 characters long');
    if (newPassword !== confirmPassword) return setError('Passwords do not match');

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Password reset failed');
      } else {
        setMessage('Password has been successfully updated! Redirecting to login...');
        setTimeout(() => {
          router.push('/login');
        }, 1800);
      }
    } catch (err) {
      setError('Connection failure: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#102746] via-[#102D50] to-[#071629] flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden select-none">
      <FloralPetals className="absolute -top-16 -left-16 w-64 h-64 opacity-50 pointer-events-none" />
      <FloralPetals className="absolute -bottom-16 -right-16 w-72 h-72 opacity-50 pointer-events-none rotate-45" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 text-center">
        <div className="inline-flex w-14 h-14 rounded-2xl bg-[#087F8C] items-center justify-center text-[#102746] shadow-[0_0_25px_rgba(8,197,207,0.45)] mb-3 border border-white/25">
          <KeyRound className="w-7 h-7 stroke-[2.5]" />
        </div>
        <h2 className="text-[22px] font-bold tracking-tight text-white">
          Create New Password
        </h2>
        <p className="mt-0.5 text-[11px] text-[#087F8C] font-semibold uppercase tracking-wider">
          ERP DOST Clinical Security
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4 sm:px-0">
        <div className="bg-white py-7 px-6 shadow-[0_20px_50px_rgba(16,39,70,0.18)] rounded-2xl border border-slate-100 sm:px-8">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-700 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-[#102746] mb-1.5">
                Reset Security Token *
              </label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Enter or paste token"
                className="w-full px-3.5 h-10 bg-slate-50 border border-slate-200 rounded-xl text-[#102746] placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-[#087F8C]/25 focus:border-[#087F8C] focus:bg-white font-mono transition-all"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#102746] mb-1.5">
                New Password * (Min 8 chars)
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 h-10 bg-slate-50 border border-slate-200 rounded-xl text-[#102746] placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-[#087F8C]/25 focus:border-[#087F8C] focus:bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#102746] cursor-pointer p-0.5"
                  title={showNewPass ? 'Hide password' : 'Show password'}
                  aria-label={showNewPass ? 'Hide password' : 'Show password'}
                >
                  {showNewPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#102746] mb-1.5">
                Confirm New Password *
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                <input
                  type={showConfirmPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 h-10 bg-slate-50 border border-slate-200 rounded-xl text-[#102746] placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-[#087F8C]/25 focus:border-[#087F8C] focus:bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#102746] cursor-pointer p-0.5"
                  title={showConfirmPass ? 'Hide password' : 'Show password'}
                  aria-label={showConfirmPass ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                loading={loading}
                variant="primary"
                size="md"
                className="w-full justify-center text-xs h-10 shadow-lg shadow-[#16C79A]/25 font-bold bg-[#16C79A] hover:bg-[#13B088] text-white"
              >
                Set New Password <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>

            <div className="pt-3 text-center border-t border-slate-100">
              <Link
                href="/login"
                className="text-xs font-semibold text-[#087F8C] hover:text-[#076F7B] hover:underline transition-colors"
              >
                Return to Login
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
