// Cash & Bank Internal Fund Transfers and Bank Reconciliation API
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { postJournalEntry, round2 } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const { authorized, user } = await authorize('finance', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);
  try {
    const transfers = await query(`SELECT * FROM fund_transfers ORDER BY id DESC LIMIT 100`);
    const reconciliations = await query(`SELECT * FROM bank_reconciliations ORDER BY id DESC LIMIT 50`);
    return apiSuccess({ transfers, reconciliations });
  } catch (err) {
    return apiError(err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('finance', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const body = await request.json();
    const today = new Date().toISOString().split('T')[0];

    if (body.action === 'reconcile') {
      const { account_code = '1020', statement_date, statement_balance } = body;
      const [accRows] = await query(`SELECT current_balance FROM chart_of_accounts WHERE account_code = ?`, [account_code]);
      if (!accRows) return apiError('Account not found', 404);
      const bookBal = round2(accRows.current_balance);
      const stmtBal = round2(statement_balance);
      const diff = round2(stmtBal - bookBal);
      const recNum = `REC-${Date.now()}`;
      const ins = await query(
        `INSERT INTO bank_reconciliations (reconciliation_number, account_code, statement_date, statement_balance, book_balance, difference, status, reconciled_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [recNum, account_code, statement_date || today, stmtBal, bookBal, diff, Math.abs(diff) < 0.01 ? 'reconciled' : 'draft', user.id]
      );
      return apiSuccess({ id: ins.insertId, reconciliationNumber: recNum, bookBalance: bookBal, statementBalance: stmtBal, difference: diff }, 'Bank reconciliation recorded', 201);
    }

    const { from_account_code, to_account_code, amount, transfer_date, reference_number, notes } = body;
    const amt = round2(amount);
    if (!from_account_code || !to_account_code || from_account_code === to_account_code || amt <= 0) {
      return apiError('Distinct from_account_code, to_account_code, and positive amount required', 400);
    }

    const res = await withTransaction(async (conn) => {
      const [cnt] = await conn.query(`SELECT COUNT(*) AS c FROM fund_transfers`);
      const trfNum = `TRF-${new Date().getFullYear()}${String((cnt[0]?.c || 0) + 1).padStart(4, '0')}`;
      const jRes = await postJournalEntry(conn, {
        entryDate: transfer_date || today,
        referenceType: 'fund_transfer',
        sourceModule: 'finance',
        sourceEvent: 'INTERNAL_TRANSFER',
        referenceId: trfNum,
        idempotencyKey: `trf_${trfNum}`,
        narration: `Internal transfer ${trfNum}: ${from_account_code} -> ${to_account_code}`,
        createdBy: user.id,
        lines: [
          { accountCode: to_account_code, debit: amt, credit: 0, description: `Transfer in (${trfNum})` },
          { accountCode: from_account_code, debit: 0, credit: amt, description: `Transfer out (${trfNum})` },
        ],
      });
      const [ins] = await conn.query(
        `INSERT INTO fund_transfers (transfer_number, transfer_date, from_account_code, to_account_code, amount, reference_number, journal_entry_id, created_by, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [trfNum, transfer_date || today, from_account_code, to_account_code, amt, reference_number || null, jRes.journalEntryId, user.id, notes || null]
      );
      return { id: ins.insertId, transferNumber: trfNum, journalEntry: jRes.entryNumber };
    });

    await logAudit({ userId: user.id, userName: user.username, action: 'FUND_TRANSFER', module: 'finance', recordId: res.id, details: res });
    return apiSuccess(res, 'Internal fund transfer posted', 201);
  } catch (err) {
    return apiError(err.message, 400);
  }
}
