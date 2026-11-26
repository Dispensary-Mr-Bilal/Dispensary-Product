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
    setupToken: '',
  });

  useEffect(() => {
    async function checkSetup() {
      try {
        const res = await fetch('/api/setup', { cache: 'no-store' });
        const json = await res.json();
        if (json.success) {
          const isPreview = typeof window !== 'undefined' && window.location.search.includes('preview');
          if (isPreview) {
            setStatus({ needsSetup: true, hasSuperAdmin: false });
          } else {
            setStatus(json.data);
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
      className="min-h-screen w-full flex flex-col justify-center items-center px-3 sm:px-6 relative overflow-hidden select-none bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/img/back.jpeg')" }}
    >
      <div className="w-full max-w-xl sm:max-w-2xl mx-auto relative z-10 flex flex-col items-center my-auto">
        {/* Exact Reference Setup Card with Gradient, Rounded Corners, Top-Left Accent & Glow */}
        <div className="w-full relative overflow-hidden rounded-[32px] sm:rounded-[36px] bg-gradient-to-b from-white via-[#F8FCFD] to-[#EDF6FA] p-7 sm:p-9 shadow-[0_25px_60px_-15px_rgba(8,127,140,0.35),0_0_35px_rgba(255,255,255,0.8)] border-2 border-white/90 backdrop-blur-xs">
          {/* Top-Left Lime-to-Fresh-Green Curved Accent Swoosh matching Reference */}
          <div className="absolute top-0 left-0 w-28 h-28 pointer-events-none select-none overflow-hidden">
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
          <div className="flex justify-center mb-6 relative z-10">
            <Image
              src="/img/logo.png"
              alt="DMS Dispensary Management System"
              width={280}
              height={95}
              className="h-16 sm:h-18 w-auto max-w-[250px] sm:max-w-[280px] object-contain"
              priority
            />
          </div>

          {error && (
            <div className="mb-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2 relative z-10">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="mb-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2 relative z-10">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {error ? (
            <div className="text-center py-6 space-y-3 relative z-10">
              <div className="w-10 h-10 rounded-full bg-rose-100 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#102746]">Database Service Notice</h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
                {error}
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-3 py-1.5 rounded-lg bg-[#087F8C] text-white font-bold text-xs hover:bg-[#076F7B] transition-colors"
                >
                  Retry Connection
                </button>
                <Link
                  href="/login"
                  className="px-3 py-1.5 rounded-lg bg-slate-100 text-[#102746] font-semibold text-xs hover:bg-slate-200 transition-colors"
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
            <form onSubmit={handleSubmit} className="space-y-3 text-xs relative z-10" autoComplete="off">
              {/* Row 1: Full Name & Username */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#102746] mb-1">
                    SuperAdmin Full Name *
                  </label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      placeholder="e.g. Dr. Alex Johnson"
                      className="w-full pl-9 pr-3 h-9.5 bg-white/95 border border-[#D5E4EC] rounded-xl text-[#102746] placeholder-[#94A3B8] text-xs shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#102746] mb-1">
                    Username * (Login Identifier)
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="e.g. superadmin"
                      className="w-full pl-9 pr-3 h-9.5 bg-white/95 border border-[#D5E4EC] rounded-xl text-[#102746] placeholder-[#94A3B8] text-xs shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#102746] mb-1">
                    Email Address *
                  </label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="owner@dispensary.com"
                      className="w-full pl-9 pr-3 h-9.5 bg-white/95 border border-[#D5E4EC] rounded-xl text-[#102746] placeholder-[#94A3B8] text-xs shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#102746] mb-1">
                    Contact Phone (Optional)
                  </label>
                  <div className="relative flex items-center">
                    <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+1 (555) 000-0000"
                      className="w-full pl-9 pr-3 h-9.5 bg-white/95 border border-[#D5E4EC] rounded-xl text-[#102746] placeholder-[#94A3B8] text-xs shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Row 3: Clinic / Hospital Name */}
              <div>
                <label className="block text-[11px] font-semibold text-[#102746] mb-1">
                  Primary Clinic / Hospital Name
                </label>
                <div className="relative flex items-center">
                  <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                  <input
                    type="text"
                    value={formData.clinicName}
                    onChange={(e) => setFormData({ ...formData, clinicName: e.target.value })}
                    placeholder="Enter Clinic or Hospital Name"
                    className="w-full pl-9 pr-3 h-9.5 bg-white/95 border border-[#D5E4EC] rounded-xl text-[#102746] placeholder-[#94A3B8] text-xs shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all"
                  />
                </div>
              </div>

              {/* Optional Setup Token for Restricted Provisioning Environments */}
              {status?.tokenRequired && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#102746] mb-1">
                    Setup Authorization Token * <span className="text-[9px] text-[#087F8C] font-normal">(Required by Server Environment)</span>
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type="password"
                      required
                      value={formData.setupToken}
                      onChange={(e) => setFormData({ ...formData, setupToken: e.target.value })}
                      placeholder="Enter server provisioning secret token"
                      className="w-full pl-9 pr-3 h-9.5 bg-white/95 border border-[#D5E4EC] rounded-xl text-[#102746] placeholder-[#94A3B8] text-xs shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all"
                    />
                  </div>
                </div>
              )}

              {/* Row 4: Password & Confirm Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#102746] mb-1">
                    SuperAdmin Password * <span className="text-[9px] text-slate-500 font-normal">(Min 8 chars)</span>
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="••••••••••••"
                      className="w-full pl-9 pr-9 h-9.5 bg-white/95 border border-[#D5E4EC] rounded-xl text-[#102746] placeholder-[#94A3B8] text-xs shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] focus:bg-white transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#102746] cursor-pointer p-0.5"
                      title={showPassword ? 'Hide password' : 'Show password'}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-semibold text-[#102746]">
                      Confirm Password *
                    </label>
                    {passwordsMatch && (
                      <span className="text-[10px] text-[#16C79A] font-semibold flex items-center gap-0.5">
                        <CheckCircle2 className="w-3 h-3" /> Match
                      </span>
                    )}
                    {passwordsMismatch && (
                      <span className="text-[10px] text-amber-600 font-semibold">
                        Mismatch
                      </span>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#087F8C] pointer-events-none" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      placeholder="••••••••••••"
                      className={`w-full pl-9 pr-9 h-9.5 bg-white/95 border rounded-xl text-[#102746] placeholder-[#94A3B8] text-xs shadow-[0_2px_4px_rgba(16,39,70,0.03)] focus:outline-none focus:ring-2 transition-all ${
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
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#102746] cursor-pointer p-0.5"
                      title={showConfirmPassword ? 'Hide password' : 'Show password'}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Submit Button - Vibrant Fresh Green Gradient matching Reference */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11.5 sm:h-12 rounded-2xl bg-gradient-to-r from-[#1DD1A1] via-[#16C79A] to-[#0A8A64] hover:from-[#16C79A] hover:to-[#087352] text-white font-bold text-xs sm:text-sm shadow-[0_10px_25px_-5px_rgba(22,199,154,0.45)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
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
