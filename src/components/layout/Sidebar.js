'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Pill, FlaskConical, Receipt, DollarSign,
  ShoppingCart, Briefcase, Package, Activity, HeartHandshake,
  BarChart3, ShieldCheck, ChevronDown, LogOut, X, Plus,
  Stethoscope, Users, Calendar, Ticket, FileText, Settings
} from 'lucide-react';
import { FloralPetals } from '@/components/ui/FloralGraphics';

// Primary top navigation items
const primaryNav = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  {
    name: 'Pharmacy & Stock',
    href: '/pharmacy',
    icon: Pill,
    children: [
      { name: 'Medicine Catalog', href: '/pharmacy' },
      { name: 'Stock Batches', href: '/pharmacy?tab=batches' },
      { name: 'Dispense Counter', href: '/pharmacy?tab=dispense' },
    ],
  },
  { name: 'Laboratory (LIS)', href: '/laboratory', icon: FlaskConical },
];

const navGroups = [
  {
    label: 'Financial & Billing',
    items: [
      { name: 'Billing & POS', href: '/billing', icon: Receipt },
      { name: 'Finance & Ledger', href: '/finance', icon: DollarSign },
      { name: 'Procurement & Stores', href: '/procurement', icon: ShoppingCart },
    ],
  },
  {
    label: 'Clinic Operations',
    items: [
      { name: 'Patients Directory', href: '/patients', icon: Users },
      { name: 'Doctors & Rosters', href: '/doctors', icon: Stethoscope },
      { name: 'Appointments', href: '/appointments', icon: Calendar },
      { name: 'Queue & Reception', href: '/reception', icon: Ticket },
      { name: 'Consultations (EMR)', href: '/consultations', icon: FileText },
      { name: 'HR & Biometric', href: '/hr', icon: Briefcase },
      { name: 'Medical Assets', href: '/assets', icon: Package },
      { name: 'Clinical Procedures', href: '/operations', icon: Activity },
      { name: 'CRM & Grievances', href: '/crm', icon: HeartHandshake },
    ],
  },
  {
    label: 'Management',
    items: [
      { name: 'Reports & Analytics', href: '/reports', icon: BarChart3 },
      { name: 'Administration & RBAC', href: '/administration', icon: ShieldCheck },
      { name: 'Account Settings', href: '/settings', icon: Settings },
    ],
  },
];

function NavItem({ item, collapsed, onNavigate }) {
  const pathname = usePathname();
  const isActive =
    pathname === item.href ||
    (item.href !== '/dashboard' && pathname?.startsWith(item.href));
  const [expanded, setExpanded] = useState(isActive);
  const Icon = item.icon;
  const hasChildren = item.children && item.children.length > 0;

  if (collapsed) {
    return (
      <Link
        href={item.href}
        title={item.name}
        onClick={onNavigate}
        className={`flex items-center justify-center w-10 h-10 mx-auto my-1 rounded-xl transition-all ${
          isActive
            ? 'bg-gradient-to-r from-[#08C5CF] to-[#13C9DC] text-white shadow-[0_0_12px_rgba(8,197,207,0.45)]'
            : 'text-slate-300 hover:bg-white/10 hover:text-white'
        }`}
      >
        <Icon className="w-[18px] h-[18px]" />
      </Link>
    );
  }

  return (
    <div>
      <div className="flex items-center">
        <Link
          href={item.href}
          onClick={onNavigate}
          className={`flex-1 flex items-center gap-2.5 px-3 py-2 rounded-xl sidebar-label text-[12.5px] font-medium transition-all group ${
            isActive
              ? 'bg-gradient-to-r from-[#08C5CF] to-[#13C9DC] text-white shadow-[0_4px_14px_rgba(8,197,207,0.35)] font-semibold'
              : 'text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Icon
            className={`w-[17px] h-[17px] shrink-0 transition-transform group-hover:scale-105 ${
              isActive ? 'text-white' : 'text-[#55DDE5] group-hover:text-white'
            }`}
          />
          <span className="truncate">{item.name}</span>
        </Link>
        {hasChildren && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setExpanded(!expanded);
            }}
            className="p-1 ml-0.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            aria-label={`Toggle ${item.name} submenu`}
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {/* Children Sub-Menu */}
      {hasChildren && expanded && (
        <div className="mt-1 ml-5 pl-2.5 border-l border-[#13C9DC]/30 space-y-0.5">
          {item.children.map((sub) => {
            const isSubActive = pathname === sub.href;
            return (
              <Link
                key={sub.name}
                href={sub.href}
                onClick={onNavigate}
                className={`block py-1 px-2 rounded-lg text-[11.5px] font-medium transition-colors ${
                  isSubActive
                    ? 'text-[#55DDE5] font-semibold bg-white/5'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {sub.name}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SidebarInner({ user, collapsed, onNavigate }) {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  return (
    <div className="flex flex-col h-full w-full relative overflow-hidden select-none">
      {/* Subtle floral decorative element near the upper/top area of the sidebar */}
      <div className="absolute -top-7 -right-7 w-36 h-36 opacity-15 pointer-events-none select-none z-0" aria-hidden="true">
        <FloralPetals className="w-full h-full rotate-90" />
      </div>
      {/* Coordinated subtle floral accent in the sidebar lower background */}
      <div className="absolute -bottom-10 -left-10 w-44 h-44 opacity-20 pointer-events-none select-none z-0">
        <FloralPetals />
      </div>
      {/* Brand Header - exactly 66px height to match topbar */}
      <div
        className={`h-[66px] flex items-center shrink-0 border-b border-white/10 relative z-10 ${
          collapsed ? 'justify-center px-2' : 'px-4 gap-3'
        }`}
      >
        <Link href="/dashboard" className="flex items-center gap-3 min-w-0" onClick={onNavigate}>
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#08C5CF] to-[#55DDE5] flex items-center justify-center text-white shadow-[0_0_15px_rgba(8,197,207,0.45)] border border-white/20 shrink-0">
            <Plus className="w-5 h-5 stroke-[3] text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <h1 className="text-[15px] font-bold text-white tracking-wide truncate">
                ERP Dost
              </h1>
              <p className="text-[10px] text-[#55DDE5] font-semibold tracking-wider uppercase">
                Dispensary Healthcare
              </p>
            </div>
          )}
        </Link>
      </div>

      {/* Navigation List — Scrollbar positioned flush with right edge */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-3 pl-3 pr-1.5 space-y-2 relative z-10 sidebar-scroll">
        {/* Primary Items */}
        <div className="space-y-0.5">
          {primaryNav.map((item) => (
            <NavItem key={item.name} item={item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>

        {/* Grouped Modules */}
        {navGroups.map((group) => (
          <div key={group.label} className="pt-2">
            {!collapsed ? (
              <p className="px-3 pb-1 text-[10px] font-semibold tracking-wider uppercase text-slate-400">
                {group.label}
              </p>
            ) : (
              <div className="border-t border-white/10 my-2" />
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavItem key={item.name} item={item} collapsed={collapsed} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* User Card at Bottom - Pinned at bottom, does not cover navigation items */}
      <div className="p-2.5 border-t border-white/10 bg-[#0a1a30] relative z-10 shrink-0">
        {!collapsed ? (
          <div className="bg-white/5 hover:bg-white/[0.08] border border-white/10 rounded-xl p-2.5 flex items-center justify-between gap-2.5 transition-all">
            <Link
              href="/settings"
              onClick={onNavigate}
              className="flex items-center gap-2.5 min-w-0 flex-1 group"
              title="Account Settings"
            >
              <div className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-gradient-to-tr from-[#08C5CF] to-[#55DDE5] text-[#10234F] flex items-center justify-center text-xs font-black shadow-sm shrink-0">
                {(user?.fullName || user?.username || 'A')[0].toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-bold text-white truncate leading-tight group-hover:text-[#08C5CF] transition-colors">
                  {user?.fullName || user?.username || 'admin'}
                </p>
                <p className="text-[10.5px] text-[#55DDE5] font-medium leading-tight capitalize mt-0.5 truncate">
                  {user?.role || 'SuperAdmin'}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out of system"
              className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-300 hover:text-[#FF8178] hover:bg-rose-500/15 transition-all shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 py-1">
            <Link href="/settings" onClick={onNavigate} title="Account Settings">
              <div className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-gradient-to-tr from-[#08C5CF] to-[#55DDE5] text-[#10234F] flex items-center justify-center text-xs font-black shadow-sm shrink-0 hover:ring-2 hover:ring-[#08C5CF] transition-all">
                {(user?.fullName || user?.username || 'A')[0].toUpperCase()}
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-300 hover:text-[#FF8178] hover:bg-rose-500/15 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function Sidebar({ user, collapsed, mobileOpen, setMobileOpen }) {
  return (
    <>
      {/* Desktop Fixed Sidebar: exact 250px or 72px */}
      <aside
        className={`hidden lg:flex fixed top-0 left-0 bottom-0 h-screen z-30 transition-[width] duration-300 ease-in-out bg-gradient-to-b from-[#102746] via-[#102D50] to-[#0a1a30] border-r border-[#1E3A63]/60 shadow-xl ${
          collapsed ? 'w-[72px]' : 'w-[256px]'
        }`}
      >
        <SidebarInner user={user} collapsed={collapsed} />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-[250px] h-full bg-gradient-to-b from-[#102746] via-[#102D50] to-[#0a1a30] border-r border-[#1E3A63]/60 shadow-2xl flex flex-col z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 z-20 cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
            <SidebarInner
              user={user}
              collapsed={false}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
