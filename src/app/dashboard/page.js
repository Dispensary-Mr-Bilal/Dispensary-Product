'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Users, Clock, ShoppingBag, TrendingUp, Package, FileText,
  UserPlus, BarChart3, ChevronRight, ChevronLeft,
  Download, Activity, Calendar as CalendarIcon,
  Plus, AlertTriangle, RefreshCw, CheckCircle2
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, StatCard, Button } from '@/components/ui/UiElements';
import { FloralPetals } from '@/components/ui/FloralGraphics';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  PieChart, Pie, Cell, CartesianGrid
} from 'recharts';

// Small Elegant 3D-Style Medical Bag Graphic (NO DOCTOR CHARACTER)
function MedicalBagGraphic({ className = "w-28 h-20" }) {
  return (
    <svg viewBox="0 0 160 120" fill="none" className={className} aria-hidden="true">
      {/* Subtle background glow */}
      <circle cx="80" cy="65" r="45" fill="#08C5CF" opacity="0.12" filter="blur(8px)" />

      {/* Bag shadow */}
      <ellipse cx="80" cy="108" rx="42" ry="7" fill="#10234F" opacity="0.15" />

      {/* Bag Handle */}
      <path
        d="M62 48 C62 34 98 34 98 48"
        stroke="url(#handleGrad)"
        strokeWidth="6.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Bag Body */}
      <rect
        x="36"
        y="46"
        width="88"
        height="58"
        rx="14"
        fill="url(#bagBodyGrad)"
        stroke="rgba(255,255,255,0.8)"
        strokeWidth="1.5"
      />

      {/* Bag Top Trim highlight */}
      <path
        d="M40 54 Q80 50 120 54"
        stroke="rgba(255,255,255,0.6)"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Center Medical Cross Symbol */}
      <rect x="74" y="60" width="12" height="30" rx="3.5" fill="#FFFFFF" opacity="0.95" />
      <rect x="65" y="69" width="30" height="12" rx="3.5" fill="#FFFFFF" opacity="0.95" />

      {/* Stethoscope Accent Tube */}
      <path
        d="M116 75 C128 75 138 88 132 100 C128 106 120 106 118 100"
        stroke="#55DDE5"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.85"
      />
      <circle cx="118" cy="100" r="4.5" fill="#08C5CF" />

      {/* Decorative Plus Symbols */}
      <circle cx="26" cy="38" r="6" fill="#08C5CF" opacity="0.25" />
      <text x="23" y="42" fill="#08C5CF" fontSize="11" fontWeight="bold" opacity="0.7">+</text>
      <circle cx="140" cy="46" r="7" fill="#55DDE5" opacity="0.3" />
      <text x="136" y="51" fill="#55DDE5" fontSize="13" fontWeight="bold" opacity="0.75">+</text>

      <defs>
        <linearGradient id="bagBodyGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="#E4F9FC" />
          <stop offset="100%" stopColor="#08C5CF" />
        </linearGradient>
        <linearGradient id="handleGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#55DDE5" />
          <stop offset="100%" stopColor="#08C5CF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// Helper to cleanly format activity subtitle without truncating patient name
const formatActivitySubtitle = (subtitle) => {
  if (!subtitle) return '';
  return subtitle
    .replace(/INV-TEST-\d*(\d{4}) • Patient:\s*/i, 'INV-$1 • ')
    .replace(/MRN-TEST-\d*(\d{4}) •\s*/i, 'MRN-$1 • ');
};

// Helper to format slot time as "11:00 AM"
const formatSlotTime = (timeStr) => {
  if (!timeStr) return '10:00 AM';
  const parts = String(timeStr).split(':');
  if (parts.length >= 2) {
    let hour = parseInt(parts[0], 10);
    const min = parts[1];
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12 || 12;
    return `${hour}:${min} ${ampm}`;
  }
  return timeStr;
};

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [chartPeriod, setChartPeriod] = useState('monthly');
  const [profitFilter, setProfitFilter] = useState('monthly');
  const [alertTab, setAlertTab] = useState('stock');

  // Dynamic Calendar State
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDate());

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/dashboard', {
        credentials: 'include',
        cache: 'no-store'
      });
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      } else {
        setError(json.message || 'Failed to load dashboard metrics from MySQL database');
      }
    } catch (err) {
      console.error('Error loading dashboard:', err);
      setError('Database connection error: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const kpis = data?.kpis || {};

  // Period-aware profit calculations from genuine MySQL data
  const currentProfit = data?.profitBreakdown?.[profitFilter] || {
    collected: kpis.totalCollected ?? 0,
    expenses: kpis.totalExpenses ?? 0,
    netIncome: kpis.netIncome ?? 0,
    profitMargin: kpis.profitMargin ?? 0,
  };

  // Donut chart data for Profit Margin % (strictly real numbers)
  const profitMarginVal = Number(currentProfit.profitMargin ?? 0);
  const donutData = [
    { name: 'Profit Margin', value: Math.max(0, profitMarginVal) },
    { name: 'Remaining', value: Math.max(0, 100 - Math.max(0, profitMarginVal)) }
  ];

  // Calendar Calculation
  const currentYear = calendarDate.getFullYear();
  const currentMonth = calendarDate.getMonth();
  const monthName = calendarDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay(); // 0 = Sun
  const totalDaysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const handlePrevMonth = () => {
    setCalendarDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarDate(new Date(currentYear, currentMonth + 1, 1));
  };

  // Monthly vs Yearly Chart Data
  const monthlyChartData = useMemo(() => {
    if (data?.salesPurchasesTrend && data.salesPurchasesTrend.length > 0) {
      return data.salesPurchasesTrend;
    }
    // Return empty 6-month placeholders with 0 if no trend data
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    return months.map(m => ({ month: m, sales: 0, purchase: 0 }));
  }, [data?.salesPurchasesTrend]);

  const yearlyChartData = useMemo(() => {
    if (data?.yearlyOverview && data.yearlyOverview.length > 0) {
      return data.yearlyOverview.map(y => ({
        month: String(y.year),
        sales: parseFloat(y.sales || 0),
        purchase: 0
      }));
    }
    return [
      { month: String(currentYear), sales: parseFloat(kpis.totalCollected || 0), purchase: parseFloat(kpis.totalExpenses || 0) }
    ];
  }, [data?.yearlyOverview, currentYear, kpis.totalCollected, kpis.totalExpenses]);

  const chartData = chartPeriod === 'yearly' ? yearlyChartData : monthlyChartData;

  const recentActivityList = data?.recentActivity || [];
  const upcomingAppointmentsList = data?.upcomingAppointments || [];
  const lowStockList = data?.lowStockAlerts || [];
  const expiryList = data?.expiryAlerts || [];

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* EXECUTIVE CLINICAL BANNER WITH ELEGANT FLORAL GRAPHICS & ACTION BUTTONS */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-white via-[#F4FAFF] to-[#EBF6FE] dark:from-[#102746] dark:via-[#132f54] dark:to-[#0f233d] border border-[#D5E6F7] dark:border-[#1E3A63] p-4 sm:p-5 shadow-sm">
          {/* Subtle glowing translucent cyan flower petals in the upper-right background */}
          <div className="absolute -right-6 -top-8 w-44 h-44 opacity-25 dark:opacity-20 pointer-events-none transition-transform hover:scale-105">
            <FloralPetals />
          </div>
          {/* Matching subtle floral decoration in the upper-left top area */}
          <div className="absolute -left-6 -top-8 w-36 h-36 opacity-20 dark:opacity-15 pointer-events-none select-none z-0 rotate-180" aria-hidden="true">
            <FloralPetals className="w-full h-full" />
          </div>
          <div className="absolute right-48 -bottom-10 w-28 h-28 opacity-15 pointer-events-none">
            <FloralPetals />
          </div>

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#08C5CF]/15 text-[#08C5CF] border border-[#08C5CF]/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#08C5CF] animate-pulse"></span>
                  Live Clinical System
                </span>
                <span className="text-[11px] text-[#657A9D] dark:text-slate-400 font-medium">
                  ERP Dost / Executive Dashboard
                </span>
              </div>
              <h1 className="text-[20px] sm:text-[22px] font-bold text-[#10234F] dark:text-white tracking-tight leading-snug">
                Executive Clinical & Healthcare Dashboard
              </h1>
              <p className="text-[12px] text-[#657A9D] dark:text-slate-300 mt-1 leading-relaxed">
                Real-time operational workflow, patient consultations, pharmacy inventory, and authentic financial metrics.
              </p>
            </div>

            {/* Dashboard Quick Action Buttons (Height 36px, proper spacing, clear labels) */}
            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              <Link href="/patients">
                <Button size="md" variant="primary" className="shadow-md">
                  <UserPlus className="w-4 h-4" />
                  <span>Add Patient</span>
                </Button>
              </Link>
              <Link href="/billing">
                <Button size="md" variant="outline" className="bg-white/90 dark:bg-[#102746]">
                  <FileText className="w-4 h-4 text-[#08C5CF]" />
                  <span>New Bill</span>
                </Button>
              </Link>
              <Link href="/pharmacy">
                <Button size="md" variant="outline" className="bg-white/90 dark:bg-[#102746]">
                  <Package className="w-4 h-4 text-[#A879FF]" />
                  <span>Dispense</span>
                </Button>
              </Link>
              <Button
                size="md"
                variant="outline"
                iconOnly
                onClick={fetchDashboard}
                className="bg-white/90 dark:bg-[#102746]"
                title="Refresh live dashboard"
              >
                <RefreshCw className={`w-4 h-4 text-[#657A9D] ${loading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>
        </div>

        {/* Database Connection Error Notice */}
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-[#FF8178] text-xs font-semibold flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#FF8178]" />
              <span className="truncate">{error}</span>
            </div>
            <button
              onClick={fetchDashboard}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 transition-colors shrink-0 cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* 1. FIRST ROW: 4 EQUAL-WIDTH, EQUAL-HEIGHT KPI CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          <StatCard
            icon={Users}
            label="Today's Patients"
            value={kpis.todayPatients ?? 0}
            subtext="Real-time patient count"
            color="cyan"
          />
          <StatCard
            icon={Clock}
            label="Queue & Wait Time"
            value={`${kpis.waitingPatients ?? 0} waiting`}
            subtext={`Avg Wait: ~${kpis.avgWaitTime ?? 0} mins`}
            color="purple"
          />
          <StatCard
            icon={ShoppingBag}
            label="Today's Collections"
            value={`$${Number(kpis.todayCollected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            subtext="Cash & card receipts"
            color="mint"
          />
          <StatCard
            icon={TrendingUp}
            label="Net Financial Income"
            value={`$${Number(kpis.netIncome ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            subtext="Net revenue vs expenses"
            color="blue"
          />
        </div>

        {/* 2. SECOND ROW: ANALYTICS ROW (Balanced 7-col / 5-col Proportions, Ample Width for Both Cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* LEFT: Sale Statistics Card (7 cols) */}
          <Card className="lg:col-span-7 p-5 h-full min-h-[380px] flex flex-col justify-between">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-2 border-b border-[#E2EDF8]/70 dark:border-navy-800/70">
                <div>
                  <h3 className="section-title text-[14.5px] font-semibold text-[#10234F] dark:text-white flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#08C5CF]" />
                    Sale Statistics
                  </h3>
                  <p className="caption-text text-[11px] text-[#657A9D] mt-0.5">Your monthly &amp; yearly sales overview</p>
                </div>

                {/* Legend & Monthly/Yearly Selector */}
                <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="flex items-center gap-1.5 text-[#10234F] dark:text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#08C5CF]" /> Sales
                    </span>
                    <span className="flex items-center gap-1.5 text-[#10234F] dark:text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#A879FF]" /> Purchase
                    </span>
                  </div>

                  <div className="flex items-center p-0.5 bg-[#EAF3FF] dark:bg-navy-950 rounded-lg border border-[#E2EDF8] dark:border-navy-800">
                    <button
                      type="button"
                      onClick={() => setChartPeriod('monthly')}
                      className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                        chartPeriod === 'monthly'
                          ? 'bg-[#08C5CF] text-white shadow-sm'
                          : 'text-[#657A9D] hover:text-[#10234F]'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartPeriod('yearly')}
                      className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                        chartPeriod === 'yearly'
                          ? 'bg-[#08C5CF] text-white shadow-sm'
                          : 'text-[#657A9D] hover:text-[#10234F]'
                      }`}
                    >
                      Yearly
                    </button>
                  </div>
                </div>
              </div>

              {/* Smooth Area Chart */}
              <div className="h-[270px] w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartData}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#08C5CF" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#08C5CF" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="purchaseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#A879FF" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#A879FF" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2EDF8" opacity={0.8} />
                    <XAxis dataKey="month" stroke="#657A9D" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#657A9D" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} width={42} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#08C5CF',
                        borderRadius: '0.75rem',
                        color: '#10234F',
                        fontSize: '11px',
                        fontWeight: '600',
                        boxShadow: '0 4px 20px rgba(8,197,207,0.18)'
                      }}
                      formatter={(val, name) => [`$${Number(val).toLocaleString()}`, name === 'sales' ? 'Sales' : 'Purchase']}
                    />
                    <Area
                      type="natural"
                      dataKey="sales"
                      stroke="#08C5CF"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#salesGrad)"
                      dot={{ r: 3, fill: '#08C5CF', strokeWidth: 1.5, stroke: '#FFFFFF' }}
                    />
                    <Area
                      type="natural"
                      dataKey="purchase"
                      stroke="#A879FF"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#purchaseGrad)"
                      dot={{ r: 3, fill: '#A879FF', strokeWidth: 1.5, stroke: '#FFFFFF' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Card>

          {/* RIGHT: Profit Statistics Card (5 cols) — BALANCED, NO CLIPPING */}
          <Card className="lg:col-span-5 p-5 h-full min-h-[380px] flex flex-col justify-between">
            <div>
              {/* Header: Title & Filters (Compact Stack Prevents Overflow on Laptop Screens) */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 border-b border-[#E2EDF8]/70 dark:border-navy-800/70">
                <div className="min-w-0">
                  <h3 className="section-title text-[14.5px] font-semibold text-[#10234F] dark:text-white flex items-center gap-1.5 leading-tight">
                    <TrendingUp className="w-4 h-4 text-[#08C5CF]" />
                    Profit Statistics
                  </h3>
                  <p className="caption-text text-[11px] text-[#657A9D] mt-0.5">
                    Track clinical revenue &amp; profit
                  </p>
                </div>

                {/* Filter Pills */}
                <div className="shrink-0 flex items-center p-0.5 bg-[#EAF3FF] dark:bg-navy-950 rounded-lg text-[10px] font-medium border border-[#E2EDF8] dark:border-navy-800">
                  {['Daily', 'Weekly', 'Monthly', 'Yearly'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setProfitFilter(f.toLowerCase())}
                      className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer text-[10px] ${
                        profitFilter === f.toLowerCase()
                          ? 'bg-[#08C5CF] text-white font-semibold shadow-xs'
                          : 'text-[#657A9D] hover:text-[#10234F]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* Main Gauge & Metrics: Balanced 2-Column Responsive Layout */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center pt-2">
                {/* Donut Gauge: 5 Cols */}
                <div className="sm:col-span-5 flex items-center justify-center">
                  <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          cx="50%"
                          cy="50%"
                          innerRadius={42}
                          outerRadius={58}
                          startAngle={90}
                          endAngle={-270}
                          paddingAngle={0}
                          dataKey="value"
                        >
                          <Cell fill="#08C5CF" />
                          <Cell fill="#EAF3FF" opacity={0.7} />
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-[17px] font-bold text-[#10234F] dark:text-white leading-none">
                        {profitMarginVal}%
                      </span>
                      <span className="text-[9.5px] font-medium text-[#657A9D] mt-1">
                        Profit Margin
                      </span>
                    </div>
                  </div>
                </div>

                {/* Total Profit & Total Expense Metrics: 7 Cols */}
                <div className="sm:col-span-7 flex flex-col justify-center gap-2 min-w-0">
                  {/* Total Profit / Collections */}
                  <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8] dark:border-navy-800">
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-semibold text-[#657A9D]">Total Collected</span>
                      <span className="p-1 rounded-md bg-[#08C5CF]/15 text-[#08C5CF] shrink-0">
                        <Download className="w-3.5 h-3.5 rotate-180" />
                      </span>
                    </div>
                    <p className="text-[14.5px] font-bold text-[#10234F] dark:text-white mt-0.5">
                      ${Number(currentProfit.collected ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-[10.5px] font-semibold text-[#16C79A] mt-0.5">
                      {profitMarginVal > 0 ? `Margin: +${profitMarginVal}%` : 'Cash collected'}
                    </p>
                  </div>

                  {/* Total Expense */}
                  <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8] dark:border-navy-800">
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-semibold text-[#657A9D]">Total Expense</span>
                      <span className="p-1 rounded-md bg-[#A879FF]/15 text-[#A879FF] shrink-0">
                        <TrendingUp className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <p className="text-[14.5px] font-bold text-[#10234F] dark:text-white mt-0.5">
                      ${Number(currentProfit.expenses ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <p className="caption-text text-[10.5px] text-[#657A9D] mt-0.5">Dispensary overheads</p>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* 3. THIRD ROW: 4 BALANCED CARDS (Recent Activity, Upcoming Appointments, Clinical Alerts, Calendar & Medical Bag) */}
        {/* Responsive: 1-col on mobile, 2-col on tablet/laptop (prevents cramping on 1366x768), 4-col on full desktop (>=1536px) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4 items-stretch">
          {/* CARD 1: Recent Activity */}
          <Card className="h-full min-h-[285px] sm:min-h-[295px] p-4 flex flex-col justify-between">
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#E2EDF8]/60 dark:border-navy-800/60">
                <h3 className="card-title text-[13px] font-semibold text-[#10234F] dark:text-white flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[#08C5CF]" />
                  Recent Activity
                </h3>
                <Link href="/billing" className="text-[11px] font-semibold text-[#08C5CF] hover:text-[#06A0A9] transition-colors shrink-0">
                  View All →
                </Link>
              </div>

              {recentActivityList.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
                  <div className="w-8 h-8 rounded-full bg-[#EAF3FF] dark:bg-navy-800 text-[#08C5CF] flex items-center justify-center mb-1.5 shadow-xs">
                    <Activity className="w-4 h-4" />
                  </div>
                  <p className="text-[12px] font-semibold text-[#10234F] dark:text-slate-200">No recent activity recorded.</p>
                  <p className="caption-text text-[10.5px] text-[#657A9D] dark:text-slate-400 mt-0.5">Transactions will appear here</p>
                </div>
              ) : (
                <div className="space-y-2 flex-1">
                  {recentActivityList.slice(0, 3).map((item, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8]/80 dark:border-navy-800 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          item.type === 'sale'
                            ? 'bg-[#16C79A]/15 text-[#16C79A]'
                            : item.type === 'patient'
                            ? 'bg-[#A879FF]/15 text-[#A879FF]'
                            : 'bg-[#08C5CF]/15 text-[#08C5CF]'
                        }`}>
                          {item.type === 'sale' ? (
                            <ShoppingBag className="w-3.5 h-3.5" />
                          ) : item.type === 'patient' ? (
                            <Users className="w-3.5 h-3.5" />
                          ) : (
                            <Package className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#10234F] dark:text-white text-[12px] leading-tight truncate">{item.title}</p>
                          <p className="caption-text text-[11px] text-[#657A9D] leading-tight mt-0.5 truncate">{formatActivitySubtitle(item.subtitle)}</p>
                        </div>
                      </div>
                      <span className={`font-bold text-[12px] shrink-0 ${
                        item.type === 'sale' ? 'text-[#16C79A]' : item.type === 'stock' ? 'text-[#08C5CF]' : 'text-[#657A9D]'
                      }`}>
                        {item.amount}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="pt-2 border-t border-[#E2EDF8]/50 dark:border-navy-800/50 flex items-center justify-end mt-auto shrink-0">
              <Link href="/billing" className="text-[11px] font-semibold text-[#08C5CF] hover:underline">
                Open Billing Ledger →
              </Link>
            </div>
          </Card>

          {/* CARD 2: Upcoming Appointments */}
          <Card className="h-full min-h-[285px] sm:min-h-[295px] p-4 flex flex-col justify-between">
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#E2EDF8]/60 dark:border-navy-800/60">
                <h3 className="card-title text-[13px] font-semibold text-[#10234F] dark:text-white flex items-center gap-1.5">
                  <CalendarIcon className="w-4 h-4 text-[#A879FF]" />
                  Upcoming Appointments
                </h3>
                <Link href="/appointments" className="text-[11px] font-semibold text-[#08C5CF] hover:text-[#06A0A9] transition-colors shrink-0">
                  View All →
                </Link>
              </div>

              {upcomingAppointmentsList.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
                  <div className="w-8 h-8 rounded-full bg-[#EAF3FF] dark:bg-navy-800 text-[#A879FF] flex items-center justify-center mb-1.5 shadow-xs">
                    <CalendarIcon className="w-4 h-4" />
                  </div>
                  <p className="text-[12px] font-semibold text-[#10234F] dark:text-slate-200">No upcoming appointments scheduled.</p>
                  <p className="caption-text text-[10.5px] text-[#657A9D] dark:text-slate-400 mt-0.5">Scheduled visits will appear here</p>
                </div>
              ) : (
                <div className="space-y-2 flex-1">
                  {upcomingAppointmentsList.slice(0, 3).map((apt, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8]/80 dark:border-navy-800 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="w-7 h-7 rounded-full bg-[#EAF3FF] dark:bg-navy-800 text-[#08C5CF] flex items-center justify-center shrink-0 font-bold text-[11px]">
                          {apt.patient_name ? apt.patient_name.charAt(0).toUpperCase() : 'P'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#10234F] dark:text-white text-[12px] leading-tight truncate">{apt.patient_name}</p>
                          <p className="caption-text text-[11px] text-[#657A9D] leading-tight mt-0.5 truncate">{apt.specialty || apt.reason || 'General Checkup'}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="block font-bold text-[11px] text-[#10234F] dark:text-slate-200">
                          {formatSlotTime(apt.slot_time)}
                        </span>
                        <Badge variant={apt.status?.toLowerCase() === 'confirmed' ? 'mint' : 'peach'} size="sm" className="mt-0.5 text-[9px] px-1.5 py-0 capitalize">
                          {apt.status || 'Pending'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="pt-2 border-t border-[#E2EDF8]/50 dark:border-navy-800/50 flex items-center justify-end mt-auto shrink-0">
              <Link href="/appointments" className="text-[11px] font-semibold text-[#08C5CF] hover:underline">
                View Calendar Roster →
              </Link>
            </div>
          </Card>

          {/* CARD 3: Clinical & Stock Alerts */}
          <Card className="h-full min-h-[285px] sm:min-h-[295px] p-4 flex flex-col justify-between">
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#E2EDF8]/60 dark:border-navy-800/60">
                <div className="flex items-center gap-1.5 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  <h3 className="card-title text-[13px] font-semibold text-[#10234F] dark:text-white truncate">
                    Clinical Alerts
                  </h3>
                </div>
                <div className="flex items-center p-0.5 bg-[#EAF3FF] dark:bg-navy-950 rounded-lg text-[10px] shrink-0">
                  <button
                    type="button"
                    onClick={() => setAlertTab('stock')}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                      alertTab === 'stock' ? 'bg-[#08C5CF] text-white shadow-xs' : 'text-[#657A9D]'
                    }`}
                  >
                    Stock ({lowStockList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertTab('expiry')}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                      alertTab === 'expiry' ? 'bg-[#08C5CF] text-white shadow-xs' : 'text-[#657A9D]'
                    }`}
                  >
                    Expiry ({expiryList.length})
                  </button>
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-center min-h-0">
                {alertTab === 'stock' ? (
                  lowStockList.length > 0 ? (
                    <div className="space-y-2">
                      {lowStockList.slice(0, 3).map((item, idx) => (
                        <div key={idx} className="p-2 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8]/80 dark:border-navy-800 flex items-center justify-between text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#10234F] dark:text-white truncate text-[12px]">{item.brand_name}</p>
                            <p className="caption-text text-[10px] text-[#657A9D] truncate">Min Reorder: {item.min_reorder_level}</p>
                          </div>
                          <Badge variant="danger" size="sm" className="shrink-0 ml-1">
                            {item.total_stock} Left
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-5 flex flex-col items-center justify-center text-center">
                      <div className="w-8 h-8 rounded-full bg-[#16C79A]/15 text-[#16C79A] flex items-center justify-center mb-1.5 shadow-xs">
                        <CheckCircle2 className="w-4.5 h-4.5" />
                      </div>
                      <p className="text-[12px] font-semibold text-[#10234F] dark:text-slate-200">All stock levels healthy</p>
                      <p className="caption-text text-[10px] text-[#657A9D] mt-0.5">No critical shortages reported</p>
                    </div>
                  )
                ) : (
                  expiryList.length > 0 ? (
                    <div className="space-y-2">
                      {expiryList.slice(0, 3).map((item, idx) => (
                        <div key={idx} className="p-2 rounded-xl bg-[#F8FAFC] dark:bg-navy-900/40 border border-[#E2EDF8]/80 dark:border-navy-800 flex items-center justify-between text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#10234F] dark:text-white truncate text-[12px]">{item.brand_name}</p>
                            <p className="caption-text text-[10px] text-[#657A9D] truncate">Batch: {item.batch_number}</p>
                          </div>
                          <Badge variant="warning" size="sm" className="shrink-0 ml-1">
                            {item.expiry_date ? String(item.expiry_date).substring(0, 10) : 'Soon'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-5 flex flex-col items-center justify-center text-center">
                      <div className="w-8 h-8 rounded-full bg-[#16C79A]/15 text-[#16C79A] flex items-center justify-center mb-1.5 shadow-xs">
                        <CheckCircle2 className="w-4.5 h-4.5" />
                      </div>
                      <p className="text-[12px] font-semibold text-[#10234F] dark:text-slate-200">No medicines near expiry</p>
                      <p className="caption-text text-[10px] text-[#657A9D] mt-0.5">All active batches verified safe</p>
                    </div>
                  )
                )}
              </div>
            </div>
            <div className="pt-2 border-t border-[#E2EDF8]/50 dark:border-navy-800/50 flex items-center justify-end mt-auto shrink-0">
              <Link href="/pharmacy" className="text-[11px] font-semibold text-[#08C5CF] hover:underline">
                Manage Pharmacy Stock →
              </Link>
            </div>
          </Card>

          {/* CARD 4: Dynamic Interactive Calendar & Smart Healthcare Section with 3D Medical Bag */}
          <Card className="h-full min-h-[285px] sm:min-h-[295px] p-4 flex flex-col justify-between relative overflow-hidden">
            <div>
              {/* Dynamic Month Header with Integrated Working Navigation in Single Line */}
              <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-[#E2EDF8]/60 dark:border-navy-800/60">
                <h3 className="card-title text-[13px] font-semibold text-[#10234F] dark:text-white flex items-center gap-1.5">
                  <CalendarIcon className="w-4 h-4 text-[#08C5CF]" />
                  Calendar
                </h3>
                <div className="flex items-center gap-1 text-[11px] font-bold text-[#10234F] dark:text-white">
                  <span>{monthName}</span>
                  <div className="flex items-center ml-1">
                    <button
                      type="button"
                      onClick={handlePrevMonth}
                      title="Previous month"
                      className="p-0.5 rounded text-slate-500 hover:text-slate-800 hover:bg-[#EAF3FF] dark:hover:bg-navy-800 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextMonth}
                      title="Next month"
                      className="p-0.5 rounded text-slate-500 hover:text-slate-800 hover:bg-[#EAF3FF] dark:hover:bg-navy-800 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 7-column weekday headers */}
              <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-semibold text-[#657A9D] mb-1">
                <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
              </div>

              {/* Dynamic 7-column days grid */}
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold mb-2">
                {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-5" />
                ))}
                {Array.from({ length: totalDaysInMonth }).map((_, i) => {
                  const day = i + 1;
                  const isSelected = selectedDay === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`h-5 w-5 mx-auto flex items-center justify-center rounded-full text-[10px] transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#08C5CF] text-white font-bold shadow-[0_0_8px_rgba(8,197,207,0.45)]'
                          : 'text-[#10234F] dark:text-slate-300 hover:bg-[#EAF3FF] dark:hover:bg-navy-800'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Smart Healthcare Compact Decorative Card featuring the 3D-Style Medical Bag */}
            <div className="p-2 rounded-xl bg-gradient-to-r from-[#EAF3FF] to-[#E4F9FC] dark:from-navy-900 dark:to-navy-800 border border-[#E2EDF8] dark:border-navy-700 relative overflow-hidden flex items-center justify-between mt-auto">
              <FloralPetals className="absolute -bottom-6 -right-6 w-14 h-14 opacity-40 pointer-events-none" />

              <div className="relative z-10 flex-1 min-w-0 pr-2">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <div className="w-3.5 h-3.5 rounded bg-[#08C5CF] text-white flex items-center justify-center font-bold text-[8px] shadow-sm shrink-0">
                    <Plus className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <h4 className="text-[11px] font-bold text-[#10234F] dark:text-white leading-tight truncate">
                    Smart Healthcare
                  </h4>
                </div>
                <p className="caption-text text-[9px] text-[#657A9D] dark:text-slate-400 mb-1 font-medium truncate">
                  Better Tomorrow • Modern ERP
                </p>
                <Link
                  href="/reports"
                  className="inline-flex items-center gap-1 py-0.5 px-2 rounded-md bg-[#102746] text-white text-[9px] font-semibold hover:bg-[#102D50] transition-colors shadow-sm"
                >
                  Learn More →
                </Link>
              </div>

              {/* Small Medical Bag Graphic */}
              <div className="shrink-0 relative z-10">
                <MedicalBagGraphic className="w-12 h-10" />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
