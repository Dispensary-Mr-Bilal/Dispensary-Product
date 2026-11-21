'use client';
import { useState } from 'react';
import Link from 'next/link';
import { KeyRound, Mail, AlertCircle, CheckCircle2, ArrowRight, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/UiElements';
import { FloralPetals } from '@/components/ui/FloralGraphics';

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [resetToken, setResetToken] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setResetToken(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Unable to process request');
      } else {
        setMessage(data.data?.message || 'Password reset request processed.');
        if (data.data?.resetToken) {
          setResetToken(data.data.resetToken);
        }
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
          Reset Your Password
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
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{message}</span>
              </div>
              {resetToken && (
                <div className="p-2.5 rounded-lg bg-[#071629] border border-navy-700 text-slate-200 font-mono text-[11px]">
                  <p className="text-[10px] text-[#55DDE5] font-sans font-bold mb-1">Local Security Token Generated:</p>
                  <p className="break-all">{resetToken}</p>
                  <div className="mt-2 pt-2 border-t border-navy-800">
                    <Link
                      href={`/reset-password?token=${resetToken}`}
                      className="inline-flex items-center gap-1 text-[#08C5CF] font-sans font-bold hover:underline"
                    >
                      Click here to reset your password now →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label htmlFor="identifier" className="block font-semibold text-slate-300 mb-1.5">
                Registered Username or Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. staff.username or doctor@hospital.org"
                  className="w-full pl-10 pr-4 h-10 bg-[#071629] border border-navy-700 rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF] transition-all"
                />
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
                Request Password Reset <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>

            <div className="pt-3 text-center border-t border-white/10">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs text-[#55DDE5] hover:text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
