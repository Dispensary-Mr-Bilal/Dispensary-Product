'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  DollarSign, Plus, BookOpen, Layers, TrendingDown, 
  CheckCircle2, AlertCircle, Scale, Printer, Trash2, Edit, Power
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect, SearchInput, Pagination, usePagination, formatPKR, PrerequisiteAlert } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function FinancePage() {
  const [accounts, setAccounts] = useState([]);
  const [journals, setJournals] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [statements, setStatements] = useState(null);
  const [reconciliation, setReconciliation] = useState(null);
  const [periodsData, setPeriodsData] = useState({ periods: [], openings: [] });
  const [transfersData, setTransfersData] = useState({ transfers: [], reconciliations: [] });
  const [taxCodes, setTaxCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('accounts');
  const [accSearch, setAccSearch] = useState('');
  const [jnlSearch, setJnlSearch] = useState('');
  const [expSearch, setExpSearch] = useState('');


  // Modals
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [isOBModalOpen, setIsOBModalOpen] = useState(false);
  const [isTaxModalOpen, setIsTaxModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isBankRecModalOpen, setIsBankRecModalOpen] = useState(false);

  const [periodForm, setPeriodForm] = useState({ period_name: '', fiscal_year: String(new Date().getFullYear()), start_date: '', end_date: '' });
  const [obForm, setObForm] = useState({ entry_date: new Date().toISOString().split('T')[0], lines: [{ accountCode: '1010', debit: '', credit: '' }, { accountCode: '3010', debit: '', credit: '' }] });
  const [taxForm, setTaxForm] = useState({ tax_code: '', tax_name: '', tax_type: 'output', rate_percent: '0', effective_from: new Date().toISOString().split('T')[0] });
  const [transferForm, setTransferForm] = useState({ from_account_code: '1010', to_account_code: '1020', amount: '', transfer_date: new Date().toISOString().split('T')[0], reference_number: '', description: '' });
  const [bankRecForm, setBankRecForm] = useState({ account_code: '1020', statement_date: new Date().toISOString().split('T')[0], statement_balance: '' });
  const [reconAsOf, setReconAsOf] = useState(new Date().toISOString().split('T')[0]);
  const [finSuccess, setFinSuccess] = useState('');

  // New Account Form
  const [accountForm, setAccountForm] = useState({
    account_code: '',
    account_name: '',
    account_type: 'Asset',
  });

  // Expense Form
  const [expenseForm, setExpenseForm] = useState({
    expense_category: 'Clinic Rent & Lease',
    payee: '',
    amount: '',
    payment_method: 'cash',
    account_id: '',
    description: '',
  });

  // Manual Journal Form
  const [journalForm, setJournalForm] = useState({
    narration: '',
    lines: [
      { accountCode: '', debit: '', credit: '', description: '' },
      { accountCode: '', debit: '', credit: '', description: '' },
    ],
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Permanent Delete Modal state for Accounts
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    if (!accountToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/finance/accounts?id=${accountToDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.message || json.error || 'Failed to permanently delete account.');
        return;
      }
      setDeleteModalOpen(false);
      setAccountToDelete(null);
      fetchFinanceData();
    } catch (err) {
      setDeleteError(err.message || 'Network error deleting account.');
    } finally {
      setDeleting(false);
    }
  };

  const fetchFinanceData = useCallback(async () => {
    try {
      setLoading(true);
      const [accRes, jrnRes, expRes, stmtRes, recRes, perRes, trfRes, taxRes] = await Promise.all([
        fetch('/api/finance/accounts?includeInactive=1'),
        fetch('/api/finance/journals'),
        fetch('/api/finance/expenses'),
        fetch('/api/finance/statements'),
        fetch('/api/finance/reconciliation'),
        fetch('/api/finance/periods'),
        fetch('/api/finance/transfers'),
        fetch('/api/finance/taxes'),
      ]);
      const [accJson, jrnJson, expJson, stmtJson, recJson, perJson, trfJson, taxJson] = await Promise.all([
        accRes.json(),
        jrnRes.json(),
        expRes.json(),
        stmtRes.json(),
        recRes.json(),
        perRes.json(),
        trfRes.json(),
        taxRes.json(),
      ]);
      if (accJson.success) setAccounts(accJson.data || []);
      if (jrnJson.success) setJournals(jrnJson.data || []);
      if (expJson.success) setExpenses(expJson.data || []);
      if (stmtJson.success) setStatements(stmtJson.data || null);
      if (recJson.success) setReconciliation(recJson.data || null);
      if (perJson.success) setPeriodsData(perJson.data || { periods: [], openings: [] });
      if (trfJson.success) setTransfersData(trfJson.data || { transfers: [], reconciliations: [] });
      if (taxJson.success) setTaxCodes(taxJson.data || []);
    } catch (err) {
      console.error('Error fetching finance data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFinanceData();
  }, [fetchFinanceData]);

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    setError('');
    if (!expenseForm.account_id) {
      setError('Please select a debit expense account.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/finance/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...expenseForm,
          amount: parseFloat(expenseForm.amount),
          account_id: parseInt(expenseForm.account_id, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(extractFriendlyError(json, 'Failed to record expense'));
      } else {
        setIsExpenseModalOpen(false);
        fetchFinanceData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetAccountModal = () => {
    setIsAccountModalOpen(false);
    setEditingAccount(null);
    setAccountForm({ account_code: '', account_name: '', account_type: 'Asset' });
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/finance/accounts', {
        method: editingAccount ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingAccount
            ? { id: editingAccount.id, account_name: accountForm.account_name.trim() }
            : accountForm
        ),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to ${editingAccount ? 'update' : 'create'} ledger account`);
      } else {
        resetAccountModal();
        setFinSuccess(editingAccount ? 'Account updated successfully' : 'Ledger account created');
        fetchFinanceData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAccountActive = async (acc) => {
    setError('');
    setFinSuccess('');
    try {
      const res = await fetch('/api/finance/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: acc.id, is_active: acc.is_active ? 0 : 1 }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update account status');
        return;
      }
      setFinSuccess(`Account ${acc.account_code} ${acc.is_active ? 'deactivated' : 'activated'}`);
      fetchFinanceData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateJournal = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/finance/journals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(journalForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Journal entry posting failed');
      } else {
        setIsJournalModalOpen(false);
        fetchFinanceData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverseJournal = async (journalId) => {
    setError('');
    setFinSuccess('');
    const res = await fetch('/api/finance/journals', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: journalId, action: 'reverse', reason: 'Authorized UI journal reversal' }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return setError(json.message || 'Journal reversal failed');
    setFinSuccess(`Journal reversed cleanly via ${json.data?.entryNumber || 'reversing entry'}`);
    fetchFinanceData();
  };

  const handleCreatePeriod = async (e) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/finance/periods', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...periodForm, fiscal_year: parseInt(periodForm.fiscal_year, 10) }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return setError(json.message || 'Period creation failed');
    setFinSuccess(`Financial period ${periodForm.period_name} created`);
    setIsPeriodModalOpen(false);
    fetchFinanceData();
  };

  const handlePeriodAction = async (id, action) => {
    setError('');
    const res = await fetch('/api/finance/periods', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return setError(json.message || 'Period update failed');
    setFinSuccess(`Period status updated (${action})`);
    fetchFinanceData();
  };

  const handleCreateOpeningBalance = async (e) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/finance/periods', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'opening_balances',
        entry_date: obForm.entry_date,
        lines: obForm.lines.map((l) => ({ accountCode: l.accountCode, debit: parseFloat(l.debit || 0), credit: parseFloat(l.credit || 0) })),
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return setError(json.message || 'Opening balance posting failed');
    setFinSuccess(`Opening balance posted (${json.data?.journalEntry || ''})`);
    setIsOBModalOpen(false);
    fetchFinanceData();
  };

  const handleCreateTax = async (e) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/finance/taxes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...taxForm, rate_percent: parseFloat(taxForm.rate_percent || 0) }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return setError(json.message || 'Tax code creation failed');
    setFinSuccess('Tax code created (inactive until approved)');
    setIsTaxModalOpen(false);
    fetchFinanceData();
  };

  const handleToggleTax = async (tc) => {
    setError('');
    const res = await fetch('/api/finance/taxes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: tc.id, is_active: tc.is_active ? 0 : 1 }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return setError(json.message || 'Tax status update failed');
    setFinSuccess(`Tax ${tc.tax_code} ${tc.is_active ? 'deactivated' : 'activated'}`);
    fetchFinanceData();
  };

  const handleCreateTransfer = async (e) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/finance/transfers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...transferForm, amount: parseFloat(transferForm.amount) }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return setError(json.message || 'Fund transfer failed');
    setFinSuccess(`Transfer ${json.data?.transferNumber || ''} posted!`);
    setIsTransferModalOpen(false);
    fetchFinanceData();
  };

  const handleCreateBankRec = async (e) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/finance/reconciliation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...bankRecForm, statement_balance: parseFloat(bankRecForm.statement_balance) }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return setError(json.message || 'Bank reconciliation failed');
    setFinSuccess(`Bank reconciliation ${json.data?.reconciliationNumber || ''} saved (Diff: Rs. ${Number(json.data?.difference || 0).toFixed(2)})`);
    setIsBankRecModalOpen(false);
    fetchFinanceData();
  };

  const handleApproveBankRec = async (id) => {
    setError('');
    const res = await fetch('/api/finance/reconciliation', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return setError(json.message || 'Bank reconciliation approval failed');
    setFinSuccess('Bank reconciliation finalized');
    fetchFinanceData();
  };

  const handleFilterReconciliation = async (asOf) => {
    setReconAsOf(asOf);
    const res = await fetch(`/api/finance/reconciliation?asOfDate=${encodeURIComponent(asOf)}`);
    const json = await res.json();
    if (json.success) setReconciliation(json.data);
  };

  const handleToggleReconciliationNA = async (area, revoke = false) => {
    setError('');
    setFinSuccess('');
    try {
      const res = await fetch('/api/finance/reconciliation', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_code: area.accountCode,
          area_name: area.area,
          reason: revoke ? undefined : 'General consumables ledger managed via direct store expense vouchers',
          revoke,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return setError(json.message || 'Failed to update reconciliation N/A approval');
      }
      setFinSuccess(revoke ? `Revoked N/A approval for ${area.area}` : `Approved N/A status for ${area.area}`);
      fetchFinanceData();
    } catch (err) {
      setError(err.message);
    }
  };


  const filteredAccounts = useMemo(() => {
    return accounts.filter(acc => {
      const q = accSearch.toLowerCase();
      return !accSearch ||
        (acc.account_code && acc.account_code.toLowerCase().includes(q)) ||
        (acc.account_name && acc.account_name.toLowerCase().includes(q)) ||
        (acc.account_type && acc.account_type.toLowerCase().includes(q));
    });
  }, [accounts, accSearch]);

  const filteredJournals = useMemo(() => {
    return journals.filter(j => {
      const q = jnlSearch.toLowerCase();
      return !jnlSearch ||
        (j.entry_number && j.entry_number.toLowerCase().includes(q)) ||
        (j.narration && j.narration.toLowerCase().includes(q)) ||
        (j.reference_type && j.reference_type.toLowerCase().includes(q)) ||
        (j.reference_id && String(j.reference_id).toLowerCase().includes(q));
    });
  }, [journals, jnlSearch]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      const q = expSearch.toLowerCase();
      return !expSearch ||
        (e.voucher_number && e.voucher_number.toLowerCase().includes(q)) ||
        (e.payee_name && e.payee_name.toLowerCase().includes(q)) ||
        (e.description && e.description.toLowerCase().includes(q));
    });
  }, [expenses, expSearch]);

  const accPagination = usePagination(filteredAccounts, 25);
  const jnlPagination = usePagination(filteredJournals, 25);
  const expPagination = usePagination(filteredExpenses, 25);

  const tabs = [
    { id: 'accounts', label: 'Chart of Accounts', badge: accounts.length || undefined },
    { id: 'journals', label: 'Posted General Journals', badge: journals.length || undefined },
    { id: 'expenses', label: 'Expense Payouts', badge: expenses.length || undefined },
    { id: 'statements', label: 'Financial Statements' },
    { id: 'reconciliation', label: '11-Area Reconciliation', badge: reconciliation?.areas?.length || 11 },
    { id: 'periods', label: 'Periods & Taxes' },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          stacked
          title="Finance, Chart of Accounts & General Ledger"
          subtitle="Double-entry accounting, balanced journals, trial balance and operational expenses"
          breadcrumb="Financial / Finance"
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="primary" size="md" onClick={() => setIsAccountModalOpen(true)}>
                <Plus className="w-4 h-4 mr-1.5" /> New Account
              </Button>
              <Button variant="outline" size="md" onClick={() => setIsJournalModalOpen(true)}>
                <Scale className="w-4 h-4 mr-1.5 text-blue-500" /> New Journal Entry
              </Button>
              <Button variant="outline" size="md" onClick={() => {
                const defaultExpAcc = accounts.find(a => a.account_type === 'Expense');
                setExpenseForm({ ...expenseForm, account_id: defaultExpAcc?.id || '' });
                setIsExpenseModalOpen(true);
              }}>
                <TrendingDown className="w-4 h-4 mr-1.5 text-rose-500" /> Record Expense
              </Button>
              <Button variant="outline" size="md" onClick={() => { setError(''); setIsTransferModalOpen(true); }}>
                Fund Transfer
              </Button>
            </div>
          }
        />

        {finSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">{finSuccess}</div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {/* 1. Chart of Accounts Tab */}
        {activeTab === 'accounts' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={accSearch}
                onChange={(e) => setAccSearch(e.target.value)}
                placeholder="Search Chart of Accounts by Code, Account Name, Classification..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[850px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Account Code</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Account Title / Name</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Classification</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px] text-right font-mono">Current Balance</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px]">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[190px] text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="6" className="text-center py-10">
                          <LoadingSpinner text="Loading accounts..." />
                        </td>
                      </tr>
                    ) : accPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-6">
                          <EmptyState icon={BookOpen} title="No accounts found" description="No accounts match your search filter." />
                        </td>
                      </tr>
                    ) : (
                      accPagination.paginatedItems.map((acc) => (
                        <tr key={acc.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                          <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{acc.account_code}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">{acc.account_name}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <Badge variant={
                              acc.account_type === 'Asset' ? 'primary' :
                              acc.account_type === 'Liability' ? 'danger' :
                              acc.account_type === 'Revenue' ? 'success' :
                              acc.account_type === 'Expense' ? 'warning' : 'primary'
                            }>
                              {acc.account_type}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {formatPKR(parseFloat(acc.current_balance || 0))}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <Badge variant={acc.is_active ? 'success' : 'neutral'}>{acc.is_active ? 'Active' : 'Inactive'}</Badge>
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => {
                                  setJournalForm({
                                    narration: `Adjustment for ${acc.account_name}`,
                                    lines: [
                                      { accountCode: acc.account_code, debit: '', credit: '', description: `Adjustment for ${acc.account_name}` },
                                      { accountCode: '', debit: '', credit: '', description: '' },
                                    ],
                                  });
                                  setIsJournalModalOpen(true);
                                }}
                                title="Create Journal Entry for this Account"
                              >
                                Post Entry
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingAccount(acc);
                                  setError('');
                                  setAccountForm({
                                    account_code: acc.account_code,
                                    account_name: acc.account_name,
                                    account_type: acc.account_type,
                                  });
                                  setIsAccountModalOpen(true);
                                }}
                                title="Edit Ledger Account"
                                aria-label="Edit Ledger Account"
                                className="h-7 w-7 p-0 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 rounded-lg"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleToggleAccountActive(acc)}
                                title={acc.is_active ? 'Deactivate Account' : 'Reactivate Account'}
                                aria-label={acc.is_active ? 'Deactivate Account' : 'Reactivate Account'}
                                className={`h-7 w-7 p-0 rounded-lg ${acc.is_active ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40' : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}`}
                              >
                                <Power className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setAccountToDelete(acc);
                                  setDeleteError('');
                                  setDeleteModalOpen(true);
                                }}
                                title="Permanently Delete Account"
                                aria-label="Permanently Delete Account"
                                className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={accPagination.page}
                totalPages={accPagination.totalPages}
                total={accPagination.total}
                limit={accPagination.limit}
                onPageChange={accPagination.setPage}
                onLimitChange={accPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* 2. Posted Journals Tab */}
        {activeTab === 'journals' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={jnlSearch}
                onChange={(e) => setJnlSearch(e.target.value)}
                placeholder="Search journal entries by entry #, narration, reference..."
                className="flex-1 w-full"
              />
            </div>
            {journals.length === 0 ? (
              <Card>
                <EmptyState
                  icon={Scale}
                  title="No journal entries posted yet"
                  description="Payments, GRNs, expenses, and payroll automatically generate balanced journals."
                />
              </Card>
            ) : (
              jnlPagination.paginatedItems.map((j) => (
                <Card key={j.id} className="hover:border-slate-300 dark:hover:border-slate-600 transition-colors">
                  <div className="flex justify-between items-start mb-2 border-b border-slate-100 dark:border-navy-800 pb-2">
                    <div>
                      <span className="font-mono font-bold text-teal-700 dark:text-[#087F8C] text-sm">{j.entry_number}</span>
                      <span className="text-slate-500 dark:text-slate-400 text-xs ml-3 font-mono">{j.entry_date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={j.status === 'reversed' ? 'warning' : 'success'}>
                        {j.status === 'reversed' ? 'Reversed' : 'Balanced & Posted'}
                      </Badge>
                      {j.status !== 'reversed' && (
                        <Button variant="outline" size="xs" onClick={() => handleReverseJournal(j.id)}>
                          Reverse
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 italic mb-3">{j.narration}</p>
                  <table className="w-full text-left text-xs bg-slate-50 dark:bg-[#0E1B33]/40 rounded border border-slate-200 dark:border-navy-700">
                    <thead className="bg-slate-100 dark:bg-[#0E1B33] text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-1.5 px-3">Account Code & Name</th>
                        <th className="py-1.5 px-3">Description</th>
                        <th className="py-1.5 px-3 text-right">Debit (Rs.)</th>
                        <th className="py-1.5 px-3 text-right">Credit (Rs.)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {j.lines && j.lines.map((l, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 px-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {l.account_code} - {l.account_name}
                          </td>
                          <td className="py-1.5 px-3 text-slate-500 dark:text-slate-400">{l.description}</td>
                          <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {parseFloat(l.debit) > 0 ? formatPKR(l.debit) : '-'}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {parseFloat(l.credit) > 0 ? formatPKR(l.credit) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              ))
            )}

            {filteredJournals.length > 0 && (
              <Card noPadding>
                <Pagination
                  page={jnlPagination.page}
                  totalPages={jnlPagination.totalPages}
                  total={jnlPagination.total}
                  limit={jnlPagination.limit}
                  onPageChange={jnlPagination.setPage}
                  onLimitChange={jnlPagination.setLimit}
                  limits={[10, 25, 50, 100]}
                />
              </Card>
            )}
          </div>
        )}

        {/* 3. Expenses Tab */}
        {activeTab === 'expenses' && (
          <Card noPadding>
            <div className="overflow-x-auto rounded-[14px]">
              <table className="w-full text-left text-xs min-w-[850px]">
                <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Expense #</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Category</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Payee / Vendor</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Payment Method</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right font-mono">Amount</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Ledger Account</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-6">
                        <EmptyState icon={TrendingDown} title="No expenses recorded" description="Record an operational expense payout to disburse funds." />
                      </td>
                    </tr>
                  ) : (
                    expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">{exp.expense_number}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">{exp.expense_category}</td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{exp.payee}</td>
                        <td className="py-2.5 px-3 uppercase font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">{exp.payment_method}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-rose-600 dark:text-rose-400 font-mono whitespace-nowrap">{formatPKR(parseFloat(exp.amount))}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-400">{exp.account_code} - {exp.account_name}</td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <Button variant="outline" size="xs" onClick={() => window.print()} title="Print Expense Voucher">
                            <Printer className="w-3 h-3 mr-1" /> Voucher
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* 4. Integrated Financial Statements Tab */}
        {activeTab === 'statements' && statements && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
              <Card><div className="p-4"><div className="text-slate-500">Total Revenue</div><div className="text-lg font-bold text-[#102746] dark:text-white">Rs. {Number(statements.incomeStatement?.totalRevenue || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div></div></Card>
              <Card><div className="p-4"><div className="text-slate-500">Gross Profit</div><div className="text-lg font-bold text-emerald-600">Rs. {Number(statements.incomeStatement?.grossProfit || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div></div></Card>
              <Card><div className="p-4"><div className="text-slate-500">Net Income</div><div className="text-lg font-bold text-[#087F8C]">Rs. {Number(statements.incomeStatement?.netIncome || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</div></div></Card>
              <Card><div className="p-4"><div className="text-slate-500">Balance Sheet Equation</div><div className="text-sm font-bold">{statements.balanceSheet?.equationBalanced ? 'BALANCED (A = L + E)' : 'VARIANCE'}</div></div></Card>
            </div>
            <Card noPadding>
              <div className="p-4 border-b border-slate-200 dark:border-navy-700 flex justify-between items-center text-xs font-bold">
                <span>Trial Balance (Debits: Rs. {Number(statements.trialBalance?.totalDebit || 0).toFixed(2)} | Credits: Rs. {Number(statements.trialBalance?.totalCredit || 0).toFixed(2)})</span>
                <Button variant="outline" size="sm" onClick={() => window.print()}>Print Statement</Button>
              </div>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[850px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr><th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">Code</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Account</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Type</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right">Period Debit</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right">Period Credit</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right">Closing Balance</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                    {(statements.trialBalance?.accounts || []).map((a) => (
                      <tr key={a.account_code} className="h-[48px]"><td className="py-2.5 px-3 font-mono">{a.account_code}</td><td className="py-2.5 px-3 font-medium">{a.account_name}</td><td className="py-2.5 px-3">{a.account_type}</td><td className="py-2.5 px-3 text-right font-mono">Rs. {Number(a.period_debit).toFixed(2)}</td><td className="py-2.5 px-3 text-right font-mono">Rs. {Number(a.period_credit).toFixed(2)}</td><td className="py-2.5 px-3 text-right font-mono font-semibold">Rs. {Number(a.closing_balance).toFixed(2)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* 5. 11-Area Subledger Reconciliation Tab */}
        {activeTab === 'reconciliation' && reconciliation && (
          <div className="space-y-4">
            <Card noPadding>
              <div className="p-4 border-b border-slate-200 dark:border-navy-700 text-xs font-bold flex flex-wrap gap-2 justify-between items-center">
                <div className="flex flex-wrap items-center gap-2">
                  <span>11-Area Automated Subledger-to-GL Reconciliation</span>
                  {reconciliation.statusCounts && (
                    <div className="flex flex-wrap gap-1 font-normal text-[11px]">
                      <Badge variant="success">Reconciled: {reconciliation.statusCounts.reconciled}</Badge>
                      <Badge variant={reconciliation.statusCounts.variance > 0 ? 'danger' : 'secondary'}>Variance: {reconciliation.statusCounts.variance}</Badge>
                      <Badge variant={reconciliation.statusCounts.notConfigured > 0 ? 'warning' : 'secondary'}>Not Configured: {reconciliation.statusCounts.notConfigured}</Badge>
                      <Badge variant={reconciliation.statusCounts.notReconciled > 0 ? 'warning' : 'secondary'}>Not Reconciled: {reconciliation.statusCounts.notReconciled}</Badge>
                      {reconciliation.statusCounts.approvedNotApplicable > 0 && (
                        <Badge variant="secondary">Approved N/A: {reconciliation.statusCounts.approvedNotApplicable}</Badge>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input type="date" value={reconAsOf} onChange={(e) => handleFilterReconciliation(e.target.value)} className="px-2 py-1 border rounded text-xs font-normal" />
                  <Button variant="outline" size="xs" onClick={() => { setError(''); setIsBankRecModalOpen(true); }}>+ Bank Reconciliation</Button>
                  <Badge variant={reconciliation.allReconciled ? 'success' : 'warning'}>{reconciliation.allReconciled ? 'ALL RECONCILED' : 'INCOMPLETE / ATTENTION'}</Badge>
                </div>
              </div>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[850px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr><th className="py-3.5 px-3 uppercase tracking-wider min-w-[50px]">#</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Reconciliation Area</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">GL Code</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right">Subledger</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right">GL Balance</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right">Difference</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Status</th><th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                    {(reconciliation.areas || []).map((r) => (
                      <tr key={r.id} className="h-[48px]">
                        <td className="py-2.5 px-3">{r.id}</td>
                        <td className="py-2.5 px-3 font-semibold">{r.area}{r.note ? <div className="text-[10px] text-slate-400 font-normal">{r.note}</div> : null}</td>
                        <td className="py-2.5 px-3 font-mono">{r.accountCode}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{r.subledgerBalance === null ? 'N/A' : formatPKR(r.subledgerBalance)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatPKR(r.glBalance)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{r.difference === null ? 'N/A' : formatPKR(r.difference)}</td>
                        <td className="py-2.5 px-3"><Badge variant={r.status === 'RECONCILED' ? 'success' : (r.status === 'VARIANCE' ? 'danger' : r.status === 'APPROVED_NOT_APPLICABLE' ? 'primary' : 'warning')}>{r.status}</Badge></td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {r.status === 'NOT_CONFIGURED' && (
                            <Button variant="outline" size="xs" onClick={() => handleToggleReconciliationNA(r, false)}>Approve N/A</Button>
                          )}
                          {r.status === 'APPROVED_NOT_APPLICABLE' && (
                            <Button variant="outline" size="xs" onClick={() => handleToggleReconciliationNA(r, true)}>Revoke N/A</Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card noPadding>
              <div className="p-4 border-b font-bold text-xs flex justify-between items-center">
                <span>Bank Statement Reconciliations ({reconciliation.bankReconciliations?.length || 0})</span>
              </div>
              <div className="p-4 space-y-2 text-xs">
                {(reconciliation.bankReconciliations || []).length === 0 ? <div className="text-slate-400">No bank statement reconciliations recorded yet.</div> : (reconciliation.bankReconciliations || []).map((br) => (
                  <div key={br.id} className="flex justify-between items-center border-b pb-2">
                    <span>{br.reconciliation_number} — Stmt: {formatPKR(br.statement_balance)} vs Book: {formatPKR(br.book_balance)} (Diff: {formatPKR(br.difference)})</span>
                    <div className="flex items-center gap-2">
                      <Badge variant={br.status === 'reconciled' ? 'success' : 'warning'}>{br.status}</Badge>
                      {br.status === 'draft' && <Button variant="primary" size="xs" onClick={() => handleApproveBankRec(br.id)}>Finalize</Button>}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* 6. Periods, Transfers & Configurable Tax Codes Tab */}
        {activeTab === 'periods' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <Card noPadding>
              <div className="p-4 border-b font-bold flex justify-between items-center">
                <span>Financial Periods ({periodsData.periods?.length || 0})</span>
                <div className="flex gap-1.5">
                  <Button variant="outline" size="xs" onClick={() => { setError(''); setIsOBModalOpen(true); }}>Opening Balances</Button>
                  <Button variant="primary" size="xs" onClick={() => { setError(''); setIsPeriodModalOpen(true); }}>+ New Period</Button>
                </div>
              </div>
              <div className="p-4 space-y-2">
                {(periodsData.periods || []).length === 0 ? <div className="text-slate-400">No accounting periods configured yet.</div> : (periodsData.periods || []).map((p) => (
                  <div key={p.id} className="flex justify-between items-center border-b pb-1.5">
                    <span>{p.period_name} ({String(p.start_date).slice(0, 10)} – {String(p.end_date).slice(0, 10)})</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={p.status === 'open' ? 'success' : 'warning'}>{p.status}</Badge>
                      {p.status === 'open' && <Button variant="outline" size="xs" onClick={() => handlePeriodAction(p.id, 'close')}>Close</Button>}
                      {p.status === 'open' && <Button variant="outline" size="xs" onClick={() => handlePeriodAction(p.id, 'lock')}>Lock</Button>}
                      {p.status !== 'open' && <Button variant="outline" size="xs" onClick={() => handlePeriodAction(p.id, 'reopen')}>Reopen</Button>}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
            <Card noPadding>
              <div className="p-4 border-b font-bold flex justify-between items-center">
                <span>Tax Codes ({taxCodes.length}) &amp; Fund Transfers ({transfersData.transfers?.length || 0})</span>
                <Button variant="primary" size="xs" onClick={() => { setError(''); setIsTaxModalOpen(true); }}>+ New Tax Code</Button>
              </div>
              <div className="p-4 space-y-2">
                {taxCodes.length === 0 ? <div className="text-slate-400">No tax codes configured (nonzero tax disabled pending accountant approval).</div> : taxCodes.map((tc) => (
                  <div key={tc.id} className="flex justify-between items-center border-b pb-1.5">
                    <span>{tc.tax_code} — {tc.tax_name} ({tc.rate_percent}%)</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={tc.is_active ? 'success' : 'secondary'}>{tc.is_active ? 'Active' : 'Inactive'}</Badge>
                      <Button variant="outline" size="xs" onClick={() => handleToggleTax(tc)}>{tc.is_active ? 'Deactivate' : 'Activate'}</Button>
                    </div>
                  </div>
                ))}
                {(transfersData.transfers || []).length > 0 && (
                  <div className="pt-2 border-t space-y-1">
                    <div className="font-bold text-slate-600">Recent Fund Transfers</div>
                    {transfersData.transfers.map((tr) => (
                      <div key={tr.id} className="flex justify-between items-center text-[11px]">
                        <span>{tr.transfer_number}: {tr.from_account_code} → {tr.to_account_code} ({formatPKR(tr.amount)})</span>
                        <Button variant="outline" size="xs" onClick={() => window.print()}>Voucher</Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}

        {/* 1. Record Expense Modal */}
        <Modal
          isOpen={isExpenseModalOpen}
          onClose={() => setIsExpenseModalOpen(false)}
          title="Record Operating Expense Payout"
          subtitle="Disburses expense and automatically posts balanced double-entry accounting journal"
          size="md"
        >
          {(() => {
            const expenseAccounts = accounts.filter(a => a.account_type === 'Expense');
            return (
              <>
                <PrerequisiteAlert
                  items={
                    expenseAccounts.length === 0
                      ? [{ label: 'Expense Accounts', message: 'No Expense accounts available in Chart of Accounts.' }]
                      : []
                  }
                />
                {error && (
                  <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleCreateExpense} className="space-y-4 text-xs">
                  <div>
                    <label className={labelCls}>Expense Category *</label>
                    <select
                      value={expenseForm.expense_category}
                      onChange={(e) => setExpenseForm({ ...expenseForm, expense_category: e.target.value })}
                      className={inputCls}
                    >
                      <option value="Clinic Rent & Lease">Clinic Rent & Lease</option>
                      <option value="Utilities & Electricity">Utilities & Electricity</option>
                      <option value="Medical Consumables & Supplies">Medical Consumables & Supplies</option>
                      <option value="Repairs & Maintenance">Repairs & Maintenance</option>
                      <option value="General Administration & Printing">General Administration & Printing</option>
                      <option value="Staff Refreshments & Misc">Staff Refreshments & Misc</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelCls}>Payee / Beneficiary Name *</label>
                    <input
                      type="text"
                      required
                      value={expenseForm.payee}
                      onChange={(e) => setExpenseForm({ ...expenseForm, payee: e.target.value })}
                      placeholder="e.g. Electric Power Co."
                      className={inputCls}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Amount (Rs.) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={expenseForm.amount}
                        onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                        className={`${inputCls} font-bold`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Disbursement Method</label>
                      <select
                        value={expenseForm.payment_method}
                        onChange={(e) => setExpenseForm({ ...expenseForm, payment_method: e.target.value })}
                        className={inputCls}
                      >
                        <option value="cash">Petty Cash (1010)</option>
                        <option value="bank_transfer">Operating Bank (1020)</option>
                        <option value="cheque">Cheque</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Debit Chart of Accounts Code *</label>
                    <SearchableSelect
                      required
                      value={expenseForm.account_id}
                      onChange={(e) => setExpenseForm({ ...expenseForm, account_id: e.target.value })}
                      className="font-mono"
                      placeholder="-- Choose Account --"
                      searchPlaceholder="Search accounts by code or name..."
                    >
                      <option value="">-- Choose Account --</option>
                      {expenseAccounts.map((a) => (
                        <option key={a.id} value={a.id} data-code={a.account_code}>{a.account_code} - {a.account_name}</option>
                      ))}
                    </SearchableSelect>
                  </div>

                  <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
                    <Button variant="outline" size="sm" onClick={() => setIsExpenseModalOpen(false)}>Cancel</Button>
                    <Button type="submit" variant="primary" size="sm" loading={submitting} disabled={expenseAccounts.length === 0}>
                      Save Expense Payout
                    </Button>
                  </div>
                </form>
              </>
            );
          })()}
        </Modal>

        {/* 2. Manual Journal Entry Modal */}
        <Modal
          isOpen={isJournalModalOpen}
          onClose={() => setIsJournalModalOpen(false)}
          title="Manual Balanced Journal Entry"
          subtitle="Enforces double entry: Sum(Debits) must strictly equal Sum(Credits)"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateJournal} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Journal Narration / Description *</label>
              <input
                type="text"
                required
                value={journalForm.narration}
                onChange={(e) => setJournalForm({ ...journalForm, narration: e.target.value })}
                placeholder="e.g. Monthly depreciation allocation or owner equity capital injection"
                className={inputCls}
              />
            </div>

            <div className="space-y-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300 block">Journal Entry Lines</span>
              {journalForm.lines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 bg-slate-50 dark:bg-[#0E1B33]/40 p-2.5 rounded-lg border border-slate-200 dark:border-navy-700 items-center">
                  <div className="col-span-5">
                    <SearchableSelect
                      value={line.accountCode}
                      onChange={(e) => {
                        const updated = [...journalForm.lines];
                        updated[idx].accountCode = e.target.value;
                        setJournalForm({ ...journalForm, lines: updated });
                      }}
                      className="font-mono"
                      placeholder="Select Account"
                      searchPlaceholder="Search accounts..."
                      allowClear={false}
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.account_code} data-code={a.account_code}>{a.account_code} - {a.account_name}</option>
                      ))}
                    </SearchableSelect>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.debit}
                      onChange={(e) => {
                        const updated = [...journalForm.lines];
                        updated[idx].debit = parseFloat(e.target.value) || 0;
                        setJournalForm({ ...journalForm, lines: updated });
                      }}
                      placeholder="Debit"
                      className={`${inputCls} font-bold`}
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.credit}
                      onChange={(e) => {
                        const updated = [...journalForm.lines];
                        updated[idx].credit = parseFloat(e.target.value) || 0;
                        setJournalForm({ ...journalForm, lines: updated });
                      }}
                      placeholder="Credit"
                      className={`${inputCls} font-bold`}
                    />
                  </div>
                  <div className="col-span-1 text-center font-bold text-slate-400">
                    #{idx + 1}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 bg-slate-100 dark:bg-[#0E1B33]/80 rounded-lg flex justify-between font-mono font-bold text-xs text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-navy-700">
              <span>Total Debits: ${journalForm.lines.reduce((s, l) => s + parseFloat(l.debit || 0), 0).toFixed(2)}</span>
              <span>Total Credits: ${journalForm.lines.reduce((s, l) => s + parseFloat(l.credit || 0), 0).toFixed(2)}</span>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsJournalModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Post Journal Entry
              </Button>
            </div>
          </form>
        </Modal>

        {/* 3. New / Edit Account Modal */}
        <Modal
          isOpen={isAccountModalOpen}
          onClose={resetAccountModal}
          title={editingAccount ? `Edit Ledger Account: ${editingAccount.account_code}` : 'Create New Ledger Account'}
          subtitle="Manage Chart of Accounts details"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveAccount} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Account Code *</label>
              <input
                type="text"
                required
                disabled={!!editingAccount}
                value={accountForm.account_code}
                onChange={(e) => setAccountForm({ ...accountForm, account_code: e.target.value })}
                placeholder="e.g. 1010, 2010, 4010"
                className={`${inputCls} ${editingAccount ? 'opacity-60 cursor-not-allowed' : ''}`}
              />
            </div>

            <div>
              <label className={labelCls}>Account Name *</label>
              <input
                type="text"
                required
                value={accountForm.account_name}
                onChange={(e) => setAccountForm({ ...accountForm, account_name: e.target.value })}
                placeholder="e.g. Main Cash Vault, Bank Alfalah, Pharmacy Sales"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Classification / Type *</label>
              <select
                disabled={!!editingAccount}
                value={accountForm.account_type}
                onChange={(e) => setAccountForm({ ...accountForm, account_type: e.target.value })}
                className={`${inputCls} ${editingAccount ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                <option value="Asset">Asset</option>
                <option value="Liability">Liability</option>
                <option value="Equity">Equity</option>
                <option value="Revenue">Revenue</option>
                <option value="Expense">Expense</option>
              </select>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={resetAccountModal}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                {editingAccount ? 'Update Account' : 'Create Account'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Create Financial Period Modal */}
        <Modal isOpen={isPeriodModalOpen} onClose={() => setIsPeriodModalOpen(false)} title="Create Financial Period" subtitle="Enforces period-locked double-entry accounting" size="md">
          <form onSubmit={handleCreatePeriod} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Period Name *</label><input type="text" required value={periodForm.period_name} onChange={(e) => setPeriodForm({ ...periodForm, period_name: e.target.value })} placeholder="e.g. Nov 2026" className={inputCls} /></div>
              <div><label className={labelCls}>Fiscal Year *</label><input type="number" required value={periodForm.fiscal_year} onChange={(e) => setPeriodForm({ ...periodForm, fiscal_year: e.target.value })} className={inputCls} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Start Date *</label><input type="date" required value={periodForm.start_date} onChange={(e) => setPeriodForm({ ...periodForm, start_date: e.target.value })} className={inputCls} /></div>
              <div><label className={labelCls}>End Date *</label><input type="date" required value={periodForm.end_date} onChange={(e) => setPeriodForm({ ...periodForm, end_date: e.target.value })} className={inputCls} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t"><Button variant="outline" size="sm" type="button" onClick={() => setIsPeriodModalOpen(false)}>Cancel</Button><Button variant="primary" size="sm" type="submit">Create Period</Button></div>
          </form>
        </Modal>

        {/* Opening Balances Modal */}
        <Modal isOpen={isOBModalOpen} onClose={() => setIsOBModalOpen(false)} title="Post Opening Balances" subtitle="Initializes balanced opening ledger balances" size="md">
          <form onSubmit={handleCreateOpeningBalance} className="space-y-3 text-xs">
            <div><label className={labelCls}>Entry Date *</label><input type="date" required value={obForm.entry_date} onChange={(e) => setObForm({ ...obForm, entry_date: e.target.value })} className={inputCls} /></div>
            {obForm.lines.map((l, idx) => (
              <div key={idx} className="grid grid-cols-3 gap-2">
                <SearchableSelect value={l.accountCode} onChange={(e) => { const n = [...obForm.lines]; n[idx].accountCode = e.target.value; setObForm({ ...obForm, lines: n }); }} placeholder="-- Account --">
                  <option value="">-- Account --</option>
                  {accounts.map((a) => <option key={a.id} value={a.account_code}>{a.account_code} - {a.account_name}</option>)}
                </SearchableSelect>
                <input type="number" step="0.01" placeholder="Debit" value={l.debit} onChange={(e) => { const n = [...obForm.lines]; n[idx].debit = e.target.value; setObForm({ ...obForm, lines: n }); }} className={inputCls} />
                <input type="number" step="0.01" placeholder="Credit" value={l.credit} onChange={(e) => { const n = [...obForm.lines]; n[idx].credit = e.target.value; setObForm({ ...obForm, lines: n }); }} className={inputCls} />
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2 border-t"><Button variant="outline" size="sm" type="button" onClick={() => setIsOBModalOpen(false)}>Cancel</Button><Button variant="primary" size="sm" type="submit">Post Opening Balances</Button></div>
          </form>
        </Modal>

        {/* Create Tax Code Modal */}
        <Modal isOpen={isTaxModalOpen} onClose={() => setIsTaxModalOpen(false)} title="Create Tax Code" subtitle="Created inactive by default; requires finance:approve to activate" size="md">
          <form onSubmit={handleCreateTax} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Tax Code *</label><input type="text" required value={taxForm.tax_code} onChange={(e) => setTaxForm({ ...taxForm, tax_code: e.target.value })} placeholder="e.g. GST10" className={inputCls} /></div>
              <div><label className={labelCls}>Tax Name *</label><input type="text" required value={taxForm.tax_name} onChange={(e) => setTaxForm({ ...taxForm, tax_name: e.target.value })} placeholder="e.g. Sales Tax 10%" className={inputCls} /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><label className={labelCls}>Type</label><select value={taxForm.tax_type} onChange={(e) => setTaxForm({ ...taxForm, tax_type: e.target.value })} className={inputCls}><option value="output">Output Tax</option><option value="exempt">Exempt</option></select></div>
              <div><label className={labelCls}>Rate (%)</label><input type="number" step="0.01" min="0" value={taxForm.rate_percent} onChange={(e) => setTaxForm({ ...taxForm, rate_percent: e.target.value })} className={inputCls} /></div>
              <div><label className={labelCls}>Effective From *</label><input type="date" required value={taxForm.effective_from} onChange={(e) => setTaxForm({ ...taxForm, effective_from: e.target.value })} className={inputCls} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t"><Button variant="outline" size="sm" type="button" onClick={() => setIsTaxModalOpen(false)}>Cancel</Button><Button variant="primary" size="sm" type="submit">Create Tax Code</Button></div>
          </form>
        </Modal>

        {/* Fund Transfer Modal */}
        <Modal isOpen={isTransferModalOpen} onClose={() => setIsTransferModalOpen(false)} title="Cash & Bank Fund Transfer" subtitle="Moves funds between 1010 Cash and 1020 Bank without revenue/expense distortion" size="md">
          <form onSubmit={handleCreateTransfer} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>From Account *</label>
                <SearchableSelect value={transferForm.from_account_code} onChange={(e) => setTransferForm({ ...transferForm, from_account_code: e.target.value })} placeholder="-- Source --">
                  <option value="1010">1010 - Cash on Hand</option>
                  <option value="1020">1020 - Bank Account</option>
                </SearchableSelect>
              </div>
              <div>
                <label className={labelCls}>To Account *</label>
                <SearchableSelect value={transferForm.to_account_code} onChange={(e) => setTransferForm({ ...transferForm, to_account_code: e.target.value })} placeholder="-- Destination --">
                  <option value="1020">1020 - Bank Account</option>
                  <option value="1010">1010 - Cash on Hand</option>
                </SearchableSelect>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Amount (Rs.) *</label><input type="number" step="0.01" min="0.01" required value={transferForm.amount} onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })} className={inputCls} /></div>
              <div><label className={labelCls}>Transfer Date *</label><input type="date" required value={transferForm.transfer_date} onChange={(e) => setTransferForm({ ...transferForm, transfer_date: e.target.value })} className={inputCls} /></div>
            </div>
            <div><label className={labelCls}>Reference / Description</label><input type="text" value={transferForm.description} onChange={(e) => setTransferForm({ ...transferForm, description: e.target.value })} placeholder="Cash deposit to operating bank" className={inputCls} /></div>
            <div className="flex justify-end gap-2 pt-2 border-t"><Button variant="outline" size="sm" type="button" onClick={() => setIsTransferModalOpen(false)}>Cancel</Button><Button variant="primary" size="sm" type="submit">Post Fund Transfer</Button></div>
          </form>
        </Modal>

        {/* Bank Reconciliation Modal */}
        <Modal isOpen={isBankRecModalOpen} onClose={() => setIsBankRecModalOpen(false)} title="Record Bank Statement Reconciliation" subtitle="Compares independent bank statement closing balance against 1020 GL" size="md">
          <form onSubmit={handleCreateBankRec} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Statement Date *</label><input type="date" required value={bankRecForm.statement_date} onChange={(e) => setBankRecForm({ ...bankRecForm, statement_date: e.target.value })} className={inputCls} /></div>
              <div><label className={labelCls}>Statement Closing Balance (Rs.) *</label><input type="number" step="0.01" required value={bankRecForm.statement_balance} onChange={(e) => setBankRecForm({ ...bankRecForm, statement_balance: e.target.value })} className={inputCls} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t"><Button variant="outline" size="sm" type="button" onClick={() => setIsBankRecModalOpen(false)}>Cancel</Button><Button variant="primary" size="sm" type="submit">Save Reconciliation</Button></div>
          </form>
        </Modal>

        {/* Permanent Deletion Modal for Accounts */}
        <Modal
          isOpen={deleteModalOpen}
          onClose={() => { setDeleteModalOpen(false); setAccountToDelete(null); }}
          title="Permanently Delete Ledger Account"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteModalOpen(false); setAccountToDelete(null); }}>Cancel</Button>
              <Button variant="danger" loading={deleting} onClick={handleDeleteAccount}>Delete Permanently</Button>
            </>
          }
        >
          {deleteError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{deleteError}</span>
            </div>
          )}
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
            <p>Are you sure you want to permanently delete account <strong className="text-slate-900 dark:text-white">{accountToDelete?.account_code} - {accountToDelete?.account_name}</strong>?</p>
            <p className="text-rose-600 dark:text-rose-400 font-medium text-[11px]">
              Notice: Hard deletion is strictly blocked with HTTP 409 Conflict if this account has existing journal transactions or a non-zero balance.
            </p>
          </div>
        </Modal>
      </div>
    </AppLayout>
  );
}
