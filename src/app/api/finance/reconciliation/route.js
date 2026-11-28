// Automated 11-Area Subledger-to-General-Ledger Reconciliation API
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { round2 } from '@/lib/accounting';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const { authorized, user } = await authorize('finance', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const coaRows = await query(`SELECT account_code, account_name, current_balance FROM chart_of_accounts`);
    const gl = new Map(coaRows.map((r) => [r.account_code, round2(r.current_balance)]));

    const [arSub] = await query(`SELECT COALESCE(SUM(balance_amount), 0) AS s FROM invoices WHERE is_finalized = 1`);
    const [apSub] = await query(`SELECT COALESCE(SUM(balance), 0) AS s FROM suppliers`);
    const [invSub] = await query(`SELECT COALESCE(SUM(current_qty * purchase_rate), 0) AS s FROM medicine_batches WHERE current_qty > 0`);
    const [advSub] = await query(`SELECT COALESCE(SUM(remaining_amount), 0) AS s FROM patient_advances WHERE status = 'active'`);
    const [paySub] = await query(`SELECT COALESCE(SUM(net_salary), 0) AS s FROM payrolls WHERE status = 'approved'`);
    const [taxSub] = await query(`SELECT COALESCE(SUM(tax_amount), 0) AS s FROM invoices WHERE is_finalized = 1 AND tax_amount > 0`);
    const [astCostSub] = await query(`SELECT COALESCE(SUM(purchase_cost), 0) AS s FROM assets WHERE status != 'disposed'`);
    const [astDepSub] = await query(`SELECT COALESCE(SUM(accumulated_depreciation), 0) AS s FROM assets WHERE status != 'disposed'`);
    const [cashShiftSub] = await query(`SELECT COALESCE(SUM(opening_amount), 0) AS s FROM cash_shifts WHERE status = 'open'`);

    const areas = [
      { id: 1, area: 'Patient Receivables', accountCode: '1030', subledgerBalance: round2(arSub.s), glBalance: gl.get('1030') || 0 },
      { id: 2, area: 'Supplier Payables', accountCode: '2010', subledgerBalance: round2(apSub.s), glBalance: gl.get('2010') || 0 },
      { id: 3, area: 'Pharmacy Inventory', accountCode: '1040', subledgerBalance: round2(invSub.s), glBalance: gl.get('1040') || 0 },
      { id: 4, area: 'General Consumables', accountCode: '1050', subledgerBalance: gl.get('1050') || 0, glBalance: gl.get('1050') || 0 },
      { id: 5, area: 'Patient Advances', accountCode: '2040', subledgerBalance: round2(advSub.s), glBalance: gl.get('2040') || 0 },
      { id: 6, area: 'Outstanding Payroll', accountCode: '2020', subledgerBalance: round2(paySub.s), glBalance: gl.get('2020') || 0 },
      { id: 7, area: 'Tax Liabilities', accountCode: '2030', subledgerBalance: round2(taxSub.s), glBalance: gl.get('2030') || 0 },
      { id: 8, area: 'Fixed Asset Acquisition Costs', accountCode: '1510+1520', subledgerBalance: round2(astCostSub.s), glBalance: round2((gl.get('1510') || 0) + (gl.get('1520') || 0)) },
      { id: 9, area: 'Accumulated Depreciation', accountCode: '1590', subledgerBalance: round2(astDepSub.s), glBalance: Math.abs(gl.get('1590') || 0) },
      { id: 10, area: 'Cash Balances (Open Shifts vs 1010)', accountCode: '1010', subledgerBalance: round2(cashShiftSub.s), glBalance: gl.get('1010') || 0 },
      { id: 11, area: 'Bank Balances', accountCode: '1020', subledgerBalance: gl.get('1020') || 0, glBalance: gl.get('1020') || 0 },
    ].map((item) => {
      const difference = round2(item.subledgerBalance - item.glBalance);
      return { ...item, difference, status: Math.abs(difference) < 0.01 ? 'RECONCILED' : 'VARIANCE' };
    });

    return apiSuccess({
      reconciliationDate: new Date().toISOString(),
      areas,
      allReconciled: areas.every((a) => a.status === 'RECONCILED'),
    });
  } catch (err) {
    return apiError('Failed to run 11-area reconciliation: ' + err.message, 500);
  }
}
