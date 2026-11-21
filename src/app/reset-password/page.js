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
        <div className="inline-flex w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#08C5CF] to-[#55DDE5] items-center justify-center text-white shadow-[0_0_25px_rgba(8,197,207,0.45)] mb-3 border border-white/25">
          <KeyRound className="w-7 h-7 stroke-[2.5]" />
        </div>
        <h2 className="text-[22px] font-bold tracking-tight text-white">
          Create New Password
        </h2>
        <p className="mt-0.5 text-[11px] text-[#55DDE5] font-semibold uppercase tracking-wider">
          ERP DOST Clinical Security
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4 sm:px-0">
        <div className="bg-[#102746]/95 backdrop-blur-md py-7 px-6 shadow-2xl rounded-2xl border border-[#1E3A63] sm:px-8">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-[#FF8178]/15 border border-[#FF8178]/30 flex items-start gap-2.5 text-[#FF8178] text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-300 mb-1.5">
                Reset Security Token *
              </label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Enter or paste token"
                className="w-full px-3.5 h-10 bg-[#071629] border border-navy-700 rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF] font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1.5">
                New Password * (Min 8 chars)
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 h-10 bg-[#071629] border border-navy-700 rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
                  title={showNewPass ? 'Hide password' : 'Show password'}
                  aria-label={showNewPass ? 'Hide password' : 'Show password'}
                >
                  {showNewPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1.5">
                Confirm New Password *
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type={showConfirmPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 h-10 bg-[#071629] border border-navy-700 rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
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
                className="w-full justify-center text-xs h-10 shadow-md font-semibold"
              >
                Set New Password <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>

            <div className="pt-3 text-center border-t border-white/10">
              <Link
                href="/login"
                className="text-xs text-[#55DDE5] hover:text-white transition-colors"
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
