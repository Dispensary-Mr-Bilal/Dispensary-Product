'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { Search, Loader2, AlertCircle, Lock, Eye, EyeOff, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';
import { SearchableSelect, Combobox } from './SearchableSelect';
import { formatCurrency, formatPKR, DEFAULT_CURRENCY } from '@/lib/currency';
import { useCurrentUser } from '@/components/layout/AppLayout';
import { isRoleAuthorizedForRoute } from '@/lib/permissions-config';
export { SearchableSelect, Combobox, formatCurrency, formatPKR, DEFAULT_CURRENCY };

// ─── Card ──────────────────────────────────────────────────────────────────────
export function Card({ children, title, subtitle, action, className = '', variant = 'default', noPadding = false }) {
  const variants = {
    default: 'bg-white dark:bg-[#102746] border border-[#E2E8F0] dark:border-[#1E3A63] shadow-sm',
    flat: 'bg-slate-50 dark:bg-navy-900/60 border border-[#E2E8F0] dark:border-navy-800',
    bordered: 'bg-white dark:bg-[#102746] border-2 border-[#E2E8F0] dark:border-navy-700',
  };
  return (
    <div className={`rounded-[14px] overflow-hidden transition-all duration-200 ${variants[variant] || variants.default} ${className}`}>
      {(title || action) && (
        <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#1E3A63]/60 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {title && <h3 className="card-title text-[13px] font-semibold text-[#102746] dark:text-slate-100 leading-tight">{title}</h3>}
            {subtitle && <p className="caption-text text-[10.5px] text-[#64748B] dark:text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-4'}>{children}</div>
    </div>
  );
}

// ─── Badge ─────────────────────────────────────────────────────────────────────
export function Badge({ children, variant = 'default', size = 'md', className = '' }) {
  const norm = String(variant || '').toLowerCase().trim();
  const variants = {
    default:    'bg-slate-100 dark:bg-navy-800 text-[#102746] dark:text-slate-300 border border-slate-200 dark:border-navy-700',
    neutral:    'bg-slate-100 dark:bg-navy-800 text-[#102746] dark:text-slate-300 border border-slate-200 dark:border-navy-700',
    primary:    'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    cyan:       'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    teal:       'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    aqua:       'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    info:       'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    occupied:   'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    success:    'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    active:     'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    approved:   'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    completed:  'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    paid:       'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    available:  'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    mint:       'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    green:      'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    warning:    'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30',
    pending:    'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30',
    partial:    'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30',
    'low stock':'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30',
    lowstock:   'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30',
    peach:      'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30',
    danger:     'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30',
    inactive:   'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30',
    rejected:   'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30',
    cancelled:  'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30',
    unpaid:     'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30',
    expired:    'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30',
    coral:      'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30',
    purple:     'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    violet:     'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
  };
  const sizes = {
    sm: 'text-[9.5px] px-2 py-0.5',
    md: 'text-[10.5px] px-2.5 py-0.5',
    lg: 'text-[11.5px] px-3 py-0.5',
  };
  return (
    <span className={`inline-flex items-center font-semibold rounded-full select-none ${variants[norm] || variants[variant] || variants.default} ${sizes[size] || sizes.md} ${className}`}>
      {children}
    </span>
  );
}

// ─── Button ────────────────────────────────────────────────────────────────────
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  onClick,
  type = 'button',
  className = '',
  iconOnly = false,
  ...props
}) {
  const isSquare = iconOnly || className.includes('p-0') || className.includes('p-1');

  const base =
    'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-150 outline-none focus:outline-none focus:ring-2 focus:ring-offset-1 dark:focus:ring-offset-navy-900 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none whitespace-nowrap active:scale-[0.98] disabled:active:scale-100 [&>svg]:shrink-0 [&>svg]:mr-0 [&>svg]:ml-0';

  const sizes = {
    xs: isSquare
      ? 'w-7 h-7 min-w-[28px] min-h-[28px] p-0 text-[11px]'
      : 'min-h-[28px] h-7 px-2.5 py-1 text-[11px] font-medium gap-1.5 [&>svg]:w-3.5 [&>svg]:h-3.5',
    sm: isSquare
      ? 'w-8 h-8 min-w-[32px] min-h-[32px] p-0 text-xs'
      : 'min-h-[32px] h-8 px-3 py-1.5 text-xs font-medium gap-1.5 [&>svg]:w-3.5 [&>svg]:h-3.5',
    md: isSquare
      ? 'w-10 h-10 min-w-[40px] min-h-[40px] p-0 text-xs'
      : 'min-h-[40px] h-10 px-4 py-2 text-xs sm:text-[13px] font-semibold gap-2 [&>svg]:w-4 [&>svg]:h-4',
    lg: isSquare
      ? 'w-11 h-11 min-w-[44px] min-h-[44px] p-0 text-sm'
      : 'min-h-[44px] h-11 px-5 py-2.5 text-sm font-semibold gap-2.5 [&>svg]:w-4.5 [&>svg]:h-4.5',
  };

  const variants = {
    primary:
      'bg-[#16C79A] hover:bg-[#13B088] text-white shadow-sm hover:shadow focus:ring-[#16C79A] border border-transparent font-semibold',
    secondary:
      'bg-[#087F8C] hover:bg-[#076F7B] text-white shadow-sm hover:shadow focus:ring-[#087F8C] border border-transparent font-semibold',
    outline:
      'border border-[#E2E8F0] dark:border-[#1E3A63] bg-white dark:bg-[#102746] hover:bg-[#F8FAFC] dark:hover:bg-[#163359] text-[#102746] dark:text-slate-100 shadow-sm focus:ring-[#087F8C]',
    danger:
      'bg-rose-500 hover:bg-rose-600 text-white shadow-sm hover:shadow focus:ring-rose-500 border border-transparent',
    success:
      'bg-[#16C79A] hover:bg-[#13B088] text-white shadow-sm hover:shadow focus:ring-[#16C79A] border border-transparent font-semibold',
    ghost:
      'hover:bg-slate-100 dark:hover:bg-navy-800 text-[#64748B] hover:text-[#102746] dark:text-slate-300 dark:hover:text-white focus:ring-[#087F8C] border border-transparent',
    link:
      'text-[#087F8C] hover:underline focus:ring-[#087F8C] underline-offset-4 p-0 h-auto min-h-0 border-0 shadow-none',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${base} ${sizes[size] || sizes.md} ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

// ─── StatCard (Equal Height: ~135px, Icon: 36px, KPI: 19-20px) ─────
export function StatCard({ label, value, subtext, icon: Icon, color = 'cyan', className = '' }) {
  const configs = {
    cyan: {
      bg: 'bg-[#087F8C]/15 text-[#087F8C]',
      stroke: '#087F8C',
      fill: 'rgba(8, 127, 140, 0.12)',
      subColor: 'text-[#16C79A]',
    },
    purple: {
      bg: 'bg-[#087F8C]/15 text-[#087F8C]',
      stroke: '#087F8C',
      fill: 'rgba(8, 127, 140, 0.12)',
      subColor: 'text-[#16C79A]',
    },
    mint: {
      bg: 'bg-[#16C79A]/15 text-[#16C79A]',
      stroke: '#16C79A',
      fill: 'rgba(22, 199, 154, 0.12)',
      subColor: 'text-[#16C79A]',
    },
    blue: {
      bg: 'bg-[#102746]/10 text-[#102746]',
      stroke: '#102746',
      fill: 'rgba(16, 39, 70, 0.10)',
      subColor: 'text-[#087F8C]',
    },
  };
  const cfg = configs[color] || configs.cyan;

  return (
    <div className={`bg-white dark:bg-[#102746] rounded-[14px] border border-[#E2EDF8] dark:border-[#1E3A63] shadow-[0_2px_12px_rgba(16,39,70,0.03)] p-4 h-full min-h-[135px] flex flex-col justify-between ${className}`}>
      {/* Top Header: Full Width Label on Left, 36px Icon on Right */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex-1 min-w-0">
          <p className="text-[11.5px] sm:text-[12px] font-semibold text-[#657A9D] dark:text-slate-400 leading-snug">
            {label}
          </p>
          <p className="kpi-value text-[19px] sm:text-[20px] font-bold text-[#102746] dark:text-white leading-tight mt-1 tracking-tight">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${cfg.bg}`}>
            <Icon className="w-4.5 h-4.5" />
          </div>
        )}
      </div>

      {/* Subtext Trend & Wave Graphics (No Truncation) */}
      <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-[#E2EDF8]/60 dark:border-navy-800/60">
        {subtext && (
          <span className={`text-[10.5px] sm:text-[11px] font-medium ${cfg.subColor} leading-none`}>
            {subtext}
          </span>
        )}

        {/* Small Wave Sparkline */}
        <div className="w-14 h-4 shrink-0 ml-auto">
          <svg viewBox="0 0 100 40" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id={`grad-${color}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={cfg.stroke} stopOpacity="0.4" />
                <stop offset="100%" stopColor={cfg.stroke} stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <path
              d="M0,35 C20,38 35,20 50,22 C65,24 75,5 100,8 L100,40 L0,40 Z"
              fill={`url(#grad-${color})`}
            />
            <path
              d="M0,35 C20,38 35,20 50,22 C65,24 75,5 100,8"
              fill="none"
              stroke={cfg.stroke}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

// ─── SearchInput ───────────────────────────────────────────────────────────────
export function SearchInput({ value, onChange, placeholder = 'Search...', className = '' }) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#657A9D] pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full pl-10 pr-3.5 h-10 text-xs sm:text-[13px] bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-[#657A9D]/70 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] shadow-none transition-all"
      />
    </div>
  );
}

// ─── DataTable ─────────────────────────────────────────────────────────────────
export function DataTable({ columns, data, loading, emptyMessage = 'No records found.' }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-[#087F8C]" />
        <p className="table-text text-xs text-[#657A9D] font-medium">Loading records...</p>
      </div>
    );
  }
  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-2 text-[#657A9D]">
        <AlertCircle className="w-7 h-7 opacity-30 text-[#087F8C]" />
        <p className="table-text text-xs font-semibold">{emptyMessage}</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-[14px] border border-[#E2EDF8] dark:border-[#1E3A63]">
      <table className="w-full text-left table-text text-xs">
        <thead>
          <tr className="border-b border-[#E2EDF8] dark:border-[#1E3A63] bg-[#F8FAFC] dark:bg-navy-950/60">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-3.5 py-3 text-xs font-semibold text-[#64748B] dark:text-slate-300 uppercase tracking-wider whitespace-nowrap ${col.className || ''}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2EDF8]/70 dark:divide-navy-800">
          {data.map((row, ri) => (
            <tr key={row.id || ri} className="hover:bg-[#F3F7FF] dark:hover:bg-navy-800/40 transition-colors h-[56px]">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-3.5 py-2.5 text-[#102746] dark:text-slate-200 ${col.className || ''}`}
                >
                  {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── EmptyState ────────────────────────────────────────────────────────────────
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
      {Icon && (
        <div className="w-11 h-11 rounded-xl bg-[#087F8C]/15 flex items-center justify-center mb-2.5 text-[#087F8C]">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="card-title text-sm font-semibold text-[#102746] dark:text-slate-100">{title}</h3>
      {description && <p className="caption-text text-xs text-[#64748B] dark:text-slate-400 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

// ─── LoadingSpinner ────────────────────────────────────────────────────────────
export function LoadingSpinner({ size = 'md', className = '' }) {
  const sizes = { sm: 'w-3.5 h-3.5', md: 'w-4.5 h-4.5', lg: 'w-6 h-6', xl: 'w-8 h-8' };
  return <Loader2 className={`animate-spin text-[#087F8C] ${sizes[size] || sizes.md} ${className}`} />;
}

// ─── PageHeader (Container-Width Adaptive Title & Right-Aligned Actions) ───────────────────────
export function PageHeader({ title, subtitle, breadcrumb, actions, children, stacked = false }) {
  const hasActions = Boolean(actions || children);
  const [isStacked, setIsStacked] = useState(Boolean(stacked));
  const headerRef = useRef(null);
  const titleMeasureRef = useRef(null);
  const subMeasureRef = useRef(null);
  const actionsRef = useRef(null);

  const recomputeLayout = useCallback(() => {
    if (!hasActions) {
      setIsStacked(false);
      return;
    }
    const container = headerRef.current;
    if (!container) return;
    const availableWidth = container.clientWidth;
    if (!availableWidth) return;

    const titleWidth = titleMeasureRef.current?.offsetWidth || 0;
    const subWidth = subMeasureRef.current?.offsetWidth || 0;
    const headingNeeded = Math.max(titleWidth, subWidth);

    let actionsNeeded = 0;
    const actionsEl = actionsRef.current;
    if (actionsEl) {
      let items = Array.from(actionsEl.children);
      if (items.length === 1 && items[0].tagName === 'DIV') {
        items = Array.from(items[0].children);
      }
      if (items.length > 0) {
        const widthsSum = items.reduce((sum, el) => sum + (el.offsetWidth || 0), 0);
        actionsNeeded = widthsSum + Math.max(0, items.length - 1) * 10;
      }
    }

    const shouldStack = availableWidth < headingNeeded + actionsNeeded + 28;
    setIsStacked(shouldStack);
  }, [hasActions]);

  useEffect(() => {
    recomputeLayout();
    const container = headerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', recomputeLayout);
      return () => window.removeEventListener('resize', recomputeLayout);
    }
    const observer = new ResizeObserver(() => {
      recomputeLayout();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [recomputeLayout, title, subtitle, actions, children]);

  return (
    <div ref={headerRef} className="w-full mb-5">
      {/* Off-flow intrinsic single-line measurement probes (never affect layout or scrollWidth) */}
      <div className="overflow-hidden h-0 w-0 pointer-events-none select-none" aria-hidden="true">
        <span
          ref={titleMeasureRef}
          className="inline-block whitespace-nowrap page-title text-[20px] sm:text-[24px] lg:text-[26px] font-bold tracking-tight leading-tight font-heading"
        >
          {title}
        </span>
        {subtitle && (
          <span
            ref={subMeasureRef}
            className="inline-block whitespace-nowrap caption-text text-xs sm:text-[13px]"
          >
            {subtitle}
          </span>
        )}
      </div>

      <div className={isStacked ? 'flex flex-col gap-3.5' : 'flex items-center justify-between gap-4'}>
        <div className={isStacked ? 'w-full min-w-0' : 'min-w-0 flex-1'}>
          {breadcrumb && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs text-[#64748B] mb-1">
              {(Array.isArray(breadcrumb) ? breadcrumb : [breadcrumb]).map((crumb, i, arr) => (
                <span key={i} className="flex items-center gap-1.5">
                  {i > 0 && <span className="text-slate-400">/</span>}
                  <span className={i === arr.length - 1 ? 'text-[#087F8C] font-semibold' : ''}>
                    {crumb}
                  </span>
                </span>
              ))}
            </div>
          )}
          <h1 className="page-title text-[20px] sm:text-[24px] lg:text-[26px] font-bold text-[#0B2D5B] dark:text-white tracking-tight leading-tight font-heading">
            {title}
          </h1>
          {subtitle && (
            <p className="caption-text text-xs sm:text-[13px] text-[#64748B] dark:text-slate-400 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>

        {hasActions && (
          <div
            ref={actionsRef}
            className={
              isStacked
                ? 'flex items-center justify-end gap-2.5 flex-wrap w-full [&>div]:justify-end'
                : 'flex items-center justify-end gap-2.5 shrink-0 [&>div]:justify-end'
            }
          >
            {actions}
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Input (form primitive with robust icon alignment: 40px height) ────────
export function Input({
  label,
  required,
  error,
  icon: Icon,
  leftIcon,
  rightIcon,
  action,
  className = '',
  wrapperClassName = '',
  ...props
}) {
  const LeadingIcon = Icon || leftIcon;
  const hasLeading = Boolean(LeadingIcon);
  const hasTrailing = Boolean(rightIcon || action);

  return (
    <div className={wrapperClassName}>
      {label && (
        <label className="form-label block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">
          {label}{required && <span className="text-[#FF8178] ml-0.5">*</span>}
        </label>
      )}
      <div className="relative flex items-center">
        {LeadingIcon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none flex items-center justify-center">
            <LeadingIcon className="w-4 h-4 shrink-0" />
          </div>
        )}
        <input
          className={`w-full min-h-[40px] h-10 text-xs sm:text-[13px] bg-white dark:bg-[#071629] border ${
            error ? 'border-[#FF8178]' : 'border-[#E2EDF8] dark:border-navy-700'
          } rounded-xl text-[#102746] dark:text-slate-100 placeholder-[#657A9D]/70 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all disabled:opacity-60 shadow-none ${
            hasLeading ? 'pl-10' : 'pl-3.5'
          } ${
            hasTrailing ? 'pr-10' : 'pr-3.5'
          } ${className}`}
          {...props}
        />
        {(rightIcon || action) && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center">
            {action || (rightIcon && <rightIcon className="w-4 h-4 text-slate-400" />)}
          </div>
        )}
      </div>
      {error && <p className="text-[11px] text-[#FF8178] mt-1 font-medium">{error}</p>}
    </div>
  );
}

// ─── PasswordInput (standardized open/closed eye behavior: 40px height) ───────
export function PasswordInput({
  label,
  required,
  error,
  value,
  onChange,
  placeholder = '••••••••••••',
  className = '',
  wrapperClassName = '',
  icon: Icon = Lock,
  helper,
  ...props
}) {
  const [show, setShow] = useState(false);

  return (
    <div className={wrapperClassName}>
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <label className="form-label block text-xs font-semibold text-[#102746] dark:text-slate-300">
            {label}{required && <span className="text-[#FF8178] ml-0.5">*</span>}
          </label>
          {helper && <div>{helper}</div>}
        </div>
      )}
      <div className="relative flex items-center">
        {Icon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none flex items-center justify-center">
            <Icon className="w-4 h-4 shrink-0" />
          </div>
        )}
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`w-full min-h-[40px] h-10 text-xs sm:text-[13px] bg-white dark:bg-[#071629] border ${
            error ? 'border-[#FF8178]' : 'border-[#E2EDF8] dark:border-navy-700'
          } rounded-xl text-[#102746] dark:text-slate-100 placeholder-[#657A9D]/70 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all disabled:opacity-60 shadow-none pl-10 pr-10 ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#102746] dark:hover:text-white transition-colors cursor-pointer p-0.5"
          title={show ? 'Hide password' : 'Show password'}
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </button>
      </div>
      {error && <p className="text-[11px] text-[#FF8178] mt-1 font-medium">{error}</p>}
    </div>
  );
}

// ─── Select (form primitive: 40px standard height, 12-13px text) ───────────────
export function Select({ label, required, error, children, className = '', searchable = false, options, ...props }) {
  if (searchable) {
    return (
      <SearchableSelect
        label={label}
        required={required}
        error={error}
        className={className}
        options={options}
        {...props}
      >
        {children}
      </SearchableSelect>
    );
  }

  return (
    <div>
      {label && (
        <label className="form-label block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">
          {label}{required && <span className="text-[#FF8178] ml-0.5">*</span>}
        </label>
      )}
      <select
        className={`w-full px-3.5 min-h-[40px] h-10 text-xs sm:text-[13px] bg-white dark:bg-[#071629] border ${
          error ? 'border-[#FF8178]' : 'border-[#E2EDF8] dark:border-navy-700'
        } rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all disabled:opacity-60 shadow-none ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-[11px] text-[#FF8178] mt-1 font-medium">{error}</p>}
    </div>
  );
}

// ─── Textarea (form primitive) ─────────────────────────────────────────────────
export function Textarea({ label, required, error, className = '', ...props }) {
  return (
    <div>
      {label && (
        <label className="form-label block text-[11.5px] font-medium text-[#102746] dark:text-slate-300 mb-1">
          {label}{required && <span className="text-[#FF8178] ml-0.5">*</span>}
        </label>
      )}
      <textarea
        className={`w-full px-3 py-2 text-[12px] bg-white dark:bg-[#071629] border ${
          error ? 'border-[#FF8178]' : 'border-[#E2EDF8] dark:border-navy-700'
        } rounded-xl text-[#102746] dark:text-slate-100 placeholder-[#657A9D]/70 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all resize-none shadow-none ${className}`}
        {...props}
      />
      {error && <p className="text-[11px] text-[#FF8178] mt-1 font-medium">{error}</p>}
    </div>
  );
}

// ─── Tabs ──────────────────────────────────────────────────────────────────────
export function Tabs({ tabs, active, activeTab, onChange }) {
  const current = active || activeTab;
  return (
    <div className="flex gap-1 p-1 bg-[#EAF3FF] dark:bg-navy-900/80 rounded-xl border border-[#E2EDF8] dark:border-navy-800 overflow-x-auto">
      {tabs.map((tab) => {
        const key = tab.key || tab.id;
        const isActive = current === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            className={`flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold h-8 min-h-[32px] px-3.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap select-none ${
              isActive
                ? 'bg-[#087F8C] text-white shadow-sm'
                : 'text-[#657A9D] hover:text-[#102746] dark:hover:text-slate-200'
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                isActive ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-navy-800 text-slate-700 dark:text-slate-300'
              }`}>
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ─── Pagination Component ──────────────────────────────────────────────────────
export function Pagination({
  page = 1,
  totalPages,
  total = 0,
  limit = 25,
  onPageChange,
  onLimitChange,
  limits = [10, 25, 50, 100],
  className = '',
  showPageSize = true,
  showRange = true
}) {
  const derivedTotalPages = total > 0 && limit > 0 ? Math.ceil(total / limit) : 1;
  const calculatedTotalPages = Math.max(1, (typeof totalPages === 'number' && totalPages > 1) ? totalPages : (total > 0 && limit > 0 ? derivedTotalPages : (totalPages || 1)));
  const currentPage = Math.max(1, Math.min(page, calculatedTotalPages));

  // MANDATORY CONDITIONAL PAGINATION:
  // The entire pagination footer must remain completely hidden when:
  // - Total records equal zero.
  // - Total records equal one.
  // - Total records are less than the selected page size.
  // - Total records equal the selected page size.
  // - Total pages are less than or equal to one.
  if (total <= limit || calculatedTotalPages <= 1 || total <= 1) {
    return null;
  }
  
  // Calculate range: e.g. "Showing 1–25 of 248 records"
  const startRecord = total === 0 ? 0 : (currentPage - 1) * limit + 1;
  const endRecord = Math.min(currentPage * limit, total);

  // Generate numbered pages with ellipsis
  const getPageNumbers = () => {
    const pages = [];
    if (calculatedTotalPages <= 7) {
      for (let i = 1; i <= calculatedTotalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(calculatedTotalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) pages.push(i);
      }
      if (currentPage < calculatedTotalPages - 2) pages.push('...');
      if (!pages.includes(calculatedTotalPages)) pages.push(calculatedTotalPages);
    }
    return pages;
  };

  const pages = getPageNumbers();

  return (
    <div className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-3 py-2.5 border-t border-[#E2E8F0] dark:border-[#1E3A63]/60 bg-slate-50/60 dark:bg-[#071629]/40 text-xs text-[#64748B] dark:text-slate-400 select-none ${className}`}>
      {/* Left: Range and Page Size */}
      <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
        {showRange && (
          <span className="font-medium text-[11.5px] whitespace-nowrap">
            {total > 0 ? (
              <>Showing <span className="font-semibold text-[#102746] dark:text-slate-200">{startRecord}–{endRecord}</span> of <span className="font-semibold text-[#102746] dark:text-slate-200">{total}</span> records</>
            ) : (
              '0 records'
            )}
          </span>
        )}

        {showPageSize && onLimitChange && (
          <div className="flex items-center gap-1.5 text-[11.5px]">
            <span className="hidden md:inline whitespace-nowrap">Rows per page:</span>
            <select
              value={limit}
              onChange={(e) => {
                const newLimit = parseInt(e.target.value, 10);
                if (onLimitChange) onLimitChange(newLimit);
              }}
              className="h-7 px-2 bg-white dark:bg-[#102746] border border-[#CBD5E1] dark:border-[#1E3A63] rounded-lg text-xs font-semibold text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Rows per page"
            >
              {limits.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Controls (First, Prev, Numbers, Next, Last) */}
      <div className="flex items-center gap-1 w-full sm:w-auto justify-center sm:justify-end overflow-x-auto">
        {/* First Page */}
        <button
          type="button"
          onClick={() => onPageChange && onPageChange(1)}
          disabled={currentPage <= 1}
          aria-label="First page"
          title="First page"
          className="h-7 px-2 min-w-[28px] rounded-lg border border-slate-200 dark:border-[#1E3A63] bg-white dark:bg-[#102746] text-[#64748B] dark:text-slate-300 hover:text-[#102746] hover:bg-slate-100 dark:hover:bg-[#163359] disabled:opacity-40 disabled:cursor-not-allowed transition-all text-xs font-medium flex items-center justify-center cursor-pointer"
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
          <span className="hidden lg:inline ml-1 text-[11px]">First</span>
        </button>

        {/* Previous Page */}
        <button
          type="button"
          onClick={() => onPageChange && onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          title="Previous page"
          className="h-7 px-2 min-w-[28px] rounded-lg border border-slate-200 dark:border-[#1E3A63] bg-white dark:bg-[#102746] text-[#64748B] dark:text-slate-300 hover:text-[#102746] hover:bg-slate-100 dark:hover:bg-[#163359] disabled:opacity-40 disabled:cursor-not-allowed transition-all text-xs font-medium flex items-center justify-center cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden lg:inline ml-1 text-[11px]">Prev</span>
        </button>

        {/* Page Numbers */}
        <div className="flex items-center gap-0.5 mx-0.5">
          {pages.map((p, idx) => {
            if (p === '...') {
              return (
                <span key={`ellipsis-${idx}`} className="px-1 text-slate-400 select-none text-[11px]">
                  …
                </span>
              );
            }
            const isCurrent = p === currentPage;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange && onPageChange(p)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`h-7 min-w-[28px] px-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center cursor-pointer ${
                  isCurrent
                    ? 'bg-[#087F8C] text-white shadow-sm'
                    : 'bg-white dark:bg-[#102746] border border-slate-200 dark:border-[#1E3A63] text-[#64748B] dark:text-slate-300 hover:text-[#102746] hover:bg-slate-100 dark:hover:bg-[#163359]'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>

        {/* Next Page */}
        <button
          type="button"
          onClick={() => onPageChange && onPageChange(currentPage + 1)}
          disabled={currentPage >= calculatedTotalPages}
          aria-label="Next page"
          title="Next page"
          className="h-7 px-2 min-w-[28px] rounded-lg border border-slate-200 dark:border-[#1E3A63] bg-white dark:bg-[#102746] text-[#64748B] dark:text-slate-300 hover:text-[#102746] hover:bg-slate-100 dark:hover:bg-[#163359] disabled:opacity-40 disabled:cursor-not-allowed transition-all text-xs font-medium flex items-center justify-center cursor-pointer"
        >
          <span className="hidden lg:inline mr-1 text-[11px]">Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {/* Last Page */}
        <button
          type="button"
          onClick={() => onPageChange && onPageChange(calculatedTotalPages)}
          disabled={currentPage >= calculatedTotalPages}
          aria-label="Last page"
          title="Last page"
          className="h-7 px-2 min-w-[28px] rounded-lg border border-slate-200 dark:border-[#1E3A63] bg-white dark:bg-[#102746] text-[#64748B] dark:text-slate-300 hover:text-[#102746] hover:bg-slate-100 dark:hover:bg-[#163359] disabled:opacity-40 disabled:cursor-not-allowed transition-all text-xs font-medium flex items-center justify-center cursor-pointer"
        >
          <span className="hidden lg:inline mr-1 text-[11px]">Last</span>
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── usePagination Hook ────────────────────────────────────────────────────────
export function usePagination(items = [], defaultLimit = 25, options = {}) {
  const [page, setPage] = useState(options.page || 1);
  const [limit, setLimit] = useState(options.limit || defaultLimit);

  const isServer = options.server === true || options.total !== undefined;
  const total = isServer ? (options.total || 0) : (items ? items.length : 0);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  
  // Safe page clamp: if filters/search/deletions reduce total pages, clamp to valid range
  const safePage = Math.max(1, Math.min(page, totalPages));

  const paginatedItems = isServer ? (items || []) : (items || []).slice((safePage - 1) * limit, safePage * limit);

  const handlePageChange = (newPage) => {
    const clamped = Math.max(1, Math.min(newPage, totalPages));
    setPage(clamped);
    if (options.onPageChange) options.onPageChange(clamped);
  };

  const handleLimitChange = (newLimit) => {
    setLimit(newLimit);
    setPage(1);
    if (options.onLimitChange) options.onLimitChange(newLimit);
    if (options.onPageChange) options.onPageChange(1);
  };

  const showPagination = total > limit && totalPages > 1 && total > 1;

  return {
    page: safePage,
    setPage: handlePageChange,
    limit,
    setLimit: handleLimitChange,
    onPageChange: handlePageChange,
    onLimitChange: handleLimitChange,
    total,
    totalPages,
    paginatedItems,
    showPagination,
  };
}

// ─── Missing Prerequisite Notice (Empty Database / Unconfigured Master Data) ──
export function PrerequisiteAlert({ items = [] }) {
  const user = useCurrentUser();
  const activeItems = (items || []).filter(Boolean);
  if (activeItems.length === 0) return null;

  return (
    <div className="mb-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs space-y-2">
      {activeItems.map((item, idx) => {
        const canNavigate = Boolean(
          item.href &&
            (!item.module || (user?.role && isRoleAuthorizedForRoute(user.role, item.module)))
        );
        return (
          <div key={idx} className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{item.message}</span>
            </div>
            {canNavigate && (
              <Link
                href={item.href}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-100 hover:bg-amber-200 dark:hover:bg-amber-900 transition-colors shrink-0"
              >
                {item.linkLabel || 'Configure'}
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}



