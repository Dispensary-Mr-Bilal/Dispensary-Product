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

export default function SetupPage() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [systemError, setSystemError] = useState('');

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
        const isPreview = typeof window !== 'undefined' && window.location.search.includes('preview');
        if (isPreview) {
          setStatus({ needsSetup: true, hasSuperAdmin: false, setupConfigured: true });
        } else {
          setStatus(json.data);
        }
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
    checkSetup();
  }, []);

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
              width={280}
              height={95}
              className="h-10 sm:h-12 w-auto max-w-[180px] sm:max-w-[220px] object-contain"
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
            <div className="text-center py-6 space-y-3 relative z-10">
              <div className="w-10 h-10 rounded-full bg-rose-100 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#102746]">Database Service Notice</h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
                {systemError}
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => checkSetup()}
                  className="px-3.5 py-2 rounded-xl bg-[#087F8C] text-white font-bold text-xs hover:bg-[#076F7B] transition-colors cursor-pointer"
                >
                  Retry Connection
                </button>
                <Link
                  href="/login"
                  className="px-3.5 py-2 rounded-xl bg-slate-100 text-[#102746] font-semibold text-xs hover:bg-slate-200 transition-colors"
                >
                  Go to Login
                </Link>
              </div>
            </div>
          ) : status?.recoveryRequired ? (
            <div className="text-center py-5 space-y-3 relative z-10">
              <div className="w-10 h-10 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto text-amber-700">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#102746]">Administrator Recovery Required</h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
                Existing operational accounts exist in the connected database, but no active SuperAdmin account was detected.
                Public self-registration is locked to protect existing records. Please contact system administration for authorized account recovery.
              </p>
              <div className="pt-2">
                <Link href="/login">
                  <button
                    type="button"
                    className="w-full h-10 rounded-xl bg-gradient-to-r from-[#1DD1A1] via-[#16C79A] to-[#0A8A64] hover:from-[#16C79A] hover:to-[#087352] text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <span>Proceed to Login Screen</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </button>
                </Link>
              </div>
            </div>
          ) : status?.needsSetup && status?.setupConfigured === false ? (
            <div className="text-center py-5 space-y-3 relative z-10">
              <div className="w-10 h-10 rounded-full bg-sky-100 border border-sky-200 flex items-center justify-center mx-auto text-sky-700">
                <KeyRound className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#102746]">Setup Authorization Configuration Required</h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
                The database is uninitialized and ready for first-time provisioning. However, initial SuperAdmin creation is locked until <code className="bg-slate-100 px-1.5 py-0.5 rounded text-[11px] font-mono font-bold">SETUP_SECRET</code> is configured in the server environment.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => checkSetup()}
                  className="px-3.5 py-2 rounded-xl bg-[#087F8C] text-white font-bold text-xs hover:bg-[#076F7B] transition-colors cursor-pointer"
                >
                  Recheck Server Configuration
                </button>
              </div>
            </div>
          ) : status?.hasSuperAdmin ? (
            <div className="text-center py-5 space-y-3 relative z-10">
              <div className="w-10 h-10 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto text-amber-700">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#102746]">Initial Setup Is Permanently Locked</h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
                A root SuperAdmin account has already been initialized on this server.
                Public registration of SuperAdmin is disabled for system security.
              </p>
              <div className="pt-2">
                <Link href="/login">
                  <button
                    type="button"
                    className="w-full h-11 rounded-2xl bg-gradient-to-r from-[#1DD1A1] via-[#16C79A] to-[#0A8A64] hover:from-[#16C79A] hover:to-[#087352] text-white font-bold text-xs shadow-[0_10px_25px_-5px_rgba(22,199,154,0.45)] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <span>Proceed to Login Screen</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </button>
                </Link>
              </div>
            </div>
          ) : status?.needsSetup ? (
            <form onSubmit={handleSubmit} className="space-y-2 sm:space-y-2.5 relative z-10" autoComplete="off">
              {/* Row 1: Full Name & Username */}
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <div>
                  <label className={labelCls}>
                    SuperAdmin Full Name *
                  </label>
                  <div className="relative flex items-center">
                    <User className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      placeholder="e.g. Dr. Alex Johnson"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>
                    Username * (Login Identifier)
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="e.g. superadmin"
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Email & Phone */}
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <div>
                  <label className={labelCls}>
                    Email Address *
                  </label>
                  <div className="relative flex items-center">
                    <Mail className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="owner@dispensary.com"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>
                    Contact Phone (Optional)
                  </label>
                  <div className="relative flex items-center">
                    <Phone className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+1 (555) 000-0000"
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>

              {/* Row 3: Clinic / Hospital Name */}
              <div>
                <label className={labelCls}>
                  Primary Clinic / Hospital Name
                </label>
                <div className="relative flex items-center">
                  <Building2 className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                  <input
                    type="text"
                    value={formData.clinicName}
                    onChange={(e) => setFormData({ ...formData, clinicName: e.target.value })}
                    placeholder="Enter Clinic or Hospital Name"
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Optional Setup Token for Restricted Provisioning Environments */}
              {(status?.tokenRequired ?? true) && (
                <div>
                  <label className={labelCls}>
                    Setup Authorization Token *{' '}
                    {status?.setupConfigured === false ? (
                      <span className="text-[11px] text-amber-600 font-normal">(Not configured on server — set SETUP_SECRET)</span>
                    ) : (
                      <span className="text-[11px] text-[#087F8C] font-normal">(Required by Server Environment)</span>
                    )}
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="password"
                      required
                      value={formData.setupToken}
                      onChange={(e) => setFormData({ ...formData, setupToken: e.target.value })}
                      placeholder="Enter server provisioning secret token"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              {/* Row 4: Password & Confirm Password */}
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <div>
                  <label className={labelCls}>
                    SuperAdmin Password * <span className="text-[11px] text-slate-500 font-normal">(Min 8 chars)</span>
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="••••••••••••"
                      className={`${passwordInputBaseCls} border-[#D5E4EC] focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-400 hover:text-[#102746] cursor-pointer p-1"
                      title={showPassword ? 'Hide password' : 'Show password'}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-[6px]">
                    <label className="block text-[14px] font-medium leading-tight text-[#102746]">
                      Confirm Password *
                    </label>
                    {passwordsMatch && (
                      <span className="text-[11px] text-[#16C79A] font-semibold flex items-center gap-0.5">
                        <CheckCircle2 className="w-3 h-3" /> Match
                      </span>
                    )}
                    {passwordsMismatch && (
                      <span className="text-[11px] text-amber-600 font-semibold">
                        Mismatch
                      </span>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    <Lock className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      placeholder="••••••••••••"
                      className={`${passwordInputBaseCls} ${
                        passwordsMismatch
                          ? 'border-amber-400 focus:ring-amber-400/30 focus:border-amber-500'
                          : passwordsMatch
                          ? 'border-[#16C79A] focus:ring-[#16C79A]/30 focus:border-[#16C79A]'
                          : 'border-[#D5E4EC] focus:ring-[#087F8C]/25 focus:border-[#087F8C] focus:bg-white'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-400 hover:text-[#102746] cursor-pointer p-1"
                      title={showConfirmPassword ? 'Hide password' : 'Show password'}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Submit Button - Vibrant Fresh Green Gradient matching Reference */}
              <div className="pt-0.5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-9 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#1DD1A1] via-[#16C79A] to-[#0A8A64] hover:from-[#16C79A] hover:to-[#087352] text-white font-bold text-xs sm:text-sm shadow-[0_10px_25px_-5px_rgba(22,199,154,0.45)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <span>Initializing System...</span>
                  ) : (
                    <>
                      <span>Create Root SuperAdmin Account</span>
                      <ArrowRight className="w-4 h-4 ml-1" />
                    </>
                  )}
                </button>
              </div>

              <div className="pt-1 text-center">
                <p className="text-xs text-slate-600">
                  Already registered?{' '}
                  <Link href="/login" className="text-[#087F8C] hover:text-[#076F7B] hover:underline font-semibold">
                    Sign in to Account
                  </Link>
                </p>
              </div>
            </form>
          ) : (
            <div className="text-center py-6 text-slate-500 text-xs font-medium">
              Verifying system status...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
