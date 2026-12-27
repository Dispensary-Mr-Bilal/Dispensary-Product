// Financial Periods & Opening Balances API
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
    const periods = await query(`SELECT * FROM financial_periods ORDER BY start_date DESC`);
    const openings = await query(`SELECT * FROM opening_balances ORDER BY id DESC LIMIT 100`);
    return apiSuccess({ periods, openings });
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('finance', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const body = await request.json();
    if (body.action === 'opening_balances') {
      const { entry_date, period_id, lines = [] } = body;
      if (!lines.length) return apiError('Opening balance lines are required', 400);
      const today = entry_date || new Date().toISOString().split('T')[0];

      const res = await withTransaction(async (conn) => {
        const batchNum = `OB-${Date.now()}`;
        const jRes = await postJournalEntry(conn, {
          entryDate: today,
          referenceType: 'opening_balance',
          sourceModule: 'finance',
          sourceEvent: 'OPENING_BALANCE',
          referenceId: batchNum,
          idempotencyKey: `ob_${batchNum}`,
          narration: `Opening balance initialization (${batchNum})`,
          createdBy: user.id,
          approvedBy: user.id,
          lines: lines.map((l) => ({ accountCode: l.accountCode, debit: round2(l.debit), credit: round2(l.credit), description: l.subledger_ref || 'Opening balance' })),
        });
        for (const l of lines) {
          await conn.query(
            `INSERT INTO opening_balances (batch_number, period_id, entry_date, account_code, debit, credit, subledger_type, subledger_ref, journal_entry_id, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [batchNum, period_id || null, today, l.accountCode, round2(l.debit), round2(l.credit), l.subledger_type || null, l.subledger_ref || null, jRes.journalEntryId, user.id]
          );
        }
        return { batchNumber: batchNum, journalEntry: jRes.entryNumber };
      });
      await logAudit({ userId: user.id, userName: user.username, action: 'OPENING_BALANCES_POSTED', module: 'finance', details: res });
      return apiSuccess(res, 'Opening balances posted', 201);
    }

    const { period_name, fiscal_year, start_date, end_date } = body;
    if (!period_name || !fiscal_year || !start_date || !end_date) {
      return apiError('period_name, fiscal_year, start_date, and end_date are required', 400);
    }
    const overlap = await query(
      `SELECT id FROM financial_periods WHERE NOT (end_date < ? OR start_date > ?) LIMIT 1`,
      [start_date, end_date]
    );
    if (overlap.length) return apiError('Financial period overlaps an existing period', 400);

    const ins = await query(
      `INSERT INTO financial_periods (period_name, fiscal_year, start_date, end_date, status) VALUES (?, ?, ?, ?, 'open')`,
      [period_name, fiscal_year, start_date, end_date]
    );
    return apiSuccess({ id: ins.insertId, period_name, status: 'open' }, 'Financial period created', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('finance', 'approve');
  if (!authorized) return apiError('Approval permission required to close/lock/reopen periods', 403);

  try {
    const { id, action } = await request.json();
    if (!id || !['close', 'lock', 'reopen'].includes(action)) {
      return apiError('Valid period id and action (close|lock|reopen) required', 400);
    }
    const newStatus = action === 'close' ? 'closed' : (action === 'lock' ? 'locked' : 'open');
    await query(
      `UPDATE financial_periods SET status = ?, closed_by = ?, closed_at = ? WHERE id = ?`,
      [newStatus, action === 'reopen' ? null : user.id, action === 'reopen' ? null : new Date(), id]
    );
    await logAudit({ userId: user.id, userName: user.username, action: `PERIOD_${action.toUpperCase()}`, module: 'finance', recordId: id });
    return apiSuccess({ id, status: newStatus }, `Financial period ${newStatus}`);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
