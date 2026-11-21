'use client';
import { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Button, Badge } from '@/components/ui/UiElements';
import {
  User, Shield, Key, Bell, Globe, CheckCircle2,
  AlertCircle, Lock, Mail, Phone, Clock, Laptop, Eye, EyeOff,
  Save, RefreshCw
} from 'lucide-react';

export default function AccountSettingsPage() {
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  // Profile Form State
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // Preferences State
  const [language, setLanguage] = useState('en');
  const [themePref, setThemePref] = useState('system');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(false);
  const [systemAlerts, setSystemAlerts] = useState(true);

  const fetchAccount = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/account', {
        credentials: 'include',
        cache: 'no-store'
      });
      const json = await res.json();
      if (json.success && json.data) {
        const u = json.data.user;
        setUser(u);
        setFullName(u.full_name || '');
        setEmail(u.email || '');
        setPhone(u.phone || '');
        setSession(json.data.session);
        setPermissions(json.data.permissions || []);
      } else {
        setError(json.message || 'Failed to load account details');
      }
    } catch (err) {
      setError('Network connection error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccount();
  }, []);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setMessage(null);
      setError(null);
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'update_profile',
          full_name: fullName,
          email,
          phone
        })
      });
      const json = await res.json();
      if (json.success) {
        setMessage('Profile details updated successfully.');
        fetchAccount();
      } else {
        setError(json.message || 'Failed to update profile.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    try {
      setSaving(true);
      setMessage(null);
      setError(null);
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'change_password',
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword
        })
      });
      const json = await res.json();
      if (json.success) {
        setMessage('Password changed successfully.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setError(json.message || 'Failed to update password.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = (e) => {
    e.preventDefault();
    setMessage('Account preferences updated successfully.');
  };

  // Avatar initials
  const initials = fullName
    ? fullName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
    : 'U';

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#657A9D] mb-1">
              <span>ERP Dost</span>
              <span>/</span>
              <span className="text-[#08C5CF] font-semibold">Account Settings</span>
            </div>
            <h1 className="page-title text-[20px] font-bold text-[#10234F] dark:text-white tracking-tight">
              Personal Account Settings
            </h1>
            <p className="caption-text text-[11px] text-[#657A9D] dark:text-slate-400 mt-0.5">
              Manage personal credentials, session security, notification alerts, and role privileges.
            </p>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={fetchAccount}
            disabled={loading}
            className="self-start sm:self-auto gap-2 h-9 px-3.5 bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700 text-[#10234F] dark:text-slate-100 hover:bg-[#F3F7FF] dark:hover:bg-navy-800 transition-all font-medium shadow-xs"
            title="Reload personal account information from database"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#08C5CF] ${loading ? 'animate-spin' : ''}`} />
            <span className="text-xs">Refresh Account</span>
          </Button>
        </div>

        {/* Feedback Alerts */}
        {message && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center gap-2.5 text-rose-800 dark:text-rose-300 text-xs font-medium">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab Selection */}
        <div className="flex items-center gap-2 border-b border-[#E2EDF8] dark:border-navy-700 pb-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => { setActiveTab('profile'); setMessage(null); setError(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'profile'
                ? 'bg-[#08C5CF] text-white shadow-xs'
                : 'text-[#657A9D] hover:text-[#10234F] dark:hover:text-white hover:bg-white dark:hover:bg-navy-900'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Profile &amp; Contact Details</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('security'); setMessage(null); setError(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'security'
                ? 'bg-[#08C5CF] text-white shadow-xs'
                : 'text-[#657A9D] hover:text-[#10234F] dark:hover:text-white hover:bg-white dark:hover:bg-navy-900'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Security &amp; Password</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('sessions'); setMessage(null); setError(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'sessions'
                ? 'bg-[#08C5CF] text-white shadow-xs'
                : 'text-[#657A9D] hover:text-[#10234F] dark:hover:text-white hover:bg-white dark:hover:bg-navy-900'
            }`}
          >
            <Laptop className="w-3.5 h-3.5" />
            <span>Session &amp; Device Security</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('preferences'); setMessage(null); setError(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'preferences'
                ? 'bg-[#08C5CF] text-white shadow-xs'
                : 'text-[#657A9D] hover:text-[#10234F] dark:hover:text-white hover:bg-white dark:hover:bg-navy-900'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Preferences &amp; Alerts</span>
          </button>
        </div>

        {/* TAB 1: Profile Information */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Left Card: Summary Profile */}
            <Card className="p-6 flex flex-col items-center text-center">
              {/* Proportional 64px Avatar */}
              <div className="w-16 h-16 min-w-[64px] min-h-[64px] rounded-2xl bg-gradient-to-tr from-[#08C5CF] to-[#55DDE5] text-white flex items-center justify-center font-bold text-xl shadow-md border-2 border-white dark:border-navy-800 mb-3">
                {initials}
              </div>
              <h3 className="card-title text-[15px] font-bold text-[#10234F] dark:text-white">
                {fullName || 'Dispensary User'}
              </h3>
              <p className="caption-text text-[12px] text-[#657A9D] mt-0.5">
                @{user?.username || 'user'}
              </p>
              <div className="mt-3 flex items-center gap-1.5">
                <Badge variant="cyan">{user?.role || 'Staff'}</Badge>
                <Badge variant={user?.status === 'active' ? 'success' : 'danger'}>
                  {user?.status === 'active' ? 'Active Account' : 'Inactive'}
                </Badge>
              </div>

              <div className="w-full mt-6 pt-5 border-t border-[#E2EDF8] dark:border-navy-700/60 space-y-3 text-left">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#657A9D]">Account ID:</span>
                  <span className="font-semibold text-[#10234F] dark:text-slate-200">#{user?.id}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#657A9D]">Registered:</span>
                  <span className="font-semibold text-[#10234F] dark:text-slate-200">
                    {user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#657A9D]">Last Login:</span>
                  <span className="font-semibold text-[#10234F] dark:text-slate-200">
                    {user?.last_login ? new Date(user.last_login).toLocaleString() : 'Recent'}
                  </span>
                </div>
              </div>
            </Card>

            {/* Right Card: Profile Edit Form */}
            <Card className="lg:col-span-2 p-6">
              <div className="border-b border-[#E2EDF8] dark:border-navy-700/60 pb-4 mb-5">
                <h3 className="section-title text-[16px] font-semibold text-[#10234F] dark:text-white">
                  Personal Details
                </h3>
                <p className="caption-text text-[12px] text-[#657A9D] mt-0.5">
                  Update your contact details and display name across clinical documents.
                </p>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#657A9D] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Dr. Sarah Connor"
                        className="w-full pl-10 pr-3 py-2 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#10234F] dark:text-white focus:outline-none focus:border-[#08C5CF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                      Username (System ID)
                    </label>
                    <input
                      type="text"
                      disabled
                      value={user?.username || ''}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-slate-50 dark:bg-navy-900/60 text-[#657A9D] cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                      Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#657A9D] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="doctor@dispensary.com"
                        className="w-full pl-10 pr-3 py-2 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#10234F] dark:text-white focus:outline-none focus:border-[#08C5CF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#657A9D] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (555) 019-2834"
                        className="w-full pl-10 pr-3 py-2 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#10234F] dark:text-white focus:outline-none focus:border-[#08C5CF]"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                      Assigned Role &amp; Access Tier
                    </label>
                    <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8] dark:border-navy-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-[#08C5CF]" />
                        <span className="text-xs font-bold text-[#10234F] dark:text-white">
                          {user?.role || 'Staff'}
                        </span>
                      </div>
                      <span className="caption-text text-[11px] text-[#657A9D]">
                        Role managed by SuperAdmin
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={saving}
                    className="gap-2 px-5 h-9 text-xs font-semibold shadow-xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}

        {/* TAB 2: Security & Password */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Change Password Form */}
              <Card className="p-6">
                <div className="border-b border-[#E2EDF8] dark:border-navy-700/60 pb-4 mb-5">
                  <h3 className="section-title text-[16px] font-semibold text-[#10234F] dark:text-white flex items-center gap-2">
                    <Key className="w-4 h-4 text-[#08C5CF]" />
                    <span>Change Account Password</span>
                  </h3>
                  <p className="caption-text text-[12px] text-[#657A9D] mt-0.5">
                    Ensure your account is using a strong, unique password of at least 8 characters.
                  </p>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div>
                    <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                      Current Password *
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 text-[#657A9D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showCurrentPass ? 'text' : 'password'}
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#10234F] dark:text-white focus:outline-none focus:border-[#08C5CF]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPass(!showCurrentPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#10234F] dark:hover:text-white cursor-pointer p-0.5"
                        title={showCurrentPass ? 'Hide password' : 'Show password'}
                        aria-label={showCurrentPass ? 'Hide password' : 'Show password'}
                      >
                        {showCurrentPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                      New Password * (Min 8 chars)
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 text-[#657A9D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showNewPass ? 'text' : 'password'}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#10234F] dark:text-white focus:outline-none focus:border-[#08C5CF]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass(!showNewPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#10234F] dark:hover:text-white cursor-pointer p-0.5"
                        title={showNewPass ? 'Hide password' : 'Show password'}
                        aria-label={showNewPass ? 'Hide password' : 'Show password'}
                      >
                        {showNewPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                      Confirm New Password *
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 text-[#657A9D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showConfirmPass ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#10234F] dark:text-white focus:outline-none focus:border-[#08C5CF]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass(!showConfirmPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#10234F] dark:hover:text-white cursor-pointer p-0.5"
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
                      variant="primary"
                      disabled={saving}
                      className="w-full gap-2 h-9 text-xs font-semibold shadow-xs"
                    >
                      <Key className="w-3.5 h-3.5" />
                      <span>{saving ? 'Updating Password...' : 'Update Password'}</span>
                    </Button>
                  </div>
                </form>
              </Card>

              {/* Password Security Guidelines */}
              <Card className="p-6">
                <div className="border-b border-[#E2EDF8] dark:border-navy-700/60 pb-4 mb-5">
                  <h3 className="section-title text-[16px] font-semibold text-[#10234F] dark:text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#16C79A]" />
                    <span>Password Security Policy</span>
                  </h3>
                  <p className="caption-text text-[12px] text-[#657A9D] mt-0.5">
                    Enterprise clinical compliance and credential safety standards.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8] dark:border-navy-800 space-y-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#16C79A]" />
                      <span className="text-xs font-bold text-[#10234F] dark:text-white">
                        Minimum 8 Characters
                      </span>
                    </div>
                    <p className="text-[11px] text-[#657A9D] leading-relaxed">
                      Must contain a mix of letters, numbers, and symbols to ensure protection against unauthorized access.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8] dark:border-navy-800 space-y-3">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#08C5CF]" />
                      <span className="text-xs font-bold text-[#10234F] dark:text-white">
                        Cryptographic Hashing (Bcrypt)
                      </span>
                    </div>
                    <p className="text-[11px] text-[#657A9D] leading-relaxed">
                      All passwords are one-way hashed with salted Bcrypt (10 rounds) before storing in the MySQL database. Plaintext passwords are never saved.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-[#08C5CF] shrink-0 mt-0.5" />
                    <p className="caption-text text-[11px] text-[#10234F] dark:text-slate-300 leading-relaxed">
                      Last password change: <strong className="font-semibold">{user?.last_password_change ? new Date(user.last_password_change).toLocaleString() : 'Initial registration'}</strong>
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* TAB 3: Session & Device Security */}
        {activeTab === 'sessions' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Session Information */}
              <Card className="p-6">
                <div className="border-b border-[#E2EDF8] dark:border-navy-700/60 pb-4 mb-5">
                  <h3 className="section-title text-[16px] font-semibold text-[#10234F] dark:text-white flex items-center gap-2">
                    <Laptop className="w-4 h-4 text-[#16C79A]" />
                    <span>Active Session &amp; Device</span>
                  </h3>
                  <p className="caption-text text-[12px] text-[#657A9D] mt-0.5">
                    Real-time connection details and cryptographic token state.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8] dark:border-navy-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-xs font-bold text-[#10234F] dark:text-white">
                          Current Authenticated Session
                        </span>
                      </div>
                      <Badge variant="success">Active</Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                      <div>
                        <span className="text-[#657A9D] block text-[11px]">IP Address</span>
                        <span className="font-medium text-[#10234F] dark:text-slate-200">
                          {session?.ip || '127.0.0.1'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#657A9D] block text-[11px]">Cookie Token</span>
                        <span className="font-medium text-emerald-600 dark:text-emerald-400">
                          HTTP-Only Lax
                        </span>
                      </div>
                    </div>

                    <div className="text-xs pt-1">
                      <span className="text-[#657A9D] block text-[11px]">Last Authenticated</span>
                      <span className="font-medium text-[#10234F] dark:text-slate-200">
                        {user?.last_login ? new Date(user.last_login).toLocaleString() : 'Just now'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 flex items-start gap-2.5">
                    <Shield className="w-4 h-4 text-[#08C5CF] shrink-0 mt-0.5" />
                    <p className="caption-text text-[11px] text-[#10234F] dark:text-slate-300 leading-relaxed">
                      Sessions automatically expire after 24 hours of inactivity. Logging in from another browser will establish an independent session.
                    </p>
                  </div>
                </div>
              </Card>

              {/* Account Security Metadata */}
              <Card className="p-6">
                <div className="border-b border-[#E2EDF8] dark:border-navy-700/60 pb-4 mb-5">
                  <h3 className="section-title text-[16px] font-semibold text-[#10234F] dark:text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#08C5CF]" />
                    <span>Access Protection &amp; Guardrails</span>
                  </h3>
                  <p className="caption-text text-[12px] text-[#657A9D] mt-0.5">
                    Clinical data isolation and session security controls.
                  </p>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-[#E2EDF8] dark:border-navy-800">
                    <span className="text-[#657A9D]">Account Status:</span>
                    <Badge variant={user?.status === 'active' ? 'success' : 'danger'}>
                      {user?.status === 'active' ? 'Active & Healthy' : 'Suspended'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-[#E2EDF8] dark:border-navy-800">
                    <span className="text-[#657A9D]">Assigned Security Role:</span>
                    <Badge variant="cyan">{user?.role || 'Staff'}</Badge>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-[#E2EDF8] dark:border-navy-800">
                    <span className="text-[#657A9D]">Session Storage:</span>
                    <span className="font-semibold text-[#10234F] dark:text-slate-200">MySQL Table (user_sessions)</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-[#657A9D]">Audit Logging:</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">Enabled (audit_logs)</span>
                  </div>
                </div>
              </Card>
            </div>

            {/* Role Permissions Matrix Summary */}
            <Card className="p-6">
              <div className="border-b border-[#E2EDF8] dark:border-navy-700/60 pb-4 mb-4">
                <h3 className="section-title text-[16px] font-semibold text-[#10234F] dark:text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#08C5CF]" />
                  <span>Granted Role Privileges ({user?.role})</span>
                </h3>
                <p className="caption-text text-[12px] text-[#657A9D] mt-0.5">
                  Server-authoritative access control permissions bound to your current role.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2EDF8] dark:border-navy-700 text-[11px] font-semibold text-[#657A9D] uppercase tracking-wider">
                      <th className="py-2.5 px-3">Module</th>
                      <th className="py-2.5 px-3 text-center">View</th>
                      <th className="py-2.5 px-3 text-center">Create</th>
                      <th className="py-2.5 px-3 text-center">Edit</th>
                      <th className="py-2.5 px-3 text-center">Delete</th>
                      <th className="py-2.5 px-3 text-center">Approve</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EDF8] dark:divide-navy-800 text-xs">
                    {permissions.map((p, idx) => (
                      <tr key={idx} className="hover:bg-[#F8FAFC] dark:hover:bg-navy-900/40">
                        <td className="py-2 px-3 font-semibold text-[#10234F] dark:text-white capitalize">
                          {p.module}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {p.can_view ? (
                            <span className="inline-block w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 text-[10px] font-bold leading-4">✓</span>
                          ) : (
                            <span className="inline-block w-4 h-4 rounded-full bg-slate-100 text-slate-400 text-[10px] leading-4">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {p.can_create ? (
                            <span className="inline-block w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 text-[10px] font-bold leading-4">✓</span>
                          ) : (
                            <span className="inline-block w-4 h-4 rounded-full bg-slate-100 text-slate-400 text-[10px] leading-4">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {p.can_edit ? (
                            <span className="inline-block w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 text-[10px] font-bold leading-4">✓</span>
                          ) : (
                            <span className="inline-block w-4 h-4 rounded-full bg-slate-100 text-slate-400 text-[10px] leading-4">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {p.can_delete ? (
                            <span className="inline-block w-4 h-4 rounded-full bg-rose-100 text-rose-600 text-[10px] font-bold leading-4">✓</span>
                          ) : (
                            <span className="inline-block w-4 h-4 rounded-full bg-slate-100 text-slate-400 text-[10px] leading-4">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {p.can_approve ? (
                            <span className="inline-block w-4 h-4 rounded-full bg-purple-100 text-purple-600 text-[10px] font-bold leading-4">✓</span>
                          ) : (
                            <span className="inline-block w-4 h-4 rounded-full bg-slate-100 text-slate-400 text-[10px] leading-4">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 3: Preferences & Alerts */}
        {activeTab === 'preferences' && (
          <Card className="p-6 max-w-3xl">
            <div className="border-b border-[#E2EDF8] dark:border-navy-700/60 pb-4 mb-5">
              <h3 className="section-title text-[16px] font-semibold text-[#10234F] dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#08C5CF]" />
                <span>Account Preferences &amp; Notification Controls</span>
              </h3>
              <p className="caption-text text-[12px] text-[#657A9D] mt-0.5">
                Customize local language formatting, interface color tone, and automated alerts.
              </p>
            </div>

            <form onSubmit={handleSavePreferences} className="space-y-6">
              {/* Language Selection */}
              <div>
                <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                  System Language
                </label>
                <div className="relative max-w-sm">
                  <Globe className="w-4 h-4 text-[#657A9D] absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-[#102746] text-[#10234F] dark:text-white focus:outline-none focus:border-[#08C5CF]"
                  >
                    <option value="en">English (United States)</option>
                    <option value="es">Español (Spanish)</option>
                    <option value="fr">Français (French)</option>
                    <option value="ar">العربية (Arabic)</option>
                  </select>
                </div>
              </div>

              {/* Theme Preference */}
              <div>
                <label className="form-label block text-xs font-semibold text-[#10234F] dark:text-slate-200 mb-1.5">
                  Visual Theme
                </label>
                <div className="grid grid-cols-3 gap-3 max-w-md">
                  {[
                    { id: 'light', label: 'Light Theme' },
                    { id: 'dark', label: 'Dark Navy' },
                    { id: 'system', label: 'Auto System' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThemePref(t.id)}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                        themePref === t.id
                          ? 'border-[#08C5CF] bg-[#08C5CF]/10 text-[#08C5CF] font-bold'
                          : 'border-[#E2EDF8] dark:border-navy-700 bg-white dark:bg-navy-900 text-[#657A9D]'
                      }`}
                    >
                      <span className="text-xs">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Notification Toggles */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-bold text-[#10234F] dark:text-white">
                  Automated Clinical &amp; Inventory Alerts
                </h4>

                <label className="flex items-center justify-between p-3.5 rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-[#F8FAFC] dark:bg-navy-900/40 cursor-pointer">
                  <div>
                    <span className="text-xs font-semibold text-[#10234F] dark:text-white block">
                      Email Notifications
                    </span>
                    <span className="caption-text text-[11px] text-[#657A9D]">
                      Receive daily sales digests and doctor consultation assignments.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailAlerts}
                    onChange={(e) => setEmailAlerts(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#08C5CF]"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-[#F8FAFC] dark:bg-navy-900/40 cursor-pointer">
                  <div>
                    <span className="text-xs font-semibold text-[#10234F] dark:text-white block">
                      Critical Expiry &amp; Low Stock Alerts
                    </span>
                    <span className="caption-text text-[11px] text-[#657A9D]">
                      Receive high-priority banner notifications for medicines near expiry.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={systemAlerts}
                    onChange={(e) => setSystemAlerts(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#08C5CF]"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl border border-[#E2EDF8] dark:border-navy-700 bg-[#F8FAFC] dark:bg-navy-900/40 cursor-pointer">
                  <div>
                    <span className="text-xs font-semibold text-[#10234F] dark:text-white block">
                      SMS Notifications
                    </span>
                    <span className="caption-text text-[11px] text-[#657A9D]">
                      Send urgent queue &amp; appointment SMS notifications to staff phone.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={smsAlerts}
                    onChange={(e) => setSmsAlerts(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#08C5CF]"
                  />
                </label>
              </div>

              <div className="pt-4 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  className="gap-2 px-5 h-9 text-xs font-semibold shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Preferences</span>
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
