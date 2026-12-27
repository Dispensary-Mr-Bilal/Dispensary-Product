'use client';
import { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';

export const AuthUserContext = createContext(null);
export function useCurrentUser() {
  return useContext(AuthUserContext);
}

export const BranchContext = createContext({
  branches: [],
  activeBranchId: null,
  isAllBranches: false,
  canViewAll: false,
  isCentral: false,
  activeBranch: null,
  branchVersion: 0,
  switchBranch: async () => {},
  refreshBranches: async () => {},
});
export function useBranchContext() {
  return useContext(BranchContext);
}

export function AppLayout({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [branchState, setBranchState] = useState({
    branches: [],
    activeBranchId: null,
    isAllBranches: false,
    canViewAll: false,
    isCentral: false,
  });
  const [branchVersion, setBranchVersion] = useState(0);

  const refreshBranches = useCallback(async () => {
    try {
      const res = await fetch('/api/branches/context', { cache: 'no-store', credentials: 'include' });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setBranchState({
          branches: json.data.branches || [],
          activeBranchId: json.data.activeBranchId ?? null,
          isAllBranches: Boolean(json.data.isAllBranches),
          canViewAll: Boolean(json.data.canViewAll),
          isCentral: Boolean(json.data.isCentral),
        });
      }
    } catch {
      // Ignore background branch metadata errors
    }
  }, []);

  const switchBranch = useCallback(async (nextBranchId) => {
    const res = await fetch('/api/branches/context', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ branchId: nextBranchId }),
    });
    const json = await res.json();
    if (res.ok && json.success && json.data) {
      setBranchState((prev) => ({
        ...prev,
        branches: json.data.branches || prev.branches,
        activeBranchId: json.data.activeBranchId,
        isAllBranches: Boolean(json.data.isAllBranches),
        canViewAll: Boolean(json.data.canViewAll),
        isCentral: Boolean(json.data.isCentral),
      }));
      setBranchVersion((v) => v + 1);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('dms_branch_sync', JSON.stringify({ branchId: json.data.activeBranchId, ts: Date.now() }));
        } catch {
          // Ignore storage quota errors
        }
        window.dispatchEvent(new CustomEvent('dms:branch-changed', { detail: { branchId: json.data.activeBranchId } }));
      }
      router.refresh();
    }
  }, [router]);

  // Cross-tab branch synchronization listener (prevents stale tab context)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onStorage = (e) => {
      if (e.key === 'dms_branch_sync') {
        refreshBranches();
        setBranchVersion((v) => v + 1);
        router.refresh();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [refreshBranches, router]);

  // Load saved sidebar state
  useEffect(() => {
    try {
      const saved = localStorage.getItem('dispensary_sidebar_collapsed');
      if (saved !== null) {
        setCollapsed(saved === 'true');
      }
    } catch {
      // Ignore
    }
  }, []);

  const toggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileOpen((prev) => !prev);
    } else {
      setCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem('dispensary_sidebar_collapsed', String(next));
        } catch {
          // Ignore
        }
        return next;
      });
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/me', {
          cache: 'no-store',
          credentials: 'include',
          headers: { 'Cache-Control': 'no-cache' }
        });
        if (!res.ok) {
          if (isMounted) window.location.href = '/login';
          return;
        }
        const data = await res.json();
        if (data.success && data.data?.user) {
          if (isMounted) {
            setUser(data.data.user);
            refreshBranches();
            setLoading(false);
          }
        } else {
          if (isMounted) window.location.href = '/login';
        }
      } catch {
        if (isMounted) window.location.href = '/login';
      }
    }
    checkAuth();
    return () => { isMounted = false; };
  }, []);

  if (loading || !user) {
    return (
      <div className="h-screen w-screen bg-[#102746] flex flex-col items-center justify-center text-white px-4">
        <div className="w-14 h-14 rounded-2xl bg-[#087F8C]/15 border border-[#087F8C]/30 flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(8,197,207,0.3)]">
          <svg className="animate-spin h-7 w-7 text-[#087F8C]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
        </div>
        <h1 className="text-base sm:text-lg font-bold tracking-tight text-white mb-2 text-center font-['Montserrat',sans-serif]">
          Dispensary Management System
        </h1>
        <p className="text-xs text-slate-300 font-medium text-center">Loading session...</p>
      </div>
    );
  }

  const activeBranch =
    branchState.branches.find((b) => Number(b.id) === Number(branchState.activeBranchId)) || null;

  return (
    <AuthUserContext.Provider value={user}>
      <BranchContext.Provider
        value={{
          ...branchState,
          activeBranch,
          branchVersion,
          switchBranch,
          refreshBranches,
        }}
      >
      <div className="h-screen w-screen overflow-hidden bg-[#F3F8FA] dark:bg-[#0A192F] text-[#102746] dark:text-white relative selection:bg-[#087F8C] selection:text-white">
      {/* 1. FIXED SIDEBAR: Exact 256px (expanded) / 72px (collapsed) */}
      <Sidebar
        user={user}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      {/* 2. FIXED TOPBAR: Position fixed top:0, left: sidebarWidth, height: 68px */}
      <Navbar
        user={user}
        onToggleSidebar={toggleSidebar}
        isSidebarCollapsed={collapsed}
      />

      {/* 3. INDEPENDENT MAIN CONTENT: Only this element scrolls vertically */}
      <main
        className={`h-screen overflow-y-auto overflow-x-hidden pt-[66px] bg-[#F3F8FA] dark:bg-[#0A192F] transition-[margin-left] duration-300 ease-in-out relative z-10 ${
          collapsed ? 'lg:ml-[72px]' : 'lg:ml-[256px]'
        }`}
      >
        <div key={`branch-${String(branchState.activeBranchId)}-${branchVersion}`} className="px-6 py-6 w-full max-w-[1750px] mx-auto min-h-[calc(100vh-66px)]">
          {children}
        </div>
      </main>
    </div>
      </BranchContext.Provider>
    </AuthUserContext.Provider>
  );
}

