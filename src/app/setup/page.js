'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CheckCircle2, AlertCircle, Database, Building2,
  ArrowRight, User, Lock, Mail, Phone, KeyRound,
  ShieldAlert, Eye, EyeOff
} from 'lucide-react';
import { Button } from '@/components/ui/UiElements';
import { FloralPetals } from '@/components/ui/FloralGraphics';

export default function SetupPage() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    username: '',
    phone: '',
    password: '',
    confirmPassword: '',
    clinicName: '',
  });

  useEffect(() => {
    async function checkSetup() {
      try {
        const res = await fetch('/api/setup', { cache: 'no-store' });
        const json = await res.json();
        if (json.success) {
          setStatus(json.data);
          if (json.data?.hasSuperAdmin) {
            // SuperAdmin already provisioned. Redirect to login screen immediately
            window.location.replace('/login');
            return;
          }
        } else {
          setError(json.message || 'Failed to check system status');
        }
      } catch (err) {
        setError('Database service initializing or unreachable: ' + err.message);
      } finally {
        setLoading(false);
      }
    }
    checkSetup();
  }, []);

  const passwordsMatch = formData.password && formData.confirmPassword && formData.password === formData.confirmPassword;
  const passwordsMismatch = formData.confirmPassword && formData.password !== formData.confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!formData.fullName.trim()) return setError('Full Name is required');
    if (!formData.email.trim()) return setError('Email Address is required');
    if (!formData.username.trim()) return setError('Username is required');

    if (formData.password.length < 8) {
      return setError('Password must be at least 8 characters long for healthcare data security');
    }

    if (formData.password !== formData.confirmPassword) {
      return setError('Password and confirmation password do not match');
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Initial setup failed');
      } else {
        setMessage('SuperAdmin account created and authenticated! Redirecting to Dashboard...');
        setTimeout(() => {
          window.location.href = '/dashboard';
        }, 500);
      }
    } catch (err) {
      setError('Setup failed: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full bg-[#102746] flex flex-col items-center justify-center text-white overflow-hidden">
        <div className="w-10 h-10 rounded-xl bg-[#08C5CF]/15 border border-[#08C5CF]/30 flex items-center justify-center mb-2.5 shadow-[0_0_20px_rgba(8,197,207,0.3)]">
          <svg className="animate-spin h-5 w-5 text-[#08C5CF]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
        </div>
        <p className="text-xs font-semibold text-slate-300">Checking ERP DOST Setup Status...</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-gradient-to-b from-[#102746] via-[#102D50] to-[#071629] flex flex-col justify-center items-center px-3 sm:px-6 relative overflow-hidden select-none">
      {/* Decorative Floral Graphics - Matching Login Page, Positioned in Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0" aria-hidden="true">
        <FloralPetals className="absolute -top-10 -left-10 sm:-top-14 sm:-left-14 w-48 h-48 sm:w-60 sm:h-60 opacity-35" />
        <FloralPetals className="absolute -bottom-10 -right-10 sm:-bottom-14 sm:-right-14 w-56 h-56 sm:w-68 sm:h-68 opacity-45 rotate-45" />
      </div>

      <div className="w-full max-w-lg sm:max-w-xl mx-auto relative z-10 flex flex-col items-center">
        {/* Header Branding */}
        <div className="text-center mb-2 sm:mb-2.5">
          <div className="inline-flex w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-tr from-[#08C5CF] to-[#55DDE5] items-center justify-center text-white shadow-[0_0_20px_rgba(8,197,207,0.4)] mb-1.5 border border-white/20">
            <Building2 className="w-5 h-5 sm:w-5.5 sm:h-5.5 stroke-[2.5]" />
          </div>
          <h1 className="text-base sm:text-lg font-bold text-white tracking-tight leading-tight">
            ERP DOST — Initial SuperAdmin Setup
          </h1>
          <p className="text-[10px] sm:text-[11px] text-[#55DDE5] mt-0.5 font-semibold">
            Fresh Healthcare System Initialization • Dedicated Server Security
          </p>
        </div>

        {/* Card Container */}
        <div className="w-full bg-[#102746]/95 backdrop-blur-md border border-[#1E3A63] rounded-2xl p-3.5 sm:p-4.5 shadow-2xl">
          {/* Status Diagnostic Bar */}
          <div className="mb-2 p-2 rounded-xl bg-[#071629]/90 border border-[#1E3A63] flex items-center justify-between text-[10px] sm:text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Database className="w-3.5 h-3.5 text-[#08C5CF]" /> MySQL DB:
              <strong className="text-emerald-400 font-semibold">Connected (dispensary_erp)</strong>
            </span>
            <span className="font-semibold">
              Status: <span className={`font-mono ${status?.hasSuperAdmin ? 'text-amber-400' : 'text-[#08C5CF]'}`}>
                {status?.hasSuperAdmin ? 'Locked' : 'Awaiting Setup'}
              </span>
            </span>
          </div>

          {error && (
            <div className="mb-2 p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[#FF8178] text-[11px] font-semibold flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="mb-2 p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {error ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-10 h-10 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-[#FF8178]">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-white">Database Service Notice</h3>
              <p className="text-[11px] text-slate-300 leading-relaxed max-w-md mx-auto">
                {error}
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-3 py-1.5 rounded-lg bg-[#08C5CF] text-[#10234F] font-bold text-xs hover:bg-[#55DDE5] transition-colors"
                >
                  Retry Connection
                </button>
                <Link
                  href="/login"
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-white font-semibold text-xs hover:bg-white/20 transition-colors"
                >
                  Go to Login
                </Link>
              </div>
            </div>
          ) : status?.hasSuperAdmin ? (
            <div className="text-center py-5 space-y-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-white">Initial Setup Is Permanently Locked</h3>
              <p className="text-[11px] text-slate-300 leading-relaxed max-w-md mx-auto">
                A root SuperAdmin account has already been initialized on this server.
                Public registration of SuperAdmin is disabled for system security.
              </p>
              <div className="pt-1">
                <Link href="/login">
                  <Button variant="primary" size="md" className="w-full justify-center text-xs h-8.5">
                    Proceed to Login Screen <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                </Link>
              </div>
            </div>
          ) : status?.needsSetup ? (
            <form onSubmit={handleSubmit} className="space-y-1.5 sm:space-y-2 text-xs" autoComplete="off">
              {/* Row 1: Full Name & Username */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                <div>
                  <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-300 mb-0.5">
                    SuperAdmin Full Name *
                  </label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      placeholder="e.g. Dr. Alex Johnson"
                      className="w-full pl-10 pr-3 h-8 sm:h-8.5 bg-[#071629] border border-navy-700 rounded-lg text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF] transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-300 mb-0.5">
                    Username * (Login Identifier)
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="e.g. superadmin"
                      className="w-full pl-10 pr-3 h-8 sm:h-8.5 bg-[#071629] border border-navy-700 rounded-lg text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF] transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                <div>
                  <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-300 mb-0.5">
                    Email Address *
                  </label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="owner@dispensary.com"
                      className="w-full pl-10 pr-3 h-8 sm:h-8.5 bg-[#071629] border border-navy-700 rounded-lg text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF] transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-300 mb-0.5">
                    Contact Phone (Optional)
                  </label>
                  <div className="relative flex items-center">
                    <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+1 (555) 000-0000"
                      className="w-full pl-10 pr-3 h-8 sm:h-8.5 bg-[#071629] border border-navy-700 rounded-lg text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF] transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Row 3: Clinic / Hospital Name */}
              <div>
                <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-300 mb-0.5">
                  Primary Clinic / Hospital Name
                </label>
                <div className="relative flex items-center">
                  <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={formData.clinicName}
                    onChange={(e) => setFormData({ ...formData, clinicName: e.target.value })}
                    placeholder="Enter Clinic or Hospital Name"
                    className="w-full pl-10 pr-3 h-8 sm:h-8.5 bg-[#071629] border border-navy-700 rounded-lg text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF] transition-all"
                  />
                </div>
              </div>

              {/* Row 4: Password & Confirm Password with Standardized Open/Closed Eye Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                <div>
                  <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-300 mb-0.5">
                    SuperAdmin Password * <span className="text-[9px] text-slate-400 font-normal">(Min 8 chars)</span>
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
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

                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[10px] sm:text-[11px] font-semibold text-slate-300">
                      Confirm Password *
                    </label>
                    {passwordsMatch && (
                      <span className="text-[9px] text-emerald-400 font-semibold flex items-center gap-0.5">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Match
                      </span>
                    )}
                    {passwordsMismatch && (
                      <span className="text-[9px] text-amber-400 font-semibold">
                        Mismatch
                      </span>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      placeholder="••••••••••••"
                      className={`w-full pl-10 pr-10 h-8 sm:h-8.5 bg-[#071629] border rounded-lg text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 transition-all ${
                        passwordsMismatch
                          ? 'border-amber-500/60 focus:ring-amber-500/40 focus:border-amber-500'
                          : passwordsMatch
                          ? 'border-emerald-500/60 focus:ring-emerald-500/40 focus:border-emerald-500'
                          : 'border-navy-700 focus:ring-[#08C5CF]/40 focus:border-[#08C5CF]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
                      title={showConfirmPassword ? 'Hide password' : 'Show password'}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <Button
                  type="submit"
                  loading={submitting}
                  variant="primary"
                  size="md"
                  className="w-full justify-center h-8.5 sm:h-9 text-xs font-semibold shadow-lg hover:shadow-[#08C5CF]/20 transition-all cursor-pointer rounded-lg"
                >
                  Create Root SuperAdmin Account <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Button>
              </div>

              <div className="pt-0.5 text-center">
                <p className="text-[10px] text-slate-400">
                  Already registered?{' '}
                  <Link href="/login" className="text-[#55DDE5] hover:text-[#08C5CF] font-semibold underline underline-offset-2">
                    Sign in to ERP DOST
                  </Link>
                </p>
              </div>
            </form>
          ) : (
            <div className="text-center py-6 text-slate-300 text-xs">
              Verifying system status...
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="mt-2 text-center text-[10px] text-[#55DDE5]">
          <p>ERP DOST • Clinical &amp; Hospital Management</p>
          <p className="text-[9px] text-slate-400 mt-0.5">Strict Database Isolation • Bcrypt Password Hashing • Zero Mock Users</p>
        </div>
      </div>
    </div>
  );
}
