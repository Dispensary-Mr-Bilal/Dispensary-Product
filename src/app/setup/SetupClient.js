'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  CheckCircle2, AlertCircle, Building2,
  ArrowRight, User, Lock, Mail, Phone, KeyRound,
  ShieldAlert, Eye, EyeOff
} from 'lucide-react';
import { Button } from '@/components/ui/UiElements';

export default function SetupClient({ initialState = null, initialParams = {} }) {
  const derivedInitialStatus = initialState && initialState.status !== 'DATABASE_UNAVAILABLE'
    ? {
        needsSetup: initialState.needsSetup,
        hasSuperAdmin: initialState.hasActiveSuperAdmin || initialState.hasUsers,
        hasActiveSuperAdmin: initialState.hasActiveSuperAdmin,
        recoveryRequired: initialState.status === 'RECOVERY_REQUIRED',
        setupConfigured: initialState.setupConfigured,
        status: initialState.status,
      }
    : null;

  const [status, setStatus] = useState(derivedInitialStatus);
  const [loading, setLoading] = useState(!initialState);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [systemError, setSystemError] = useState(
    initialState?.status === 'DATABASE_UNAVAILABLE'
      ? 'Database service is initializing or unreachable. Please check server logs.'
      : ''
  );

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
    setupToken: '',
  });

  const checkSetup = async () => {
    setSystemError('');
    setLoading(true);
    try {
      const res = await fetch('/api/setup', { cache: 'no-store' });
      const json = await res.json();
      if (res.status === 503 || (!res.ok && res.status >= 500)) {
        setSystemError(json.message || 'Database service is initializing or unreachable. Please check server logs.');
      } else if (json.success) {
        setStatus(json.data);
      } else {
        setSystemError(json.message || 'Failed to check system status');
      }
    } catch (err) {
      setSystemError('Database service initializing or unreachable: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialState) {
      checkSetup();
    }
  }, [initialState]);

  const passwordsMatch = formData.password && formData.confirmPassword && formData.password === formData.confirmPassword;
  const passwordsMismatch = formData.confirmPassword && formData.password !== formData.confirmPassword;

  const labelCls = 'block text-[11px] sm:text-xs font-medium leading-tight text-[#102746] mb-0.5 sm:mb-1';
  const inputCls = 'w-full h-8 sm:h-9 py-0 pl-8 pr-2.5 bg-white/95 border border-[#D5E4EC] rounded-[8px] text-[#102746] placeholder-[#94A3B8] text-xs sm:text-[13px] leading-normal shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all';
  const passwordInputBaseCls = 'w-full h-8 sm:h-9 py-0 pl-8 pr-8 bg-white/95 border rounded-[8px] text-[#102746] placeholder-[#94A3B8] text-xs sm:text-[13px] leading-normal shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 transition-all';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setMessage('');

    if (!formData.fullName.trim()) return setFormError('Full Name is required');
    if (!formData.email.trim()) return setFormError('Email Address is required');
    if (!formData.username.trim()) return setFormError('Username is required');

    if (formData.password.length < 8) {
      return setFormError('Password must be at least 8 characters long for healthcare data security');
    }

    if (formData.password !== formData.confirmPassword) {
      return setFormError('Password and confirmation password do not match');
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
        setFormError(data.message || 'Initial setup failed');
      } else {
        setMessage('SuperAdmin account created and authenticated! Redirecting to Dashboard...');
        setTimeout(() => {
          window.location.href = '/dashboard';
        }, 500);
      }
    } catch (err) {
      setFormError('Setup failed: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full bg-[#102746] flex flex-col items-center justify-center text-white overflow-hidden">
        <div className="w-10 h-10 rounded-xl bg-[#087F8C]/15 border border-[#087F8C]/30 flex items-center justify-center mb-2.5 shadow-[0_0_20px_rgba(8,197,207,0.3)]">
          <svg className="animate-spin h-5 w-5 text-[#087F8C]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
        </div>
        <p className="text-xs font-semibold text-slate-300">Checking Setup Status...</p>
      </div>
    );
  }

  return (
    <div
      className="h-dvh w-full flex flex-col justify-center items-center px-3 py-2 sm:px-6 sm:py-3 relative overflow-hidden select-none bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/img/back.jpeg')" }}
    >
      <div className="w-full max-w-xl sm:max-w-2xl mx-auto relative z-10 flex flex-col items-center">
        {/* Exact Reference Setup Card with Gradient, Rounded Corners, Top-Left Accent & Glow */}
        <div className="w-full relative overflow-hidden rounded-[26px] sm:rounded-[32px] bg-gradient-to-b from-white via-[#F8FCFD] to-[#EDF6FA] px-4 py-3.5 sm:px-7 sm:py-5 shadow-[0_25px_60px_-15px_rgba(8,127,140,0.35),0_0_35px_rgba(255,255,255,0.8)] border-2 border-white/90 backdrop-blur-xs">
          {/* Top-Left Lime-to-Fresh-Green Curved Accent Swoosh matching Reference */}
          <div className="absolute top-0 left-0 w-20 h-20 sm:w-24 sm:h-24 pointer-events-none select-none overflow-hidden">
            <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
              <path
                d="M 0,0 L 56,0 C 38,18 18,38 0,56 Z"
                fill="url(#cardCornerGreenSetup)"
              />
              <path
                d="M 0,0 L 64,0 C 44,24 24,44 0,64 Z"
                fill="url(#cardCornerGreenSetup)"
                opacity="0.85"
              />
              <defs>
                <linearGradient id="cardCornerGreenSetup" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#84E1BC" />
                  <stop offset="35%" stopColor="#31C48D" />
                  <stop offset="100%" stopColor="#16C79A" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* Logo inside card */}
          <div className="flex justify-center mb-2 sm:mb-3 relative z-10">
            <Image
              src="/img/logo.png"
              alt="DMS Dispensary Management System"
              width={320}
              height={108}
              className="h-12 sm:h-[58px] w-auto max-w-[215px] sm:max-w-[260px] object-contain"
              priority
            />
          </div>

          {formError && (
            <div className="mb-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2 relative z-10">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {message && (
            <div className="mb-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2 relative z-10">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {systemError ? (
            <div className="text-center py-5 space-y-3 relative z-10">
              <div className="w-10 h-10 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto text-amber-700">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#102746]">Database Service Notice</h3>
              <p className="text-[11px] sm:text-xs text-[#475569] max-w-md mx-auto">{systemError}</p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button variant="outline" size="sm" onClick={checkSetup}>
                  Retry Connection
                </Button>
                <Link
                  href="/login"
                  className="px-3 py-1.5 rounded-lg bg-[#087F8C] text-white font-semibold text-xs hover:bg-[#076F7B] transition-colors"
                >
                  Go to Login
                </Link>
              </div>
            </div>
          ) : status?.recoveryRequired ? (
            <div className="text-center py-5 space-y-3 relative z-10">
              <div className="w-10 h-10 rounded-full bg-rose-100 border border-rose-200 flex items-center justify-center mx-auto text-rose-700">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#102746]">SuperAdmin Recovery Required</h3>
              <p className="text-[11px] sm:text-xs text-[#475569] max-w-md mx-auto">
                Users exist in the database but no active SuperAdmin account was detected.
                To protect system integrity, first-time setup is disabled. Please contact your database administrator to restore SuperAdmin privileges.
              </p>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="inline-block px-4 py-1.5 rounded-lg bg-[#087F8C] text-white font-semibold text-xs hover:bg-[#076F7B] transition-colors"
                >
                  Go to Login
                </Link>
              </div>
            </div>
          ) : status?.setupConfigured === false ? (
            <div className="text-center py-5 space-y-3 relative z-10">
              <div className="w-10 h-10 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto text-amber-700">
                <KeyRound className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#102746]">Setup Configuration Required</h3>
              <p className="text-[11px] sm:text-xs text-[#475569] max-w-md mx-auto">
                The database is uninitialized, but the server environment has not configured a setup authorization token (<code className="bg-slate-100 px-1 py-0.5 rounded text-slate-800">SETUP_SECRET</code>).
                First-time provisioning requires server administrator configuration before initialization can proceed.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button variant="outline" size="sm" onClick={checkSetup}>
                  Refresh Status
                </Button>
                <Link
                  href="/login"
                  className="px-3 py-1.5 rounded-lg bg-[#087F8C] text-white font-semibold text-xs hover:bg-[#076F7B] transition-colors"
                >
                  Go to Login
                </Link>
              </div>
            </div>
          ) : status?.hasSuperAdmin ? (
            <div className="text-center py-5 space-y-3 relative z-10">
              <div className="w-10 h-10 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto text-amber-700">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#102746]">Initial Setup Is Permanently Locked</h3>
              <p className="text-[11px] sm:text-xs text-[#475569] max-w-md mx-auto">
                A SuperAdministrator account has already been initialized for this system.
                Additional users must be created through the Administration portal by an authorized administrator.
              </p>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="inline-block px-4 py-1.5 rounded-lg bg-[#087F8C] text-white font-semibold text-xs hover:bg-[#076F7B] transition-colors"
                >
                  Go to Login
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Form Header */}
              <div className="text-center mb-2.5 sm:mb-3 relative z-10">
                <h2 className="text-xs sm:text-sm font-bold text-[#102746]">Initial System Setup</h2>
                <p className="text-[10px] sm:text-xs text-[#475569] mt-0.5">
                  Configure the primary SuperAdmin account and dispensary details
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-2 sm:space-y-2.5 relative z-10">
                {/* Clinic / Dispensary Name */}
                <div>
                  <label className={labelCls}>Clinic / Dispensary Name</label>
                  <div className="relative flex items-center">
                    <Building2 className="w-3.5 h-3.5 absolute left-2.5 text-[#64748B] pointer-events-none" />
                    <input
                      type="text"
                      value={formData.clinicName}
                      onChange={(e) => setFormData({ ...formData, clinicName: e.target.value })}
                      placeholder="e.g. Al-Shifa Health Clinic"
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Full Name & Username */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                  <div>
                    <label className={labelCls}>
                      SuperAdmin Full Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <User className="w-3.5 h-3.5 absolute left-2.5 text-[#64748B] pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        placeholder="Dr. Sarah Jenkins"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>
                      Username <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <User className="w-3.5 h-3.5 absolute left-2.5 text-[#64748B] pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={formData.username}
                        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        placeholder="superadmin"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                {/* Email & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                  <div>
                    <label className={labelCls}>
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <Mail className="w-3.5 h-3.5 absolute left-2.5 text-[#64748B] pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="admin@clinic.com"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Phone Number</label>
                    <div className="relative flex items-center">
                      <Phone className="w-3.5 h-3.5 absolute left-2.5 text-[#64748B] pointer-events-none" />
                      <input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="+92 300 1234567"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                {/* Passwords */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                  <div>
                    <label className={labelCls}>
                      Password (min 8 chars) <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-3.5 h-3.5 absolute left-2.5 text-[#64748B] pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="••••••••"
                        className={`${passwordInputBaseCls} ${
                          passwordsMatch
                            ? 'border-emerald-400 focus:ring-emerald-500/30 focus:border-emerald-500'
                            : passwordsMismatch
                            ? 'border-rose-400 focus:ring-rose-500/30 focus:border-rose-500'
                            : 'border-[#D5E4EC] focus:ring-[#087F8C]/30 focus:border-[#087F8C]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 text-[#64748B] hover:text-[#102746] cursor-pointer"
                        title={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                      <label className="text-[11px] sm:text-xs font-medium leading-tight text-[#102746]">
                        Confirm Password <span className="text-rose-500">*</span>
                      </label>
                      {passwordsMatch && (
                        <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Match
                        </span>
                      )}
                      {passwordsMismatch && (
                        <span className="text-[10px] text-rose-500 font-semibold">Mismatch</span>
                      )}
                    </div>
                    <div className="relative flex items-center">
                      <Lock className="w-3.5 h-3.5 absolute left-2.5 text-[#64748B] pointer-events-none" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        value={formData.confirmPassword}
                        onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                        placeholder="••••••••"
                        className={`${passwordInputBaseCls} ${
                          passwordsMatch
                            ? 'border-emerald-400 focus:ring-emerald-500/30 focus:border-emerald-500'
                            : passwordsMismatch
                            ? 'border-rose-400 focus:ring-rose-500/30 focus:border-rose-500'
                            : 'border-[#D5E4EC] focus:ring-[#087F8C]/30 focus:border-[#087F8C]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-2.5 text-[#64748B] hover:text-[#102746] cursor-pointer"
                        title={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Setup Authorization Secret / Token */}
                <div>
                  <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                    <label className="text-[11px] sm:text-xs font-medium leading-tight text-[#102746]">
                      Setup Authorization Token <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] text-[#64748B]">From server environment (.env.local)</span>
                  </div>
                  <div className="relative flex items-center">
                    <KeyRound className="w-3.5 h-3.5 absolute left-2.5 text-[#64748B] pointer-events-none" />
                    <input
                      type="password"
                      required
                      value={formData.setupToken}
                      onChange={(e) => setFormData({ ...formData, setupToken: e.target.value })}
                      placeholder="Paste SETUP_SECRET here to authorize initialization"
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Vibrant Fresh Green Gradient Setup Button */}
                <div className="pt-1.5 sm:pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-8 sm:h-9 rounded-xl bg-gradient-to-r from-[#1DD1A1] via-[#16C79A] to-[#0A8A64] hover:from-[#16C79A] hover:to-[#087352] text-white font-bold text-xs sm:text-[13px] shadow-[0_8px_20px_-4px_rgba(22,199,154,0.45)] flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? (
                      <span>Initializing System...</span>
                    ) : (
                      <>
                        <span>Complete Setup & Create SuperAdmin</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
