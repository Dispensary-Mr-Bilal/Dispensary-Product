'use client';
import { useState } from 'react';
import { Search, Loader2, AlertCircle, Lock, Eye, EyeOff } from 'lucide-react';
import { SearchableSelect, Combobox } from './SearchableSelect';
import { formatCurrency, formatPKR, DEFAULT_CURRENCY } from '@/lib/currency';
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
  const variants = {
    default:  'bg-slate-100 dark:bg-navy-800 text-[#102746] dark:text-slate-300 border border-slate-200 dark:border-navy-700',
    primary:  'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    cyan:     'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    teal:     'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    aqua:     'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    success:  'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    mint:     'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    green:    'bg-[#16C79A]/15 text-[#16C79A] border border-[#16C79A]/30',
    warning:  'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30',
    peach:    'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30',
    danger:   'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30',
    coral:    'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30',
    purple:   'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    violet:   'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
    info:     'bg-[#087F8C]/15 text-[#087F8C] border border-[#087F8C]/30',
  };
  const sizes = {
    sm: 'text-[9.5px] px-2 py-0.5',
    md: 'text-[10.5px] px-2.5 py-0.5',
    lg: 'text-[11.5px] px-3 py-0.5',
  };
  return (
    <span className={`inline-flex items-center font-semibold rounded-full ${variants[variant] || variants.default} ${sizes[size] || sizes.md} ${className}`}>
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
      ? 'w-9 h-9 min-w-[36px] min-h-[36px] p-0 text-xs'
      : 'min-h-[36px] h-9 px-4 py-2 text-xs font-semibold gap-2 [&>svg]:w-4 [&>svg]:h-4',
    lg: isSquare
      ? 'w-10 h-10 min-w-[40px] min-h-[40px] p-0 text-sm'
      : 'min-h-[40px] h-10 px-5 py-2.5 text-sm font-semibold gap-2.5 [&>svg]:w-4.5 [&>svg]:h-4.5',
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
        className="w-full pl-10 pr-3.5 h-9 text-[12px] bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-[#657A9D]/70 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] shadow-none transition-all"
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
        <p className="table-text text-[11.5px] text-[#657A9D] font-medium">Loading records...</p>
      </div>
    );
  }
  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-2 text-[#657A9D]">
        <AlertCircle className="w-7 h-7 opacity-30 text-[#087F8C]" />
        <p className="table-text text-[11.5px] font-semibold">{emptyMessage}</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-[14px] border border-[#E2EDF8] dark:border-[#1E3A63]">
      <table className="w-full text-left table-text text-[11.5px]">
        <thead>
          <tr className="border-b border-[#E2EDF8] dark:border-[#1E3A63] bg-[#F8FAFC] dark:bg-navy-950/60">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-3.5 py-2.5 text-[10.5px] font-semibold text-[#657A9D] uppercase tracking-wider whitespace-nowrap ${col.className || ''}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2EDF8]/70 dark:divide-navy-800">
          {data.map((row, ri) => (
            <tr key={row.id || ri} className="hover:bg-[#F3F7FF] dark:hover:bg-navy-800/40 transition-colors">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-3.5 py-2 text-[#102746] dark:text-slate-200 ${col.className || ''}`}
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
      <h3 className="card-title text-[13px] font-semibold text-[#102746] dark:text-slate-200 mb-1">{title}</h3>
      {description && <p className="body-text text-[11.5px] text-[#657A9D] max-w-xs">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

// ─── LoadingSpinner ────────────────────────────────────────────────────────────
export function LoadingSpinner({ size = 'md', className = '' }) {
  const sizes = { sm: 'w-3.5 h-3.5', md: 'w-4.5 h-4.5', lg: 'w-6 h-6', xl: 'w-8 h-8' };
  return <Loader2 className={`animate-spin text-[#087F8C] ${sizes[size] || sizes.md} ${className}`} />;
}

// ─── PageHeader (20px Title, Compact Actions) ──────────────────────────────────
export function PageHeader({ title, subtitle, breadcrumb, actions, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      <div className="min-w-0">
        {breadcrumb && (
          <div className="flex items-center gap-1.5 text-[11px] text-[#657A9D] mb-0.5">
            {(Array.isArray(breadcrumb) ? breadcrumb : [breadcrumb]).map((crumb, i, arr) => (
              <span key={i} className="flex items-center gap-1.5">
                {i > 0 && <span>/</span>}
                <span className={i === arr.length - 1 ? 'text-[#087F8C] font-semibold' : ''}>
                  {crumb}
                </span>
              </span>
            ))}
          </div>
        )}
        <h1 className="page-title text-[20px] font-bold text-[#102746] dark:text-white tracking-tight leading-tight">{title}</h1>
        {subtitle && <p className="caption-text text-[11px] text-[#657A9D] mt-0.5">{subtitle}</p>}
      </div>
      {(actions || children) && (
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {actions}
          {children}
        </div>
      )}
    </div>
  );
}

// ─── Input (form primitive with robust icon alignment) ─────────────────────────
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
        <label className="form-label block text-[11.5px] font-medium text-[#102746] dark:text-slate-300 mb-1">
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
          className={`w-full h-9 text-[12px] bg-white dark:bg-[#071629] border ${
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

// ─── PasswordInput (standardized open/closed eye behavior) ────────────────────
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
        <div className="flex items-center justify-between mb-1">
          <label className="form-label block text-[11.5px] font-medium text-[#102746] dark:text-slate-300">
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
          className={`w-full h-9 text-[12px] bg-white dark:bg-[#071629] border ${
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

// ─── Select (form primitive: 36px height, 12px text) ───────────────────────────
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
        <label className="form-label block text-[11.5px] font-medium text-[#102746] dark:text-slate-300 mb-1">
          {label}{required && <span className="text-[#FF8178] ml-0.5">*</span>}
        </label>
      )}
      <select
        className={`w-full px-3 h-9 text-[12px] bg-white dark:bg-[#071629] border ${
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



