'use client';
import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Receipt, DollarSign, Lock, Unlock, Printer,
  Search, AlertCircle
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect, Pagination, usePagination, formatPKR, PrerequisiteAlert } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { PrintInvoice } from '@/components/print/PrintTemplates';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

function BillingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [invoices, setInvoices] = useState([]);
  const [activeShift, setActiveShift] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [selectedInvoiceForPay, setSelectedInvoiceForPay] = useState(null);
  const [selectedInvoiceForRefund, setSelectedInvoiceForRefund] = useState(null);
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [selectedPrintInvoice, setSelectedPrintInvoice] = useState(null);

  // Payment form
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payError, setPayError] = useState('');

  // Refund form
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundMethod, setRefundMethod] = useState('cash');
  const [submittingRefund, setSubmittingRefund] = useState(false);
  const [refundError, setRefundError] = useState('');

  // Shift form
  const [shiftAmount, setShiftAmount] = useState('');
  const [shiftNotes, setShiftNotes] = useState('');
  const [shiftSubmitting, setShiftSubmitting] = useState(false);

  // RC11 Patient Advances & Credit Notes
  const ALLOWED_TABS = ['invoices', 'advances', 'credit_notes'];
  const rawTab = searchParams.get('tab');
  const activeTab = ALLOWED_TABS.includes(rawTab) ? rawTab : 'invoices';
  const setActiveTab = (nextTab) => {
    const target = ALLOWED_TABS.includes(nextTab) ? nextTab : 'invoices';
    router.push(target === 'invoices' ? '/billing' : `/billing?tab=${target}`, { scroll: false });
  };
  const [advances, setAdvances] = useState([]);
  const [creditNotes, setCreditNotes] = useState([]);
  const [patientsList, setPatientsList] = useState([]);
  const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);
  const [isApplyAdvModalOpen, setIsApplyAdvModalOpen] = useState(false);
  const [isRefundAdvModalOpen, setIsRefundAdvModalOpen] = useState(false);
  const [isCreditNoteModalOpen, setIsCreditNoteModalOpen] = useState(false);
  const [advForm, setAdvForm] = useState({ patient_id: '', amount: '', payment_method: 'cash', notes: '' });
  const [applyAdvForm, setApplyAdvForm] = useState({ advance_id: '', invoice_id: '', amount: '' });
  const [refundAdvForm, setRefundAdvForm] = useState({ advance_id: '', advance_number: '', max_amount: 0, amount: '', payment_method: 'cash', reference_number: '', notes: '' });
  const [cnForm, setCnForm] = useState({ invoice_id: '', reason: '', amount: '' });
  const [rc11Error, setRc11Error] = useState('');
  const [rc11Success, setRc11Success] = useState('');

  const invPagination = usePagination(invoices, 25);
  const advPagination = usePagination(advances, 25);
  const cnPagination = usePagination(creditNotes, 25);

  const fetchInvoices = useCallback(async () => {
    try {
      setLoading(true);
      let url = `/api/billing/invoices?search=${encodeURIComponent(search)}`;
      if (statusFilter) url += `&status=${statusFilter}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.success) setInvoices(json.data || []);
    } catch (err) {
      console.error('Error fetching invoices:', err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  const fetchActiveShift = useCallback(async () => {
    try {
      const res = await fetch('/api/billing/shifts?active=1');
      const json = await res.json();
      if (json.success) setActiveShift(json.data || null);
    } catch (err) {
      console.error('Error fetching shift:', err);
    }
  }, []);

  const fetchBillingExtras = useCallback(async () => {
    try {
      const [advR, cnR, patR] = await Promise.all([
        fetch('/api/billing/advances'),
        fetch('/api/billing/credit-notes'),
        fetch('/api/patients?limit=100'),
      ]);
      const [advJ, cnJ, patJ] = await Promise.all([advR.json(), cnR.json(), patR.json()]);
      if (advJ.success) setAdvances(advJ.data || []);
      if (cnJ.success) setCreditNotes(cnJ.data || []);
      if (patJ.success) setPatientsList(patJ.data?.patients || []);
    } catch (err) {
      console.error('Error fetching billing extras:', err);
    }
  }, []);

  useEffect(() => {
    fetchActiveShift();
    fetchInvoices();
    fetchBillingExtras();
  }, [fetchActiveShift, fetchInvoices, fetchBillingExtras]);

  const handleCollectAdvance = async (e) => {
    e.preventDefault();
    setRc11Error('');
    if (!advForm.patient_id) {
      return setRc11Error('Please select a patient.');
    }
    try {
      const r = await fetch('/api/billing/advances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'collect', patient_id: parseInt(advForm.patient_id, 10), amount: parseFloat(advForm.amount), payment_method: advForm.payment_method, notes: advForm.notes }),
      });
      const j = await r.json();
      if (!r.ok || !j.success) return setRc11Error(extractFriendlyError(j, 'Advance collection failed'));
      setRc11Success(`Advance ${j.data?.advanceNumber || ''} collected!`);
      setIsAdvanceModalOpen(false);
      setAdvForm({ patient_id: '', amount: '', payment_method: 'cash', notes: '' });
      fetchBillingExtras();
    } catch (err) { setRc11Error(err.message); }
  };

  const handleApplyAdvance = async (e) => {
    e.preventDefault();
    setRc11Error('');
    if (!applyAdvForm.invoice_id) {
      return setRc11Error('Please select an unpaid invoice.');
    }
    try {
      const r = await fetch('/api/billing/advances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'apply', advance_id: parseInt(applyAdvForm.advance_id, 10), invoice_id: parseInt(applyAdvForm.invoice_id, 10), amount: parseFloat(applyAdvForm.amount) }),
      });
      const j = await r.json();
      if (!r.ok || !j.success) return setRc11Error(extractFriendlyError(j, 'Advance application failed'));
      setRc11Success('Advance applied to invoice!');
      setIsApplyAdvModalOpen(false);
      fetchInvoices();
      fetchBillingExtras();
    } catch (err) { setRc11Error(err.message); }
  };

  const handleRefundAdvance = (adv) => {
    setRc11Error('');
    setRefundAdvForm({
      advance_id: adv.id,
      advance_number: adv.advance_number,
      max_amount: parseFloat(adv.remaining_amount || 0),
      amount: parseFloat(adv.remaining_amount || 0).toFixed(2),
      payment_method: adv.payment_method || 'cash',
      reference_number: '',
      notes: '',
    });
    setIsRefundAdvModalOpen(true);
  };

  const handleSubmitAdvanceRefund = async (e) => {
    e.preventDefault();
    setRc11Error('');
    try {
      const amt = parseFloat(refundAdvForm.amount);
      if (!amt || amt <= 0) return setRc11Error('Enter a positive refund amount');
      const r = await fetch('/api/billing/advances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'refund',
          advance_id: refundAdvForm.advance_id,
          amount: amt,
          payment_method: refundAdvForm.payment_method,
          reference_number: refundAdvForm.reference_number || null,
          notes: refundAdvForm.notes || null,
        }),
      });
      const j = await r.json();
      if (!r.ok || !j.success) return setRc11Error(j.message || 'Advance refund failed');
      setRc11Success(`Refund ${j.data?.refundNumber || ''} (Rs. ${amt.toFixed(2)} via ${refundAdvForm.payment_method}) posted!`);
      setIsRefundAdvModalOpen(false);
      fetchBillingExtras();
    } catch (err) {
      setRc11Error(err.message);
    }
  };

  const handleCreateCreditNote = async (e) => {
    e.preventDefault();
    setRc11Error('');
    if (!cnForm.invoice_id) {
      return setRc11Error('Please select an original invoice.');
    }
    try {
      const r = await fetch('/api/billing/credit-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoice_id: parseInt(cnForm.invoice_id, 10),
          reason: cnForm.reason,
          items: [{ item_type: 'consultation', item_name: cnForm.reason || 'Credit Adjustment', quantity: 1, unit_price: parseFloat(cnForm.amount) }],
        }),
      });
      const j = await r.json();
      if (!r.ok || !j.success) return setRc11Error(extractFriendlyError(j, 'Credit note creation failed'));
      setRc11Success(`Credit Note ${j.data?.creditNoteNumber || ''} posted!`);
      setIsCreditNoteModalOpen(false);
      setCnForm({ invoice_id: '', reason: '', amount: '' });
      fetchInvoices();
      fetchBillingExtras();
    } catch (err) { setRc11Error(err.message); }
  };

  const handleOpenPayment = (inv) => {
    setSelectedInvoiceForPay(inv);
    setPayAmount(parseFloat(inv.balance_amount).toFixed(2));
    setPayMethod('cash');
    setPayRef('');
    setPayNotes('');
    setPayError('');
  };

  const handleOpenRefund = (inv) => {
    setSelectedInvoiceForRefund(inv);
    setRefundAmount(parseFloat(inv.paid_amount || 0).toFixed(2));
    setRefundReason('');
    setRefundMethod('cash');
    setRefundError('');
  };

  const handleRefundSubmit = async (e) => {
    e.preventDefault();
    setRefundError('');
    setSubmittingRefund(true);
    try {
      const res = await fetch('/api/billing/refunds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoice_id: selectedInvoiceForRefund.id,
          refund_amount: parseFloat(refundAmount),
          reason: refundReason,
          payment_method: refundMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || data.error || 'Failed to process refund');
      setSelectedInvoiceForRefund(null);
      fetchInvoices();
    } catch (err) {
      setRefundError(err.message);
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handlePostPayment = async (e) => {
    e.preventDefault();
    setPayError('');
    setSubmittingPay(true);

    try {
      const res = await fetch('/api/billing/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoice_id: selectedInvoiceForPay.id,
          amount: parseFloat(payAmount),
          payment_method: payMethod,
          reference_number: payRef || null,
          notes: payNotes || null,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setPayError(json.message || 'Payment processing failed');
      } else {
        setSelectedInvoiceForPay(null);
        fetchInvoices();
        fetchActiveShift();
      }
    } catch (err) {
      setPayError(err.message);
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleToggleShift = async (action) => {
    setShiftSubmitting(true);
    try {
      if (action === 'open') {
        await fetch('/api/billing/shifts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ opening_amount: parseFloat(shiftAmount) || 0, notes: shiftNotes }),
        });
      } else {
        await fetch('/api/billing/shifts', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ closing_amount: parseFloat(shiftAmount) || 0, notes: shiftNotes }),
        });
      }
      setIsShiftModalOpen(false);
      setShiftAmount('');
      setShiftNotes('');
      fetchActiveShift();
    } catch (err) {
      console.error('Shift action error:', err);
    } finally {
      setShiftSubmitting(false);
    }
  };

  const handleOpenPrintInvoice = async (invoiceId) => {
    try {
      const res = await fetch(`/api/billing/invoices/${invoiceId}`);
      const json = await res.json();
      if (json.success) setSelectedPrintInvoice(json.data);
    } catch (err) {
      console.error('Error fetching invoice details for print:', err);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          stacked
          title="Billing, POS & Cash Management"
          subtitle="Workflow E: Consolidated invoices, payment postings, automated double-entry ledger & drawer shifts"
          breadcrumb="Financial / Billing"
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="outline" size="md" onClick={() => { setRc11Error(''); setIsAdvanceModalOpen(true); }}>
                + Collect Advance
              </Button>
              <Button variant="outline" size="md" onClick={() => { setRc11Error(''); setIsCreditNoteModalOpen(true); }}>
                + Issue Credit Note
              </Button>
              <Button
                variant={activeShift ? 'outline' : 'secondary'}
                size="md"
                onClick={() => setIsShiftModalOpen(true)}
              >
                {activeShift ? (
                  <>
                    <Unlock className="w-4 h-4 mr-1.5 text-emerald-600 dark:text-emerald-400" /> Close Cash Shift
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 mr-1.5 text-amber-500" /> Open Cash Shift
                  </>
                )}
              </Button>
            </div>
          }
        />

        {rc11Success && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">{rc11Success}</div>
        )}
        {rc11Error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{rc11Error}</div>
        )}

        <Tabs
          tabs={[
            { id: 'invoices', label: 'Invoices & Settlements', badge: invoices.length || undefined },
            { id: 'advances', label: 'Patient Advances', badge: advances.length || undefined },
            { id: 'credit_notes', label: 'Credit Notes', badge: creditNotes.length || undefined },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {/* Cash Shift Banner */}
        {activeShift && (
          <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/80 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-bold text-emerald-950 dark:text-emerald-300">Active Cashier Shift Open:</span>
              <span className="text-emerald-800 dark:text-emerald-400 font-mono">Opening Cash: Rs. {parseFloat(activeShift.opening_amount).toFixed(2)}</span>
              <span className="text-slate-400">•</span>
              <span className="text-slate-600 dark:text-slate-400">Opened at: {new Date(activeShift.opened_at).toLocaleTimeString()}</span>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/50 px-2 py-0.5 rounded">
              Drawer Active
            </span>
          </div>
        )}

        {activeTab === 'invoices' && (
          <div className="space-y-4">
        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#0E1B33]/80 p-3 rounded-xl border border-slate-200 dark:border-navy-700 shadow-xs">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Invoice Number, Patient Name or MRN..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 dark:bg-[#102746] border border-slate-200 dark:border-navy-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#087F8C] text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-3 py-2 border border-slate-200 dark:border-navy-700 rounded-lg bg-slate-50 dark:bg-[#102746] text-slate-700 dark:text-slate-300 w-full sm:w-auto"
          >
            <option value="">All Statuses</option>
            <option value="unpaid">Unpaid</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="paid">Fully Paid</option>
          </select>
        </div>

        {/* Invoices Master Table */}
        <Card noPadding>
          <div className="overflow-x-auto rounded-[14px]">
            <table className="w-full text-left text-xs min-w-[1020px]">
              <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                <tr>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Invoice #</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">Date</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient Information</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Department / Type</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Grand Total</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Paid Amount</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Balance Due</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-center">Status</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="text-center py-10">
                      <LoadingSpinner text="Loading invoices..." />
                    </td>
                  </tr>
                ) : invoices.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="py-6">
                      <EmptyState
                        icon={Receipt}
                        title="No invoices found"
                        description="Invoices are automatically generated when consultations, prescriptions, lab orders or procedures are performed."
                      />
                    </td>
                  </tr>
                ) : (
                  invPagination.paginatedItems.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                      <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{inv.invoice_number}</td>
                      <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 font-mono text-[11px] whitespace-nowrap">
                        {new Date(inv.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 block">{inv.patient_name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{inv.mrn}</span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="uppercase text-[11px] font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#0E1B33] px-2 py-0.5 rounded">
                          {inv.invoice_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-slate-100 font-mono whitespace-nowrap">
                        {formatPKR(parseFloat(inv.grand_total))}
                        {inv.benefit_type === 'employee_free_treatment' && (
                          <span className="block text-[10px] text-teal-700 dark:text-teal-300 font-normal">
                            Orig: {formatPKR(parseFloat(inv.subtotal || 0))} • Waiver
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400 font-mono whitespace-nowrap">{formatPKR(parseFloat(inv.paid_amount))}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold font-mono text-rose-600 dark:text-rose-400 whitespace-nowrap">{formatPKR(parseFloat(inv.balance_amount))}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {inv.benefit_type === 'employee_free_treatment' ? (
                          <Badge variant="success">
                            Free Treatment
                          </Badge>
                        ) : (
                          <Badge variant={
                            inv.payment_status === 'paid' ? 'success' :
                            inv.payment_status === 'partially_paid' ? 'warning' : 'danger'
                          }>
                            {inv.payment_status.replace('_', ' ')}
                          </Badge>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {inv.payment_status !== 'paid' && (
                            <Button variant="primary" size="sm" onClick={() => handleOpenPayment(inv)}>
                              <DollarSign className="w-3.5 h-3.5 mr-0.5" /> Pay
                            </Button>
                          )}
                          {parseFloat(inv.paid_amount) > 0 && (
                            <Button variant="ghost" size="sm" onClick={() => handleOpenRefund(inv)} className="text-rose-600 hover:text-rose-700">
                              Refund
                            </Button>
                          )}
                          <Button variant="outline" size="sm" onClick={() => handleOpenPrintInvoice(inv.id)}>
                            <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Unified Pagination */}
          <Pagination
            page={invPagination.page}
            totalPages={invPagination.totalPages}
            total={invPagination.total}
            limit={invPagination.limit}
            onPageChange={invPagination.setPage}
            onLimitChange={invPagination.setLimit}
            limits={[10, 25, 50, 100]}
          />
        </Card>
          </div>
        )}

        {/* 1. Payment Modal */}
        <Modal
          isOpen={!!selectedInvoiceForPay}
          onClose={() => setSelectedInvoiceForPay(null)}
          title={selectedInvoiceForPay ? `Post Payment - ${selectedInvoiceForPay.invoice_number}` : ''}
          subtitle="Records payment, balances invoice and posts balanced double-entry accounting journal"
          size="md"
        >
          {selectedInvoiceForPay && (
            <form onSubmit={handlePostPayment} className="space-y-4 text-xs">
              {payError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{payError}</span>
                </div>
              )}

              <div className="p-3 bg-slate-50 dark:bg-[#0E1B33]/40 border border-slate-200 dark:border-navy-700 rounded-lg space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Patient:</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{selectedInvoiceForPay.patient_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Invoice Total:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">Rs. {parseFloat(selectedInvoiceForPay.grand_total).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Outstanding Balance:</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400 font-mono">Rs. {parseFloat(selectedInvoiceForPay.balance_amount).toFixed(2)}</span>
                </div>
              </div>

              <div>
                <label className={labelCls}>Payment Amount (Rs.) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={selectedInvoiceForPay.balance_amount}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className={`${inputCls} font-bold`}
                />
              </div>

              <div>
                <label className={labelCls}>Payment Method *</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className={`${inputCls} font-semibold`}
                >
                  <option value="cash">Cash (Drawer 1010)</option>
                  <option value="card">Credit / Debit Card (Bank 1020)</option>
                  <option value="bank_transfer">Direct Bank Transfer (Bank 1020)</option>
                  <option value="online">Online Payment Gateway</option>
                </select>
              </div>

              <div>
                <label className={labelCls}>Card / Bank Reference / Transaction ID</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="e.g. TXN-82910"
                  className={inputCls}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
                <Button variant="outline" size="sm" onClick={() => setSelectedInvoiceForPay(null)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={submittingPay}>
                  Confirm Payment & Post Journal
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* 2. Cash Shift Drawer Modal */}
        <Modal
          isOpen={isShiftModalOpen}
          onClose={() => setIsShiftModalOpen(false)}
          title={activeShift ? 'Close Cashier Shift & Reconcile' : 'Open Cashier Shift Drawer'}
          subtitle={activeShift ? 'Count closing cash and calculate discrepancies' : 'Enter starting opening float amount'}
          size="md"
        >
          <div className="space-y-4 text-xs">
            {activeShift && (
              <div className="p-3 bg-slate-50 dark:bg-[#0E1B33]/40 border border-slate-200 dark:border-navy-700 rounded-lg space-y-1">
                <p className="text-slate-700 dark:text-slate-300">Opening Float: <strong>Rs. {parseFloat(activeShift.opening_amount).toFixed(2)}</strong></p>
                <p className="text-slate-700 dark:text-slate-300">Opened: <strong>{new Date(activeShift.opened_at).toLocaleString()}</strong></p>
              </div>
            )}

            <div>
              <label className={labelCls}>
                {activeShift ? 'Actual Counted Cash in Drawer (Rs.)' : 'Opening Cash Float Amount (Rs.)'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={shiftAmount}
                onChange={(e) => setShiftAmount(e.target.value)}
                placeholder="0.00"
                className={`${inputCls} font-bold`}
              />
            </div>

            <div>
              <label className={labelCls}>Notes / Remarks</label>
              <input
                type="text"
                value={shiftNotes}
                onChange={(e) => setShiftNotes(e.target.value)}
                placeholder="Optional shift notes"
                className={inputCls}
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsShiftModalOpen(false)}>Cancel</Button>
              <Button
                variant="primary"
                size="sm"
                loading={shiftSubmitting}
                onClick={() => handleToggleShift(activeShift ? 'close' : 'open')}
              >
                {activeShift ? 'Close Shift' : 'Open Shift'}
              </Button>
            </div>
          </div>
        </Modal>

        {/* 3. Print Invoice Modal */}
        <Modal
          isOpen={!!selectedPrintInvoice}
          onClose={() => setSelectedPrintInvoice(null)}
          title="Print Official Invoice Receipt"
          subtitle="Customer billing receipt slip"
          size="lg"
        >
          {selectedPrintInvoice && (
            <PrintInvoice
              invoice={selectedPrintInvoice}
              onClose={() => setSelectedPrintInvoice(null)}
            />
          )}
        </Modal>
        {/* 4. Refund Modal */}
        <Modal
          isOpen={!!selectedInvoiceForRefund}
          onClose={() => setSelectedInvoiceForRefund(null)}
          title={selectedInvoiceForRefund ? `Process Refund — ${selectedInvoiceForRefund.invoice_number}` : ''}
          subtitle="Reverses invoice payment and automatically posts reversing double-entry accounting journal"
          size="md"
        >
          {refundError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{refundError}</span>
            </div>
          )}

          {selectedInvoiceForRefund && (
            <form onSubmit={handleRefundSubmit} className="space-y-4 text-xs">
              <div className="p-3 bg-slate-50 dark:bg-[#0E1B33] rounded-xl border border-slate-200 dark:border-navy-700 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block text-[10px]">Patient</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedInvoiceForRefund.patient_name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Total Paid So Far</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Rs. {parseFloat(selectedInvoiceForRefund.paid_amount || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div>
                <label className={labelCls}>Refund Amount (Rs.) *</label>
                <input
                  type="number"
                  step="0.01"
                  max={parseFloat(selectedInvoiceForRefund.paid_amount || 0)}
                  min="0.01"
                  required
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className={`${inputCls} font-bold text-rose-600 dark:text-rose-400`}
                />
              </div>

              <div>
                <label className={labelCls}>Refund Method</label>
                <select
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value)}
                  className={inputCls}
                >
                  <option value="cash">Cash Outflow</option>
                  <option value="card">Card Reversal</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label className={labelCls}>Reason for Refund *</label>
                <textarea
                  required
                  rows={2}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="e.g., Patient returned unconsumed medicine or service cancelled"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-800">
                <Button variant="outline" size="sm" type="button" onClick={() => setSelectedInvoiceForRefund(null)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={submittingRefund} className="bg-rose-600 hover:bg-rose-700 text-white">
                  {submittingRefund ? 'Processing...' : 'Confirm & Post Refund'}
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* Patient Advances Tab */}
        {activeTab === 'advances' && (
          <Card noPadding>
            <div className="overflow-x-auto rounded-[14px]">
              <table className="w-full text-left text-xs min-w-[900px]">
                <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Advance #</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Method</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right font-mono">Collected</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right font-mono">Remaining</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-center">Status</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {advances.length === 0 ? (
                    <tr><td colSpan="7" className="py-6 text-center text-slate-400">No patient advances recorded yet.</td></tr>
                  ) : advPagination.paginatedItems.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                      <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{a.advance_number}</td>
                      <td className="py-2.5 px-3 font-semibold">{a.patient_name || a.patient_id}</td>
                      <td className="py-2.5 px-3 capitalize whitespace-nowrap">{a.payment_method}</td>
                      <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">{formatPKR(parseFloat(a.original_amount ?? a.amount ?? 0))}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                        {formatPKR(parseFloat(a.remaining_amount || 0))}
                        {a.refunds && a.refunds.length > 0 && (
                          <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                            Refunded: {a.refunds.map((rf) => `${rf.refund_number} (${formatPKR(parseFloat(rf.refund_amount))} ${rf.payment_method})`).join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap"><Badge variant={a.status === 'active' ? 'success' : 'secondary'}>{a.status}</Badge></td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1">
                        {parseFloat(a.remaining_amount || 0) > 0 && (
                          <>
                            <Button variant="primary" size="xs" onClick={() => { setRc11Error(''); setApplyAdvForm({ advance_id: a.id, invoice_id: '', amount: parseFloat(a.remaining_amount).toFixed(2) }); setIsApplyAdvModalOpen(true); }}>Apply</Button>
                            <Button variant="outline" size="xs" onClick={() => handleRefundAdvance(a)}>Refund</Button>
                          </>
                        )}
                        <Button variant="outline" size="xs" onClick={() => window.print()}>Receipt</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={advPagination.page}
              totalPages={advPagination.totalPages}
              total={advPagination.total}
              limit={advPagination.limit}
              onPageChange={advPagination.setPage}
              onLimitChange={advPagination.setLimit}
              limits={[10, 25, 50, 100]}
            />
          </Card>
        )}

        {/* Credit Notes Tab */}
        {activeTab === 'credit_notes' && (
          <Card noPadding>
            <div className="overflow-x-auto rounded-[14px]">
              <table className="w-full text-left text-xs min-w-[850px]">
                <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Credit Note #</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Invoice #</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Reason</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right font-mono">Total Credit</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {creditNotes.length === 0 ? (
                    <tr><td colSpan="5" className="py-6 text-center text-slate-400">No credit notes issued yet.</td></tr>
                  ) : cnPagination.paginatedItems.map((cn) => (
                    <tr key={cn.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                      <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{cn.credit_note_number}</td>
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">{cn.invoice_number || cn.invoice_id}</td>
                      <td className="py-2.5 px-3">{cn.reason}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">{formatPKR(parseFloat(cn.total_amount || 0))}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap"><Button variant="outline" size="xs" onClick={() => window.print()}>Print CN</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={cnPagination.page}
              totalPages={cnPagination.totalPages}
              total={cnPagination.total}
              limit={cnPagination.limit}
              onPageChange={cnPagination.setPage}
              onLimitChange={cnPagination.setLimit}
              limits={[10, 25, 50, 100]}
            />
          </Card>
        )}

        {/* Collect Advance Modal */}
        <Modal isOpen={isAdvanceModalOpen} onClose={() => setIsAdvanceModalOpen(false)} title="Collect Patient Advance Deposit" subtitle="Records liability in 2040 Patient Advances & Deposits" size="md">
          <PrerequisiteAlert
            items={
              patientsList.length === 0
                ? [{ label: 'Patients', message: 'No patients available. Please register a patient first.', actionLabel: 'Register Patient', href: '/patients' }]
                : []
            }
          />
          {rc11Error && <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{rc11Error}</div>}
          <form onSubmit={handleCollectAdvance} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Patient *</label>
              <SearchableSelect value={advForm.patient_id} onChange={(e) => setAdvForm({ ...advForm, patient_id: e.target.value })} placeholder="-- Choose Patient --">
                <option value="">-- Choose Patient --</option>
                {patientsList.map((p) => (
                  <option key={p.id} value={p.id}>{p.mrn} — {p.first_name} {p.last_name}</option>
                ))}
              </SearchableSelect>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Amount (Rs.) *</label>
                <input type="number" step="0.01" min="0.01" required value={advForm.amount} onChange={(e) => setAdvForm({ ...advForm, amount: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Payment Method *</label>
                <select value={advForm.payment_method} onChange={(e) => setAdvForm({ ...advForm, payment_method: e.target.value })} className={inputCls}>
                  <option value="cash">Cash (1010)</option>
                  <option value="bank_transfer">Bank Transfer (1020)</option>
                  <option value="card">Card (1020)</option>
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Notes</label>
              <input type="text" value={advForm.notes} onChange={(e) => setAdvForm({ ...advForm, notes: e.target.value })} placeholder="IPD / OPD advance deposit" className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsAdvanceModalOpen(false)}>Cancel</Button>
              <Button variant="primary" size="sm" type="submit" disabled={patientsList.length === 0}>Collect Advance</Button>
            </div>
          </form>
        </Modal>

        {/* Apply Advance Modal */}
        <Modal isOpen={isApplyAdvModalOpen} onClose={() => setIsApplyAdvModalOpen(false)} title="Apply Advance to Invoice" subtitle="Clears 2040 Patient Advances against 1030 Accounts Receivable" size="md">
          {(() => {
            const unpaidInvoices = invoices.filter((i) => parseFloat(i.balance_amount || 0) > 0);
            return (
              <>
                <PrerequisiteAlert
                  items={
                    unpaidInvoices.length === 0
                      ? [{ label: 'Unpaid Invoices', message: 'No unpaid invoices available to apply this advance against.' }]
                      : []
                  }
                />
                {rc11Error && <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{rc11Error}</div>}
                <form onSubmit={handleApplyAdvance} className="space-y-4 text-xs">
                  <div>
                    <label className={labelCls}>Select Unpaid Invoice *</label>
                    <SearchableSelect value={applyAdvForm.invoice_id} onChange={(e) => setApplyAdvForm({ ...applyAdvForm, invoice_id: e.target.value })} placeholder="-- Choose Invoice --">
                      <option value="">-- Choose Invoice --</option>
                      {unpaidInvoices.map((i) => (
                        <option key={i.id} value={i.id}>{i.invoice_number} — Bal: Rs. {parseFloat(i.balance_amount).toFixed(2)}</option>
                      ))}
                    </SearchableSelect>
                  </div>
                  <div>
                    <label className={labelCls}>Amount to Apply (Rs.) *</label>
                    <input type="number" step="0.01" min="0.01" required value={applyAdvForm.amount} onChange={(e) => setApplyAdvForm({ ...applyAdvForm, amount: e.target.value })} className={inputCls} />
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-800">
                    <Button variant="outline" size="sm" type="button" onClick={() => setIsApplyAdvModalOpen(false)}>Cancel</Button>
                    <Button variant="primary" size="sm" type="submit" disabled={unpaidInvoices.length === 0}>Apply Advance</Button>
                  </div>
                </form>
              </>
            );
          })()}
        </Modal>

        {/* Refund Advance Modal */}
        <Modal isOpen={isRefundAdvModalOpen} onClose={() => setIsRefundAdvModalOpen(false)} title={`Refund Patient Advance — ${refundAdvForm.advance_number}`} subtitle="Debits 2040 Patient Advances and credits selected Cash/Bank account" size="md">
          {rc11Error && <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{rc11Error}</div>}
          <form onSubmit={handleSubmitAdvanceRefund} className="space-y-4 text-xs">
            <div className="p-2.5 rounded bg-slate-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700 flex justify-between">
              <span className="text-slate-500">Available Remaining Balance</span>
              <span className="font-mono font-bold text-teal-700">Rs. {Number(refundAdvForm.max_amount || 0).toFixed(2)}</span>
            </div>
            <div>
              <label className={labelCls}>Refund Amount (Rs.) *</label>
              <input type="number" step="0.01" min="0.01" max={refundAdvForm.max_amount || undefined} required value={refundAdvForm.amount} onChange={(e) => setRefundAdvForm({ ...refundAdvForm, amount: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Refund Payment Method *</label>
              <select value={refundAdvForm.payment_method} onChange={(e) => setRefundAdvForm({ ...refundAdvForm, payment_method: e.target.value })} className={inputCls}>
                <option value="cash">Cash (1010)</option>
                <option value="bank_transfer">Bank Transfer (1020)</option>
                <option value="card">Card (1020)</option>
                <option value="cheque">Cheque (1020)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Reference / Cheque #</label>
              <input type="text" value={refundAdvForm.reference_number} onChange={(e) => setRefundAdvForm({ ...refundAdvForm, reference_number: e.target.value })} placeholder="Optional bank ref or cheque #" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Notes</label>
              <input type="text" value={refundAdvForm.notes} onChange={(e) => setRefundAdvForm({ ...refundAdvForm, notes: e.target.value })} placeholder="Reason for advance refund" className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsRefundAdvModalOpen(false)}>Cancel</Button>
              <Button variant="primary" size="sm" type="submit">Confirm Advance Refund</Button>
            </div>
          </form>
        </Modal>

        {/* Issue Credit Note Modal */}
        <Modal isOpen={isCreditNoteModalOpen} onClose={() => setIsCreditNoteModalOpen(false)} title="Issue Credit Note" subtitle="Reverses revenue and reduces 1030 Accounts Receivable atomically" size="md">
          <PrerequisiteAlert
            items={
              invoices.length === 0
                ? [{ label: 'Invoices', message: 'No invoices available to issue a credit note against.' }]
                : []
            }
          />
          {rc11Error && <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{rc11Error}</div>}
          <form onSubmit={handleCreateCreditNote} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Original Invoice *</label>
              <SearchableSelect value={cnForm.invoice_id} onChange={(e) => setCnForm({ ...cnForm, invoice_id: e.target.value })} placeholder="-- Choose Invoice --">
                <option value="">-- Choose Invoice --</option>
                {invoices.map((i) => (
                  <option key={i.id} value={i.id}>{i.invoice_number} — Total: Rs. {parseFloat(i.grand_total).toFixed(2)} (Bal: Rs. {parseFloat(i.balance_amount).toFixed(2)})</option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className={labelCls}>Credit Amount (Rs.) *</label>
              <input type="number" step="0.01" min="0.01" required value={cnForm.amount} onChange={(e) => setCnForm({ ...cnForm, amount: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Reason *</label>
              <input type="text" required value={cnForm.reason} onChange={(e) => setCnForm({ ...cnForm, reason: e.target.value })} placeholder="Service adjustment / Billing correction" className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsCreditNoteModalOpen(false)}>Cancel</Button>
              <Button variant="primary" size="sm" type="submit" disabled={invoices.length === 0}>Post Credit Note</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<AppLayout><div className="py-20 flex justify-center"><LoadingSpinner text="Loading billing portal..." /></div></AppLayout>}>
      <BillingContent />
    </Suspense>
  );
}
