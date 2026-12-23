'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  BarChart3, DollarSign, Stethoscope, Pill, FlaskConical, 
  Download, Printer, Filter, Calendar, RefreshCw 
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Pagination, usePagination, formatPKR } from '@/components/ui/UiElements';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function ReportsPage() {
  const [reportType, setReportType] = useState('financial');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      let url = `/api/reports?type=${reportType}`;
      if (fromDate) url += `&fromDate=${fromDate}`;
      if (toDate) url += `&toDate=${toDate}`;

      const res = await fetch(url);
      const json = await res.json();
      if (json.success) setData(json.data);
    } catch (err) {
      console.error('Error fetching report:', err);
    } finally {
      setLoading(false);
    }
  }, [reportType, fromDate, toDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);


  const pharmacyStockPagination = usePagination(data?.stockValuation || [], 25);
  const labVolumesPagination = usePagination(data?.testVolumes || [], 25);

  const handleExportCSV = () => {
    if (!data) return;
    let csvContent = 'data:text/csv;charset=utf-8,';

    if (reportType === 'financial' && data.totals) {
      csvContent += 'Metric,Amount (Rs.)\n';
      csvContent += `Total Billed,${data.totals.totalBilled}\n`;
      csvContent += `Total Collected,${data.totals.totalCollected}\n`;
      csvContent += `Outstanding Receivables,${data.totals.totalReceivable}\n`;
      csvContent += `Total Expenses,${data.totals.totalExpenses}\n`;
      csvContent += `Net Financial Income,${data.totals.netIncome}\n`;
    } else if (reportType === 'pharmacy' && data.stockValuation) {
      csvContent += 'Brand Name,Generic Name,Category,Current Stock,Min Reorder,Cost Value (Rs.),Retail Value (Rs.)\n';
      data.stockValuation.forEach((s) => {
        csvContent += `"${s.brand_name}","${s.generic_name}","${s.category}",${s.current_stock},${s.min_reorder_level},${s.cost_value},${s.retail_value}\n`;
      });
    } else if (reportType === 'clinical' && data.visitsByDoctor) {
      csvContent += 'Doctor,Specialty,Visits Count\n';
      data.visitsByDoctor.forEach((d) => {
        csvContent += `"${d.doctor_name}","${d.specialty}",${d.visit_count}\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Dispensary_ERP_${reportType}_Report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          stacked
          title="Executive Clinical & Financial Analytics"
          subtitle="Calculated entirely from live database records with date range filters and CSV export"
          breadcrumb="Analytics / Reports"
          actions={
            <div className="flex flex-wrap items-center gap-2.5 no-print">
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5 mr-1" /> Print Report
              </Button>
              <Button variant="primary" size="sm" onClick={handleExportCSV}>
                <Download className="w-3.5 h-3.5 mr-1" /> Export CSV / Excel
              </Button>
            </div>
          }
        />

        {/* Filter Controls Bar */}
        <div className="bg-white dark:bg-[#0E1B33]/80 p-4 rounded-xl border border-slate-200 dark:border-navy-700 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs no-print">
          <div>
            <label className={labelCls}>Report Domain</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className={`${inputCls} font-semibold`}
            >
              <option value="financial">Financial & Collection Telemetry</option>
              <option value="clinical">Clinical OPD & Physician Productivity</option>
              <option value="pharmacy">Pharmacy Stock Valuation & Movements</option>
              <option value="laboratory">Laboratory Diagnostic Volumes & Flags</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="flex items-end">
            <Button variant="outline" size="sm" onClick={() => { setFromDate(''); setToDate(''); }} className="w-full">
              Reset Period
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <LoadingSpinner text="Generating real-time reports from database..." />
          </div>
        ) : (
          <>
            {/* 1. Financial Report */}
            {reportType === 'financial' && data?.totals && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <Card className="text-center">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase block">Total Billed</span>
                    <span className="text-[17px] font-bold font-mono text-slate-900 dark:text-slate-100 mt-1 block">Rs. {data.totals.totalBilled.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">{data.totals.invoiceCount} invoices</span>
                  </Card>

                  <Card className="text-center">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase block">Total Collected</span>
                    <span className="text-[17px] font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">Rs. {data.totals.totalCollected.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </Card>

                  <Card className="text-center">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase block">Receivables Due</span>
                    <span className="text-[17px] font-bold font-mono text-rose-600 dark:text-rose-400 mt-1 block">Rs. {data.totals.totalReceivable.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </Card>

                  <Card className="text-center">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase block">Operating Expenses</span>
                    <span className="text-[17px] font-bold font-mono text-slate-700 dark:text-slate-300 mt-1 block">Rs. {data.totals.totalExpenses.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </Card>

                  <Card className="text-center bg-teal-50/50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800">
                    <span className="text-[10px] text-teal-700 dark:text-[#087F8C] font-bold uppercase block">Net Income</span>
                    <span className="text-[17px] font-bold font-mono text-teal-900 dark:text-teal-200 mt-1 block">Rs. {data.totals.netIncome.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    {Number(data.totals.totalEmployeeBenefitWaived || 0) > 0 && (
                      <span className="text-[10px] text-teal-700 dark:text-teal-300 block mt-0.5">
                        Employee Benefit Waived: Rs. {Number(data.totals.totalEmployeeBenefitWaived).toLocaleString('en-US', { minimumFractionDigits: 2 })} ({data.totals.employeeBenefitCount || 0})
                      </span>
                    )}
                  </Card>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card noPadding>
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-navy-700">
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Revenue Collected by Department</h3>
                    </div>
                    <div className="overflow-x-auto rounded-[14px]">
                      <table className="w-full text-left text-xs min-w-[450px]">
                        <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                          <tr>
                            <th className="py-2.5 px-3 uppercase tracking-wider">Service Category</th>
                            <th className="py-2.5 px-3 uppercase tracking-wider text-right">Billed</th>
                            <th className="py-2.5 px-3 uppercase tracking-wider text-right">Collected</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {data.revenueByType?.map((r, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                              <td className="py-2 px-3 uppercase font-bold text-slate-800 dark:text-slate-200">{r.invoice_type}</td>
                              <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-400">Rs. {parseFloat(r.billed).toFixed(2)}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">Rs. {parseFloat(r.collected).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>

                  <Card noPadding>
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-navy-700">
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Expenses by Category</h3>
                    </div>
                    <div className="overflow-x-auto rounded-[14px]">
                      <table className="w-full text-left text-xs min-w-[400px]">
                        <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                          <tr>
                            <th className="py-2.5 px-3 uppercase tracking-wider">Expense Category</th>
                            <th className="py-2.5 px-3 uppercase tracking-wider text-right">Total Amount (Rs.)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {data.expensesByCategory?.map((e, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                              <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200">{e.expense_category}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">Rs. {parseFloat(e.total).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {/* 2. Clinical Report */}
            {reportType === 'clinical' && data && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card noPadding>
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-navy-700">
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Physician Consultation Volumes</h3>
                  </div>
                  <div className="overflow-x-auto rounded-[14px]">
                    <table className="w-full text-left text-xs min-w-[450px]">
                      <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                        <tr>
                          <th className="py-2.5 px-3 uppercase tracking-wider">Specialist Doctor</th>
                          <th className="py-2.5 px-3 uppercase tracking-wider">Specialty</th>
                          <th className="py-2.5 px-3 uppercase tracking-wider text-right">Completed Visits</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {data.visitsByDoctor?.map((d, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                            <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">{d.doctor_name}</td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{d.specialty}</td>
                            <td className="py-2 px-3 text-right font-bold text-teal-700 dark:text-[#087F8C]">{d.visit_count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <Card noPadding>
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-navy-700">
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Top Clinical Diagnoses Frequency</h3>
                  </div>
                  <div className="overflow-x-auto rounded-[14px]">
                    <table className="w-full text-left text-xs min-w-[400px]">
                      <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                        <tr>
                          <th className="py-2.5 px-3 uppercase tracking-wider">Diagnosis</th>
                          <th className="py-2.5 px-3 uppercase tracking-wider text-right">Cases Logged</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {data.topDiagnoses?.map((dx, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                            <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">{dx.diagnosis}</td>
                            <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-slate-100">{dx.frequency}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}

            {/* 3. Pharmacy Report */}
            {reportType === 'pharmacy' && data?.stockValuation && (
              <Card noPadding>
                <div className="px-4 py-3 border-b border-slate-200 dark:border-navy-700">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Comprehensive Pharmacy Stock Valuation Ledger</h3>
                </div>
                <div className="overflow-x-auto rounded-[14px]">
                  <table className="w-full text-left text-xs min-w-[750px]">
                    <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-2.5 px-3 uppercase tracking-wider">Brand Name</th>
                        <th className="py-2.5 px-3 uppercase tracking-wider">Generic Name</th>
                        <th className="py-2.5 px-3 uppercase tracking-wider">Form</th>
                        <th className="py-2.5 px-3 uppercase tracking-wider text-center">Current Stock</th>
                        <th className="py-2.5 px-3 uppercase tracking-wider text-right">Cost Value (Rs.)</th>
                        <th className="py-2.5 px-3 uppercase tracking-wider text-right">Retail Value (Rs.)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {pharmacyStockPagination.paginatedItems.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">{s.brand_name}</td>
                          <td className="py-2 px-3 text-slate-500 dark:text-slate-400">{s.generic_name}</td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{s.category}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold text-slate-800 dark:text-slate-200">{s.current_stock}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-400">Rs. {parseFloat(s.cost_value).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-teal-700 dark:text-[#087F8C]">Rs. {parseFloat(s.retail_value).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <Pagination
                    page={pharmacyStockPagination.page}
                    totalPages={pharmacyStockPagination.totalPages}
                    total={pharmacyStockPagination.total}
                    limit={pharmacyStockPagination.limit}
                    onPageChange={pharmacyStockPagination.setPage}
                    onLimitChange={pharmacyStockPagination.setLimit}
                    limits={[10, 25, 50, 100]}
                  />
                </div>
              </Card>
            )}

            {/* 4. Laboratory Report */}
            {reportType === 'laboratory' && data?.testVolumes && (
              <Card noPadding>
                <div className="px-4 py-3 border-b border-slate-200 dark:border-navy-700">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Laboratory Test Investigation Volumes & Flag Analysis</h3>
                </div>
                <div className="overflow-x-auto rounded-[14px]">
                  <table className="w-full text-left text-xs min-w-[750px]">
                    <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-2.5 px-3 uppercase tracking-wider">Diagnostic Test</th>
                        <th className="py-2.5 px-3 uppercase tracking-wider">Category</th>
                        <th className="py-2.5 px-3 uppercase tracking-wider text-center">Total Orders</th>
                        <th className="py-2.5 px-3 uppercase tracking-wider text-center">Abnormal Results</th>
                        <th className="py-2.5 px-3 uppercase tracking-wider text-center">Critical Flags</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {labVolumesPagination.paginatedItems.map((t, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">{t.test_name}</td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{t.category}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold text-slate-900 dark:text-slate-100">{t.total_tests_ordered}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold text-amber-600 dark:text-amber-400">{t.abnormal_count}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold text-rose-600 dark:text-rose-400">{t.critical_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
