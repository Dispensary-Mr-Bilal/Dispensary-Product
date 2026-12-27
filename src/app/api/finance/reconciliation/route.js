// Automated 11-Area Subledger-to-General-Ledger Reconciliation & Bank Reconciliation API
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { round2 } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('finance', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const asOfDate = searchParams.get('asOfDate') || new Date().toISOString().split('T')[0];
    const branchId = searchParams.get('branchId') ? parseInt(searchParams.get('branchId'), 10) : null;
    const accountFilter = searchParams.get('accountCode') || null;
    const periodId = searchParams.get('periodId') ? parseInt(searchParams.get('periodId'), 10) : null;

    let effAsOf = asOfDate;
    if (periodId) {
      const pRows = await query(`SELECT end_date FROM financial_periods WHERE id = ? LIMIT 1`, [periodId]);
      if (pRows.length > 0 && pRows[0].end_date) {
        effAsOf = new Date(pRows[0].end_date).toISOString().split('T')[0];
      }
    }

    // Historical GL balance up to effAsOf (includes both posted & reversed original + reversing journals)
    const glParams = [effAsOf];
    let branchJoinClause = '';
    if (branchId) {
      branchJoinClause = ' AND je.branch_id = ?';
      glParams.push(branchId);
    }
    const coaRows = await query(
      `SELECT coa.account_code, coa.account_name, coa.account_type,
              COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN
                CASE WHEN coa.account_type IN ('Asset','Expense') THEN (jel.debit - jel.credit) ELSE (jel.credit - jel.debit) END
              ELSE 0 END), 0) AS hist_balance
       FROM chart_of_accounts coa
       LEFT JOIN journal_entry_lines jel ON coa.id = jel.account_id
       LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id
         AND je.status IN ('posted','reversed')
         AND je.entry_date <= ? ${branchJoinClause}
       GROUP BY coa.id`,
      glParams
    );
    const gl = new Map(coaRows.map((r) => [r.account_code, round2(r.hist_balance)]));

    const [arSub] = await query(
      `SELECT COALESCE(SUM(balance_amount), 0) AS s FROM invoices WHERE is_finalized = 1 AND DATE(created_at) <= ?`,
      [effAsOf]
    );
    const [apSub] = await query(`SELECT COALESCE(SUM(balance), 0) AS s FROM suppliers`);
    const [invSub] = await query(
      `SELECT COALESCE(SUM(current_qty * purchase_rate), 0) AS s FROM medicine_batches WHERE current_qty > 0`
    );
    const [advSub] = await query(
      `SELECT COALESCE(SUM(remaining_amount), 0) AS s FROM patient_advances WHERE status = 'active' AND DATE(created_at) <= ?`,
      [effAsOf]
    );
    const [paySub] = await query(`SELECT COALESCE(SUM(net_salary), 0) AS s FROM payrolls WHERE status = 'approved'`);
    const [taxSub] = await query(
      `SELECT COALESCE(SUM(tax_amount), 0) AS s FROM invoices WHERE is_finalized = 1 AND tax_amount > 0 AND DATE(created_at) <= ?`,
      [effAsOf]
    );
    const [astCostSub] = await query(
      `SELECT COALESCE(SUM(purchase_cost), 0) AS s FROM assets WHERE status != 'disposed' AND purchase_date <= ?`,
      [effAsOf]
    );
    const [astDepSub] = await query(
      `SELECT COALESCE(SUM(accumulated_depreciation), 0) AS s FROM assets WHERE status != 'disposed'`
    );

    // Independent Cash (1010) calculation from actual cash movements up to effAsOf
    const [cashOB] = await query(
      `SELECT COALESCE(SUM(debit - credit), 0) AS s FROM opening_balances WHERE account_code = '1010' AND entry_date <= ?`,
      [effAsOf]
    );
    const [cashPay] = await query(
      `SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE payment_method = 'cash' AND payment_date <= ?`,
      [effAsOf]
    );
    const [cashExp] = await query(
      `SELECT COALESCE(SUM(amount), 0) AS s FROM expenses WHERE payment_method = 'cash' AND DATE(created_at) <= ?`,
      [effAsOf]
    );
    const [cashSup] = await query(
      `SELECT COALESCE(SUM(amount), 0) AS s FROM supplier_payments WHERE payment_method = 'cash' AND payment_date <= ?`,
      [effAsOf]
    );
    const [cashAdvCol] = await query(
      `SELECT COALESCE(SUM(original_amount), 0) AS s FROM patient_advances WHERE payment_method = 'cash' AND collection_date <= ?`,
      [effAsOf]
    );
    const [cashAdvRef] = await query(
      `SELECT COALESCE(SUM(refund_amount), 0) AS s FROM patient_advance_refunds WHERE payment_method = 'cash' AND refund_date <= ?`,
      [effAsOf]
    );
    const [cashTrf] = await query(
      `SELECT
         COALESCE(SUM(CASE WHEN ft.to_account_code = '1010' THEN ft.amount ELSE 0 END), 0) -
         COALESCE(SUM(CASE WHEN ft.from_account_code = '1010' THEN ft.amount ELSE 0 END), 0) AS s
       FROM fund_transfers ft
       LEFT JOIN journal_entries je ON ft.journal_entry_id = je.id
       WHERE ft.transfer_date <= ? AND (ft.journal_entry_id IS NULL OR je.status = 'posted')`,
      [effAsOf]
    );
    const [openShiftCash] = await query(
      `SELECT COALESCE(SUM(opening_amount), 0) AS s FROM cash_shifts WHERE status = 'open'`
    );
    const independentCash = round2(
      Number(cashOB.s || 0) +
      Number(cashPay.s || 0) +
      Number(cashAdvCol.s || 0) +
      Number(cashTrf.s || 0) -
      Number(cashAdvRef.s || 0) -
      Number(cashExp.s || 0) -
      Number(cashSup.s || 0)
    );

    // Independent Bank (1020) from bank_reconciliations + uncleared items
    const bankRecRows = await query(
      `SELECT * FROM bank_reconciliations WHERE account_code = '1020' AND statement_date <= ? ORDER BY statement_date DESC, id DESC LIMIT 1`,
      [effAsOf]
    );
    let bankSubledger = null;
    let bankNote = 'No bank statement reconciliation recorded yet';
    if (bankRecRows.length > 0) {
      const latestRec = bankRecRows[0];
      const [uncleared] = await query(
        `SELECT COALESCE(SUM(CASE WHEN is_cleared = 0 THEN amount ELSE 0 END), 0) AS s FROM bank_reconciliation_items WHERE reconciliation_id = ?`,
        [latestRec.id]
      );
      bankSubledger = round2(Number(latestRec.statement_balance) + Number(uncleared.s || 0));
      bankNote = `Statement ${latestRec.reconciliation_number} (${new Date(latestRec.statement_date).toISOString().split('T')[0]}, ${latestRec.status})`;
    }

    const bankReconciliations = await query(
      `SELECT br.*, u.full_name AS reconciled_by_name
       FROM bank_reconciliations br
       LEFT JOIN users u ON br.reconciled_by = u.id
       ORDER BY br.statement_date DESC, br.id DESC LIMIT 20`
    );

    const approvalRows = await query(
      `SELECT ra.*, u.full_name AS approved_by_name
       FROM reconciliation_approvals ra
       LEFT JOIN users u ON ra.approved_by = u.id
       WHERE ra.is_active = 1`
    );
    const approvalMap = new Map(approvalRows.map((r) => [r.account_code, r]));
    const consumablesApproval = approvalMap.get('1050');

    let areas = [
      { id: 1, area: 'Patient Receivables', accountCode: '1030', subledgerBalance: round2(arSub.s), glBalance: gl.get('1030') || 0 },
      { id: 2, area: 'Supplier Payables', accountCode: '2010', subledgerBalance: round2(apSub.s), glBalance: gl.get('2010') || 0 },
      { id: 3, area: 'Pharmacy Inventory', accountCode: '1040', subledgerBalance: round2(invSub.s), glBalance: gl.get('1040') || 0 },
      {
        id: 4,
        area: 'General Consumables',
        accountCode: '1050',
        subledgerBalance: null,
        glBalance: gl.get('1050') || 0,
        note: consumablesApproval
          ? `Approved N/A by ${consumablesApproval.approved_by_name || 'Accountant'}: ${consumablesApproval.reason}`
          : 'Independent general consumables subledger not configured',
        forcedStatus: consumablesApproval ? 'APPROVED_NOT_APPLICABLE' : 'NOT_CONFIGURED',
      },
      { id: 5, area: 'Patient Advances', accountCode: '2040', subledgerBalance: round2(advSub.s), glBalance: gl.get('2040') || 0 },
      { id: 6, area: 'Outstanding Payroll', accountCode: '2020', subledgerBalance: round2(paySub.s), glBalance: gl.get('2020') || 0 },
      { id: 7, area: 'Tax Liabilities', accountCode: '2030', subledgerBalance: round2(taxSub.s), glBalance: gl.get('2030') || 0 },
      { id: 8, area: 'Fixed Asset Acquisition Costs', accountCode: '1510+1520', subledgerBalance: round2(astCostSub.s), glBalance: round2((gl.get('1510') || 0) + (gl.get('1520') || 0)) },
      { id: 9, area: 'Accumulated Depreciation', accountCode: '1590', subledgerBalance: round2(astDepSub.s), glBalance: Math.abs(gl.get('1590') || 0) },
      {
        id: 10,
        area: 'Cash on Hand (Movements vs 1010)',
        accountCode: '1010',
        subledgerBalance: independentCash,
        glBalance: gl.get('1010') || 0,
        note: `Open cashier drawer floats: Rs. ${round2(openShiftCash.s).toFixed(2)}`,
      },
      {
        id: 11,
        area: 'Bank Balances (Statement vs 1020)',
        accountCode: '1020',
        subledgerBalance: bankSubledger,
        glBalance: gl.get('1020') || 0,
        note: bankNote,
        forcedStatus: bankSubledger === null ? 'NOT_RECONCILED' : undefined,
      },
    ].map((item) => {
      if (item.forcedStatus) {
        return { ...item, difference: null, status: item.forcedStatus };
      }
      const difference = round2(item.subledgerBalance - item.glBalance);
      return { ...item, difference, status: Math.abs(difference) < 0.01 ? 'RECONCILED' : 'VARIANCE' };
    });

    if (accountFilter) {
      areas = areas.filter((a) => a.accountCode.includes(accountFilter));
    }

    const statusCounts = {
      reconciled: areas.filter((a) => a.status === 'RECONCILED').length,
      variance: areas.filter((a) => a.status === 'VARIANCE').length,
      notConfigured: areas.filter((a) => a.status === 'NOT_CONFIGURED').length,
      notReconciled: areas.filter((a) => a.status === 'NOT_RECONCILED').length,
      approvedNotApplicable: areas.filter((a) => a.status === 'APPROVED_NOT_APPLICABLE').length,
    };

    return apiSuccess({
      reconciliationDate: new Date().toISOString(),
      asOfDate: effAsOf,
      branchId,
      areas,
      bankReconciliations,
      statusCounts,
      allReconciled: areas.length > 0 && areas.every((a) => a.status === 'RECONCILED' || a.status === 'APPROVED_NOT_APPLICABLE'),
    });
  } catch (err) {
    return apiError('Failed to run 11-area reconciliation: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('finance', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const { account_code = '1020', statement_date, statement_balance, items = [] } = await request.json();
    if (!statement_date || statement_balance === undefined || statement_balance === null) {
      return apiError('statement_date and statement_balance are required', 400);
    }

    const res = await withTransaction(async (conn) => {
      const [coaRows] = await conn.query(
        `SELECT current_balance FROM chart_of_accounts WHERE account_code = ? LIMIT 1`,
        [account_code]
      );
      if (!coaRows.length) throw new Error(`Account ${account_code} not found`);
      const bookBalance = round2(coaRows[0].current_balance);
      const stmtBal = round2(statement_balance);
      const unclearedSum = round2(items.filter((i) => !i.is_cleared).reduce((s, i) => s + Number(i.amount || 0), 0));
      const adjustedStmt = round2(stmtBal + unclearedSum);
      const difference = round2(adjustedStmt - bookBalance);
      const recNum = `BREC-${Date.now()}`;

      const [ins] = await conn.query(
        `INSERT INTO bank_reconciliations (reconciliation_number, account_code, statement_date, statement_balance, book_balance, difference, status, reconciled_by)
         VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)`,
        [recNum, account_code, statement_date, stmtBal, bookBalance, difference, user.id]
      );
      for (const it of items) {
        if (!it.description) continue;
        await conn.query(
          `INSERT INTO bank_reconciliation_items (reconciliation_id, journal_entry_id, description, amount, is_cleared)
           VALUES (?, ?, ?, ?, ?)`,
          [ins.insertId, it.journal_entry_id || null, it.description, round2(it.amount), it.is_cleared ? 1 : 0]
        );
      }
      return { id: ins.insertId, reconciliationNumber: recNum, bookBalance, statementBalance: stmtBal, difference, status: 'draft' };
    });

    await logAudit({ userId: user.id, userName: user.username, action: 'BANK_RECONCILIATION_CREATED', module: 'finance', recordId: res.id, details: res });
    return apiSuccess(res, 'Bank reconciliation draft saved', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('finance', 'approve');
  if (!authorized) return apiError('Approval permission required to finalize bank reconciliation', 403);

  try {
    const { id } = await request.json();
    if (!id) return apiError('Reconciliation id is required', 400);
    const [rows] = await query(`SELECT * FROM bank_reconciliations WHERE id = ?`, [id]);
    if (!rows) return apiError('Bank reconciliation not found', 404);
    if (Math.abs(Number(rows.difference)) >= 0.01) {
      return apiError(`Cannot finalize reconciliation with non-zero difference (Rs. ${Number(rows.difference).toFixed(2)})`, 400);
    }
    await query(`UPDATE bank_reconciliations SET status = 'reconciled', reconciled_by = ? WHERE id = ?`, [user.id, id]);
    await logAudit({ userId: user.id, userName: user.username, action: 'BANK_RECONCILIATION_APPROVED', module: 'finance', recordId: id });
    return apiSuccess({ id, status: 'reconciled' }, 'Bank reconciliation finalized');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PUT(request) {
  const { authorized, user } = await authorize('finance', 'approve');
  if (!authorized) return apiError(user ? 'Accountant approval permission required' : 'Unauthorized', user ? 403 : 401);

  try {
    const { account_code, area_name, reason, revoke = false } = await request.json();
    if (!account_code) return apiError('account_code is required', 400);

    if (revoke) {
      await query(
        `UPDATE reconciliation_approvals SET is_active = 0, revoked_at = CURRENT_TIMESTAMP WHERE account_code = ?`,
        [account_code]
      );
      await logAudit({ userId: user.id, userName: user.username, action: 'RECONCILIATION_NA_REVOKED', module: 'finance', details: { account_code } });
      return apiSuccess({ account_code, is_active: 0 }, 'Reconciliation N/A approval revoked');
    }

    if (!reason || String(reason).trim().length < 5) {
      return apiError('A documented reason (at least 5 characters) is required to approve a reconciliation area as not applicable', 400);
    }

    await query(
      `INSERT INTO reconciliation_approvals (account_code, area_name, status, reason, approved_by, is_active, revoked_at)
       VALUES (?, ?, 'APPROVED_NOT_APPLICABLE', ?, ?, 1, NULL)
       ON DUPLICATE KEY UPDATE
         area_name = VALUES(area_name),
         status = 'APPROVED_NOT_APPLICABLE',
         reason = VALUES(reason),
         approved_by = VALUES(approved_by),
         approved_at = CURRENT_TIMESTAMP,
         revoked_at = NULL,
         is_active = 1`,
      [account_code, area_name || account_code, String(reason).trim(), user.id]
    );
    await logAudit({ userId: user.id, userName: user.username, action: 'RECONCILIATION_NA_APPROVED', module: 'finance', details: { account_code, reason } });
    return apiSuccess({ account_code, status: 'APPROVED_NOT_APPLICABLE' }, 'Reconciliation area approved as not applicable');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
