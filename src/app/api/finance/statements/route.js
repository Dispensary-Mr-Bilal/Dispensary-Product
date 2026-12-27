// Integrated Financial Statements & Aging API (GL, Trial Balance, P&L, Balance Sheet, Cash Flow, AR/AP Aging)
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole } from '@/lib/permissions-config';
import { apiSuccess, apiError } from '@/lib/security';
import { round2 } from '@/lib/accounting';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('finance', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  const normRole = normalizeRole(user.role);
  if (['Doctor', 'Nurse', 'LabTechnician', 'Pharmacist', 'Receptionist', 'InventoryManager'].includes(normRole)) {
    return apiError('Access forbidden: clinical/operational staff cannot access financial statements', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const fromDate = searchParams.get('fromDate');
    const toDate = searchParams.get('toDate');
    let dateWhere = '';
    const dateParams = [];
    if (fromDate) { dateWhere += ' AND je.entry_date >= ?'; dateParams.push(fromDate); }
    if (toDate) { dateWhere += ' AND je.entry_date <= ?'; dateParams.push(toDate); }

    // 1. Trial Balance from posted journal_entry_lines
    const tbRows = await query(
      `SELECT coa.account_code, coa.account_name, coa.account_type, coa.current_balance,
              COALESCE(SUM(jel.debit), 0) AS period_debit,
              COALESCE(SUM(jel.credit), 0) AS period_credit
       FROM chart_of_accounts coa
       LEFT JOIN journal_entry_lines jel ON coa.id = jel.account_id
       LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id AND je.status IN ('posted','reversed') ${dateWhere}
       WHERE coa.is_active = 1
       GROUP BY coa.id
       ORDER BY coa.account_code ASC`,
      dateParams
    );

    let totalDebit = 0;
    let totalCredit = 0;
    const trialBalance = tbRows.map((r) => {
      const pd = round2(r.period_debit);
      const pc = round2(r.period_credit);
      const isDrNormal = ['Asset', 'Expense'].includes(r.account_type);
      const net = isDrNormal ? round2(pd - pc) : round2(pc - pd);
      totalDebit = round2(totalDebit + pd);
      totalCredit = round2(totalCredit + pc);
      return {
        account_code: r.account_code,
        account_name: r.account_name,
        account_type: r.account_type,
        period_debit: pd,
        period_credit: pc,
        closing_balance: round2(r.current_balance),
        net_movement: net,
      };
    });

    // 2. Income Statement
    const revenues = trialBalance.filter((a) => a.account_type === 'Revenue');
    const expenses = trialBalance.filter((a) => a.account_type === 'Expense');
    const totalRevenue = round2(revenues.reduce((s, a) => s + a.closing_balance, 0));
    const cogs = round2(expenses.find((a) => a.account_code === '5010')?.closing_balance || 0);
    const grossProfit = round2(totalRevenue - cogs);
    const totalExpenses = round2(expenses.reduce((s, a) => s + a.closing_balance, 0));
    const operatingExpenses = round2(totalExpenses - cogs);
    const netIncome = round2(totalRevenue - totalExpenses);

    // 3. Balance Sheet (Contra-assets 1039 & 1590 carry negative/credit balances reducing gross assets)
    const assets = trialBalance.filter((a) => a.account_type === 'Asset');
    const liabilities = trialBalance.filter((a) => a.account_type === 'Liability');
    const equities = trialBalance.filter((a) => a.account_type === 'Equity');
    const totalAssets = round2(assets.reduce((s, a) => s + a.closing_balance, 0));
    const totalLiabilities = round2(liabilities.reduce((s, a) => s + a.closing_balance, 0));
    const totalEquityBase = round2(equities.reduce((s, a) => s + a.closing_balance, 0));
    const totalLiabilitiesAndEquity = round2(totalLiabilities + totalEquityBase + netIncome);

    // 4. Cash Flow Statement (Direct from 1010 + 1020 lines)
    const cfRows = await query(
      `SELECT je.reference_type, COALESCE(SUM(jel.debit - jel.credit), 0) AS net_cash
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       JOIN chart_of_accounts coa ON jel.account_id = coa.id
       WHERE coa.account_code IN ('1010', '1020') AND je.status IN ('posted','reversed') ${dateWhere}
       GROUP BY je.reference_type`,
      dateParams
    );
    let operatingCash = 0;
    let investingCash = 0;
    let financingCash = 0;
    for (const r of cfRows) {
      const amt = round2(r.net_cash);
      if (['asset_acquisition', 'asset_disposal'].includes(r.reference_type)) investingCash = round2(investingCash + amt);
      else if (['opening_balance', 'manual_entry'].includes(r.reference_type)) financingCash = round2(financingCash + amt);
      else operatingCash = round2(operatingCash + amt);
    }
    const closingCash = round2(
      (assets.find((a) => a.account_code === '1010')?.closing_balance || 0) +
      (assets.find((a) => a.account_code === '1020')?.closing_balance || 0)
    );

    // 5. Patient Receivable Aging & Supplier Payable Aging
    const [arAging] = await query(`
      SELECT
        COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), COALESCE(due_date, DATE(created_at))) <= 0 THEN balance_amount ELSE 0 END), 0) AS current_amt,
        COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), COALESCE(due_date, DATE(created_at))) BETWEEN 1 AND 30 THEN balance_amount ELSE 0 END), 0) AS days_1_30,
        COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), COALESCE(due_date, DATE(created_at))) BETWEEN 31 AND 60 THEN balance_amount ELSE 0 END), 0) AS days_31_60,
        COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), COALESCE(due_date, DATE(created_at))) BETWEEN 61 AND 90 THEN balance_amount ELSE 0 END), 0) AS days_61_90,
        COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), COALESCE(due_date, DATE(created_at))) > 90 THEN balance_amount ELSE 0 END), 0) AS days_over_90
      FROM invoices WHERE balance_amount > 0
    `);

    const apSuppliers = await query(
      `SELECT id, supplier_code, supplier_name, balance FROM suppliers WHERE balance > 0 ORDER BY balance DESC`
    );

    return apiSuccess({
      trialBalance: {
        accounts: trialBalance,
        totalDebit,
        totalCredit,
        isBalanced: Math.abs(totalDebit - totalCredit) < 0.01,
      },
      incomeStatement: {
        revenues,
        totalRevenue,
        cogs,
        grossProfit,
        expenses,
        operatingExpenses,
        totalExpenses,
        netIncome,
      },
      balanceSheet: {
        assets,
        liabilities,
        equities,
        totalAssets,
        totalLiabilities,
        totalEquityBase,
        currentPeriodNetIncome: netIncome,
        totalLiabilitiesAndEquity,
        equationBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.01,
      },
      cashFlow: {
        operatingCash,
        investingCash,
        financingCash,
        netCashMovement: round2(operatingCash + investingCash + financingCash),
        closingCash,
      },
      arAging,
      apSuppliers,
    });
  } catch (err) {
    return apiError('Failed to generate financial statements: ' + err.message, err.status || 500);
  }
}
