'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  DollarSign, Plus, BookOpen, Layers, TrendingDown, 
  CheckCircle2, AlertCircle, Scale 
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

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

  // Modals
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);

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

  const fetchFinanceData = useCallback(async () => {
    try {
      setLoading(true);
      const [accRes, jrnRes, expRes, stmtRes, recRes, perRes, trfRes, taxRes] = await Promise.all([
        fetch('/api/finance/accounts'),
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
        setError(json.message || 'Failed to record expense');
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

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/finance/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(accountForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to create ledger account');
      } else {
        setIsAccountModalOpen(false);
        setAccountForm({ account_code: '', account_name: '', account_type: 'Asset' });
        fetchFinanceData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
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
          title="Finance, Chart of Accounts & General Ledger"
          subtitle="Double-entry accounting, balanced journals, trial balance and operational expenses"
          breadcrumb="Financial / Finance"
          actions={
            <div className="flex items-center gap-2">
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
            </div>
          }
        />

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {/* 1. Chart of Accounts Tab */}
        {activeTab === 'accounts' && (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Account Name</th>
                    <th className="py-3 px-4">Classification</th>
                    <th className="py-3 px-4 text-right">Current Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan="4" className="text-center py-10">
                        <LoadingSpinner text="Loading accounts..." />
                      </td>
                    </tr>
                  ) : accounts.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-6">
                        <EmptyState icon={BookOpen} title="No accounts found" description="The chart of accounts is currently empty." />
                      </td>
                    </tr>
                  ) : (
                    accounts.map((acc) => (
                      <tr key={acc.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{acc.account_code}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{acc.account_name}</td>
                        <td className="py-2.5 px-4">
                          <Badge variant={
                            acc.account_type === 'Asset' ? 'primary' :
                            acc.account_type === 'Liability' ? 'danger' :
                            acc.account_type === 'Revenue' ? 'success' :
                            acc.account_type === 'Expense' ? 'warning' : 'primary'
                          }>
                            {acc.account_type}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-800 dark:text-slate-200">Rs. {parseFloat(acc.current_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* 2. Posted Journals Tab */}
        {activeTab === 'journals' && (
          <div className="space-y-4">
            {journals.length === 0 ? (
              <Card>
                <EmptyState
                  icon={Scale}
                  title="No journal entries posted yet"
                  description="Payments, GRNs, expenses, and payroll automatically generate balanced journals."
                />
              </Card>
            ) : (
              journals.map((j) => (
                <Card key={j.id} className="hover:border-slate-300 dark:hover:border-slate-600 transition-colors">
                  <div className="flex justify-between items-start mb-2 border-b border-slate-100 dark:border-navy-800 pb-2">
                    <div>
                      <span className="font-mono font-bold text-teal-700 dark:text-[#087F8C] text-sm">{j.entry_number}</span>
                      <span className="text-slate-500 dark:text-slate-400 text-xs ml-3 font-mono">{j.entry_date}</span>
                    </div>
                    <Badge variant="success">Balanced & Posted</Badge>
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
                            {parseFloat(l.debit) > 0 ? `$${parseFloat(l.debit).toFixed(2)}` : '-'}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {parseFloat(l.credit) > 0 ? `$${parseFloat(l.credit).toFixed(2)}` : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              ))
            )}
          </div>
        )}

        {/* 3. Expenses Tab */}
        {activeTab === 'expenses' && (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">Expense #</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Payee / Vendor</th>
                    <th className="py-3 px-4">Payment Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Ledger Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-6">
                        <EmptyState icon={TrendingDown} title="No expenses recorded" description="Record an operational expense payout to disburse funds." />
                      </td>
                    </tr>
                  ) : (
                    expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-800 dark:text-slate-200">{exp.expense_number}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{exp.expense_category}</td>
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{exp.payee}</td>
                        <td className="py-2.5 px-4 uppercase font-semibold text-slate-600 dark:text-slate-400">{exp.payment_method}</td>
                        <td className="py-2.5 px-4 text-right font-bold text-rose-600 dark:text-rose-400 font-mono">Rs. {parseFloat(exp.amount).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">{exp.account_code} - {exp.account_name}</td>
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
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 font-semibold border-b">
                    <tr><th className="py-2.5 px-4">Code</th><th className="py-2.5 px-4">Account</th><th className="py-2.5 px-4">Type</th><th className="py-2.5 px-4 text-right">Period Debit</th><th className="py-2.5 px-4 text-right">Period Credit</th><th className="py-2.5 px-4 text-right">Closing Balance</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                    {(statements.trialBalance?.accounts || []).map((a) => (
                      <tr key={a.account_code}><td className="py-2 px-4 font-mono">{a.account_code}</td><td className="py-2 px-4">{a.account_name}</td><td className="py-2 px-4">{a.account_type}</td><td className="py-2 px-4 text-right">Rs. {Number(a.period_debit).toFixed(2)}</td><td className="py-2 px-4 text-right">Rs. {Number(a.period_credit).toFixed(2)}</td><td className="py-2 px-4 text-right font-semibold">Rs. {Number(a.closing_balance).toFixed(2)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* 5. 11-Area Subledger Reconciliation Tab */}
        {activeTab === 'reconciliation' && reconciliation && (
          <Card noPadding>
            <div className="p-4 border-b border-slate-200 dark:border-navy-700 text-xs font-bold flex justify-between">
              <span>11-Area Automated Subledger-to-GL Reconciliation</span>
              <Badge variant={reconciliation.allReconciled ? 'success' : 'warning'}>{reconciliation.allReconciled ? 'ALL RECONCILED' : 'VARIANCES DETECTED'}</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 font-semibold border-b">
                  <tr><th className="py-2.5 px-4">#</th><th className="py-2.5 px-4">Reconciliation Area</th><th className="py-2.5 px-4">GL Code</th><th className="py-2.5 px-4 text-right">Subledger</th><th className="py-2.5 px-4 text-right">GL Balance</th><th className="py-2.5 px-4 text-right">Difference</th><th className="py-2.5 px-4">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                  {(reconciliation.areas || []).map((r) => (
                    <tr key={r.id}><td className="py-2 px-4">{r.id}</td><td className="py-2 px-4 font-semibold">{r.area}</td><td className="py-2 px-4 font-mono">{r.accountCode}</td><td className="py-2 px-4 text-right">Rs. {Number(r.subledgerBalance).toFixed(2)}</td><td className="py-2 px-4 text-right">Rs. {Number(r.glBalance).toFixed(2)}</td><td className="py-2 px-4 text-right">Rs. {Number(r.difference).toFixed(2)}</td><td className="py-2 px-4"><Badge variant={r.status === 'RECONCILED' ? 'success' : 'danger'}>{r.status}</Badge></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* 6. Periods, Transfers & Configurable Tax Codes Tab */}
        {activeTab === 'periods' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <Card noPadding>
              <div className="p-4 border-b font-bold">Financial Periods ({periodsData.periods?.length || 0})</div>
              <div className="p-4 space-y-2">
                {(periodsData.periods || []).length === 0 ? <div className="text-slate-400">No accounting periods configured yet.</div> : (periodsData.periods || []).map((p) => (
                  <div key={p.id} className="flex justify-between items-center border-b pb-1.5"><span>{p.period_name} ({p.start_date} – {p.end_date})</span><Badge variant={p.status === 'open' ? 'success' : 'warning'}>{p.status}</Badge></div>
                ))}
              </div>
            </Card>
            <Card noPadding>
              <div className="p-4 border-b font-bold">Configured Tax Codes ({taxCodes.length}) &amp; Fund Transfers ({transfersData.transfers?.length || 0})</div>
              <div className="p-4 space-y-2">
                {taxCodes.length === 0 ? <div className="text-slate-400">No tax codes configured (nonzero tax disabled pending accountant approval).</div> : taxCodes.map((tc) => (
                  <div key={tc.id} className="flex justify-between items-center border-b pb-1.5"><span>{tc.tax_code} — {tc.tax_name} ({tc.rate_percent}%)</span><Badge variant={tc.is_active ? 'success' : 'secondary'}>{tc.is_active ? 'Active' : 'Inactive'}</Badge></div>
                ))}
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
                {accounts.filter(a => a.account_type === 'Expense').map((a) => (
                  <option key={a.id} value={a.id} data-code={a.account_code}>{a.account_code} - {a.account_name}</option>
                ))}
              </SearchableSelect>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsExpenseModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Expense Payout
              </Button>
            </div>
          </form>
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

        {/* 3. New Account Modal */}
        <Modal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          title="Create New Ledger Account"
          subtitle="Add an account to your Chart of Accounts"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateAccount} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Account Code *</label>
              <input
                type="text"
                required
                value={accountForm.account_code}
                onChange={(e) => setAccountForm({ ...accountForm, account_code: e.target.value })}
                placeholder="e.g. 1010, 2010, 4010"
                className={inputCls}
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
                value={accountForm.account_type}
                onChange={(e) => setAccountForm({ ...accountForm, account_type: e.target.value })}
                className={inputCls}
              >
                <option value="Asset">Asset</option>
                <option value="Liability">Liability</option>
                <option value="Equity">Equity</option>
                <option value="Revenue">Revenue</option>
                <option value="Expense">Expense</option>
              </select>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsAccountModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Create Account
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}
