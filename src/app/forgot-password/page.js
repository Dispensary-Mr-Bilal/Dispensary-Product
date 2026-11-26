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
        <div className="inline-flex w-14 h-14 rounded-2xl bg-[#087F8C] items-center justify-center text-[#102746] shadow-[0_0_25px_rgba(8,197,207,0.45)] mb-3 border border-white/25">
          <KeyRound className="w-7 h-7 stroke-[2.5]" />
        </div>
        <h2 className="text-[22px] font-bold tracking-tight text-white">
          Reset Your Password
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
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{message}</span>
              </div>
              {resetToken && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[#102746] font-mono text-[11px]">
                  <p className="text-[10px] text-[#087F8C] font-sans font-bold mb-1">Local Security Token Generated:</p>
                  <p className="break-all">{resetToken}</p>
                  <div className="mt-2 pt-2 border-t border-slate-200">
                    <Link
                      href={`/reset-password?token=${resetToken}`}
                      className="inline-flex items-center gap-1 text-[#087F8C] font-sans font-bold hover:underline"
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
              <label htmlFor="identifier" className="block font-semibold text-[#102746] mb-1.5">
                Registered Username or Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#087F8C]">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. staff.username or doctor@hospital.org"
                  className="w-full pl-10 pr-4 h-10 bg-slate-50 border border-slate-200 rounded-xl text-[#102746] placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-[#087F8C]/25 focus:border-[#087F8C] focus:bg-white transition-all"
                />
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
                Request Password Reset <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>

            <div className="pt-3 text-center border-t border-slate-100">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs text-[#087F8C] hover:text-[#076F7B] font-semibold transition-colors"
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
