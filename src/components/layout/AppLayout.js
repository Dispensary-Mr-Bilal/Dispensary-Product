'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { FloralPetals } from '@/components/ui/FloralGraphics';

export function AppLayout({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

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
      <div className="h-screen w-screen bg-[#102746] flex flex-col items-center justify-center text-white">
        <div className="w-14 h-14 rounded-2xl bg-[#08C5CF]/15 border border-[#08C5CF]/30 flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(8,197,207,0.3)]">
          <svg className="animate-spin h-7 w-7 text-[#08C5CF]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
        </div>
        <p className="text-sm font-bold text-white tracking-wide">ERP Dost</p>
        <p className="text-xs text-[#55DDE5] mt-1 font-medium">Dispensary Healthcare • Loading session</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#F3F7FF] dark:bg-[#071629] text-[#10234F] dark:text-white relative selection:bg-[#08C5CF] selection:text-white">
      {/* Coordinated Ambient Floral Decorations across all ERP pages */}
      <div className="fixed -bottom-20 -right-20 w-88 h-88 opacity-20 dark:opacity-10 pointer-events-none select-none z-0">
        <FloralPetals />
      </div>
      <div className="fixed top-14 right-1/4 w-64 h-64 opacity-10 dark:opacity-5 pointer-events-none select-none z-0">
        <FloralPetals />
      </div>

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
        className={`h-screen overflow-y-auto overflow-x-hidden pt-[66px] transition-[margin-left] duration-300 ease-in-out relative z-10 ${
          collapsed ? 'lg:ml-[72px]' : 'lg:ml-[256px]'
        }`}
      >
        <div className="px-6 py-6 w-full max-w-[1750px] mx-auto min-h-[calc(100vh-66px)]">
          {children}
        </div>
      </main>
    </div>
  );
}

