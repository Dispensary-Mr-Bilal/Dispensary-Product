'use client';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useBranchContext } from '@/components/layout/AppLayout';
import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Menu, Search, Moon, Sun, Bell, ChevronDown, Calendar as CalendarIcon,
  CheckCircle2, AlertTriangle, X, User, Settings, LogOut, Shield, Maximize2, Minimize2
} from 'lucide-react';

export function Navbar({ user, onToggleSidebar, isSidebarCollapsed }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { branches, activeBranchId, isAllBranches, canViewAll, activeBranch, switchBranch } = useBranchContext();
  const [mounted, setMounted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [branchOpen, setBranchOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState('EN');
  const [alerts, setAlerts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef(null);
  const profileRef = useRef(null);
  const notifRef = useRef(null);
  const branchRef = useRef(null);
  const langRef = useRef(null);

  useEffect(() => setMounted(true), []);

  // Synchronize native browser Fullscreen state (handles Escape key & browser exit controls)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const supported = Boolean(
      document.fullscreenEnabled ||
      document.webkitFullscreenEnabled ||
      document.documentElement?.requestFullscreen ||
      document.documentElement?.webkitRequestFullscreen
    );
    setCanFullscreen(supported);

    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    };

    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (typeof document === 'undefined') return;
      const activeEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (activeEl) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      } else {
        const root = document.documentElement;
        if (root.requestFullscreen) await root.requestFullscreen();
        else if (root.webkitRequestFullscreen) await root.webkitRequestFullscreen();
      }
    } catch {
      // Gracefully ignore rejected or blocked fullscreen transitions
    }
  };

  // Global Ctrl + K shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setNotificationsOpen(false);
        setBranchOpen(false);
        setLangOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
      if (branchRef.current && !branchRef.current.contains(e.target)) {
        setBranchOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard');
      const json = await res.json();
      if (json.success && json.data) {
        const list = [];
        if (json.data.lowStockAlerts?.length > 0) {
          list.push({
            id: 'stock',
            title: `${json.data.lowStockAlerts.length} Medicines Low in Stock`,
            desc: 'Items below minimum reorder threshold.',
            urgent: true,
          });
        }
        if (json.data.expiryAlerts?.length > 0) {
          list.push({
            id: 'expiry',
            title: `${json.data.expiryAlerts.length} Batches Expiring Soon`,
            desc: 'Batches reaching expiry within 90 days.',
            urgent: true,
          });
        }
        if (json.data.todayQueues?.some(q => q.status === 'waiting')) {
          const waitCount = json.data.todayQueues.filter(q => q.status === 'waiting').length;
          list.push({
            id: 'queue',
            title: `${waitCount} Patients in Waiting Queue`,
            desc: 'Tokens awaiting consultation.',
            urgent: false,
          });
        }
        setAlerts(list);
      }
    } catch {
      // Ignore background notification fetch errors
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchAlerts();
    }
  }, [fetchAlerts, user, activeBranchId]);

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const q = searchQuery.toLowerCase();
    if (q.includes('patient')) router.push('/patients');
    else if (q.includes('doctor')) router.push('/doctors');
    else if (q.includes('bill') || q.includes('invoice')) router.push('/billing');
    else if (q.includes('med') || q.includes('stock') || q.includes('pharmacy')) router.push('/pharmacy');
    else if (q.includes('lab') || q.includes('test')) router.push('/laboratory');
    else if (q.includes('report')) router.push('/reports');
    else router.push(`/patients?search=${encodeURIComponent(searchQuery)}`);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  return (
    <header
      className={`fixed top-0 right-0 z-20 h-[66px] bg-white dark:bg-[#102746] border-b border-[#E2EDF8] dark:border-[#1E3A63] px-4 sm:px-6 flex items-center justify-between transition-[left,width] duration-300 ease-in-out no-print ${
        isSidebarCollapsed
          ? 'left-0 lg:left-[72px] w-full lg:w-[calc(100%-72px)]'
          : 'left-0 lg:left-[256px] w-full lg:w-[calc(100%-256px)]'
      }`}
    >
      {/* Left: Clean Hamburger Button & Compact Search Bar */}
      <div className="flex items-center gap-3 shrink-0 flex-1 max-w-sm sm:max-w-md">
        {/* Hamburger Menu Button */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className="w-10 h-10 rounded-xl flex items-center justify-center bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-[#1E3A63] text-[#102746] dark:text-slate-200 hover:bg-[#EAF3FF] dark:hover:bg-navy-800 hover:border-[#087F8C]/50 transition-all shrink-0 cursor-pointer outline-none focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 shadow-none"
          title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5 text-[#102746] dark:text-slate-200" />
        </button>

        {/* Search Bar — Professional height matching topbar controls */}
        <div className="flex-1 min-w-0 max-w-[340px] sm:max-w-[380px]">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <Search className="w-4 h-4 text-[#657A9D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patients, doctors, medicines, bills... (Ctrl + K)"
              className="w-full pl-10 pr-8 h-10 bg-[#F8FAFC] dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-xs text-[#102746] dark:text-slate-100 placeholder-[#657A9D]/70 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>
      </div>

      {/* Right Controls: Date, Dark/Light, Notifications, Branch, Language, Profile */}
      <div className="flex items-center gap-2 sm:gap-2.5 ml-3 shrink-0">
        {/* Date Selector Pill */}
        <div className="hidden xl:flex items-center gap-2 h-9 px-3 rounded-xl bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700/80 text-[12px] font-medium text-[#102746] dark:text-slate-200 shadow-none cursor-default select-none">
          <CalendarIcon className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>{formattedDate}</span>
          <ChevronDown className="w-3 h-3 text-slate-400 ml-0.5" />
        </div>

        {/* Global Full-Screen Control */}
        {mounted && canFullscreen && (
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="w-9 h-9 rounded-xl bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700/80 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#087F8C] hover:bg-[#EAF3FF] dark:hover:bg-navy-800 transition-all cursor-pointer outline-none focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30"
            title={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
            aria-label={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
            aria-pressed={isFullscreen}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-[#087F8C]" />
            ) : (
              <Maximize2 className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            )}
          </button>
        )}

        {/* Dark/Light Theme Switcher Button */}
        {mounted && (
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="w-9 h-9 rounded-xl bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700/80 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#087F8C] hover:bg-[#EAF3FF] dark:hover:bg-navy-800 transition-all cursor-pointer outline-none focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>
        )}

        {/* Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="w-9 h-9 rounded-xl bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700/80 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#087F8C] hover:bg-[#EAF3FF] dark:hover:bg-navy-800 transition-all cursor-pointer outline-none focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 relative"
            title="System Notifications"
          >
            <Bell className="w-4 h-4" />
            {alerts.length > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FF8178] ring-2 ring-white dark:ring-[#102746]" />
            )}
          </button>

          {/* Notifications Popover */}
          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700 rounded-2xl shadow-xl z-50 p-3.5 text-xs space-y-2.5">
              <div className="flex justify-between items-center border-b border-slate-100 dark:border-navy-800 pb-2">
                <span className="font-bold text-[#102746] dark:text-white text-xs">Notifications</span>
                <span className="text-[10px] bg-[#087F8C]/15 text-[#087F8C] font-bold px-2 py-0.5 rounded-full">
                  {alerts.length} New
                </span>
              </div>
              {alerts.length === 0 ? (
                <div className="py-4 text-center text-slate-400 flex flex-col items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5 text-[#16C79A]" />
                  <span className="text-[11px]">All systems operating normally</span>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {alerts.map((al) => (
                    <div
                      key={al.id}
                      className="p-2.5 rounded-xl bg-[#EAF3FF]/50 dark:bg-navy-900/60 border border-[#EAF3FF] dark:border-navy-800 flex items-start gap-2"
                    >
                      <AlertTriangle className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${al.urgent ? 'text-[#FF8178]' : 'text-amber-500'}`} />
                      <div>
                        <p className="font-semibold text-[#102746] dark:text-white leading-tight text-xs">{al.title}</p>
                        <p className="text-[10px] text-[#657A9D] dark:text-slate-400 mt-0.5">{al.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Branch Selector Pill — Database-Backed Multi-Branch Context */}
        <div className="relative hidden md:block" ref={branchRef}>
          <button
            type="button"
            onClick={() => setBranchOpen(!branchOpen)}
            aria-label="Select active dispensary branch"
            className="w-[164px] flex items-center justify-between h-9 px-3 rounded-xl bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700/80 text-xs shadow-none cursor-pointer outline-none focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30"
          >
            <div className="text-left leading-tight truncate">
              <span className="block text-[9px] text-[#657A9D] font-medium leading-none">
                {isAllBranches ? 'Consolidated View' : 'Active Branch'}
              </span>
              <span className="block text-[12px] font-semibold text-[#102746] dark:text-slate-200 truncate leading-tight mt-0.5">
                {isAllBranches ? 'All Branches' : (activeBranch?.name || user?.branchName || 'Main Branch')}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
          </button>
          {branchOpen && (
            <div className="absolute right-0 mt-1.5 w-56 bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700 rounded-xl shadow-lg z-50 p-1 text-xs max-h-72 overflow-y-auto">
              {canViewAll && (
                <button
                  key="ALL"
                  type="button"
                  onClick={() => { switchBranch('ALL'); setBranchOpen(false); }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors flex items-center justify-between ${
                    isAllBranches
                      ? 'bg-[#087F8C]/15 text-[#087F8C] font-bold'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800'
                  }`}
                >
                  <span>All Branches (Consolidated)</span>
                  <span className="text-[10px] font-mono opacity-75">ALL</span>
                </button>
              )}
              {branches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => { switchBranch(b.id); setBranchOpen(false); }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors flex items-center justify-between gap-2 ${
                    !isAllBranches && Number(activeBranchId) === Number(b.id)
                      ? 'bg-[#087F8C]/15 text-[#087F8C] font-bold'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800'
                  }`}
                >
                  <span className="truncate">{b.name}</span>
                  <span className={`text-[10px] font-mono shrink-0 ${b.status !== 'active' ? 'text-rose-500' : 'opacity-70'}`}>
                    {b.status !== 'active' ? 'Inactive' : b.code}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Language Selector Pill — Exactly 80px */}
        <div className="relative hidden sm:block" ref={langRef}>
          <button
            type="button"
            onClick={() => setLangOpen(!langOpen)}
            className="w-[80px] flex items-center justify-between h-9 px-3 rounded-xl bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700/80 text-[12px] font-semibold text-[#102746] dark:text-slate-200 shadow-none cursor-pointer outline-none focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30"
          >
            <span>{selectedLang}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>
          {langOpen && (
            <div className="absolute right-0 mt-1.5 w-28 bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700 rounded-xl shadow-lg z-50 p-1 text-xs">
              {[
                { code: 'EN', name: 'English' },
                { code: 'ES', name: 'Español' },
                { code: 'FR', name: 'Français' },
                { code: 'AR', name: 'العربية' }
              ].map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => { setSelectedLang(l.code); setLangOpen(false); }}
                  className={`w-full text-left px-2 py-1 rounded-lg transition-colors ${
                    selectedLang === l.code
                      ? 'bg-[#087F8C]/15 text-[#087F8C] font-bold'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800'
                  }`}
                >
                  {l.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* User Profile with Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-[#F3F7FF] dark:hover:bg-[#102746] transition-colors cursor-pointer outline-none focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30"
          >
            {/* Circular Gradient Avatar (40px standard) */}
            <div className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-[#087F8C] flex items-center justify-center text-white font-black text-xs shadow-sm shrink-0 select-none">
              {(user?.fullName || user?.username || 'A')[0].toUpperCase()}
            </div>
            {/* Admin Name & Role */}
            <div className="text-left hidden lg:block leading-tight pr-1">
              <span className="block text-[12px] font-bold text-[#102746] dark:text-white leading-tight">
                {user?.fullName || user?.username || 'admin'}
              </span>
              <span className="block text-[10.5px] text-[#16C79A] font-semibold leading-tight capitalize">
                {user?.role || 'SuperAdmin'}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden lg:block" />
          </button>

          {/* Profile Dropdown Menu */}
          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#102746] border border-[#E2EDF8] dark:border-navy-700 rounded-2xl shadow-xl z-50 p-1.5 text-xs">
              <div className="px-3 py-2 border-b border-slate-100 dark:border-navy-800 mb-1">
                <p className="font-bold text-[#102746] dark:text-white text-xs">{user?.fullName || user?.username || 'admin'}</p>
                <p className="text-[10px] text-[#16C79A] font-semibold capitalize">{user?.role || 'SuperAdmin'}</p>
              </div>
              <button
                type="button"
                onClick={() => { setProfileOpen(false); router.push('/settings'); }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-[#F3F7FF] dark:hover:bg-navy-800 transition-colors cursor-pointer text-[12px]"
              >
                <Settings className="w-4 h-4 text-[#087F8C]" />
                <span>Personal Account Settings</span>
              </button>
              {(user?.role === 'SuperAdmin' || user?.role === 'Administrator' || user?.role === 'Admin') && (
                <button
                  type="button"
                  onClick={() => { setProfileOpen(false); router.push('/administration'); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-[#F3F7FF] dark:hover:bg-navy-800 transition-colors cursor-pointer text-[12px]"
                >
                  <Shield className="w-4 h-4 text-[#087F8C]" />
                  <span>System Administration</span>
                </button>
              )}
              <div className="border-t border-slate-100 dark:border-navy-800 my-1" />
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[#FF8178] hover:bg-[#FF8178]/10 transition-colors cursor-pointer text-[12px] font-semibold"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
