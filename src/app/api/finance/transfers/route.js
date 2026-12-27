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
    return apiError(err.message, err.status || 500);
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

    const { from_account_code, to_account_code, amount, transfer_date, reference_number, notes, idempotency_key } = body;
    const amt = round2(amount);
    if (!from_account_code || !to_account_code || from_account_code === to_account_code || !Number.isFinite(amt) || amt <= 0) {
      return apiError('Distinct from_account_code, to_account_code, and positive amount required', 400);
    }

    const res = await withTransaction(async (conn) => {
      if (idempotency_key) {
        const [existingJe] = await conn.query(
          `SELECT je.id AS journal_entry_id, je.entry_number, ft.id AS transfer_id, ft.transfer_number
           FROM journal_entries je
           LEFT JOIN fund_transfers ft ON ft.journal_entry_id = je.id
           WHERE je.idempotency_key = ? LIMIT 1`,
          [idempotency_key]
        );
        if (existingJe.length > 0 && existingJe[0].transfer_id) {
          return {
            id: existingJe[0].transfer_id,
            transferNumber: existingJe[0].transfer_number,
            journalEntry: existingJe[0].entry_number,
            idempotent: true,
          };
        }
      }

      // Deterministic lock ordering by account_code ASC prevents deadlocks on concurrent opposing transfers
      const [lockedAccounts] = await conn.query(
        `SELECT id, account_code, account_name, account_type, current_balance, is_active
         FROM chart_of_accounts
         WHERE account_code IN (?, ?)
         ORDER BY account_code ASC FOR UPDATE`,
        [from_account_code, to_account_code]
      );
      const srcAcc = lockedAccounts.find((a) => a.account_code === from_account_code);
      const dstAcc = lockedAccounts.find((a) => a.account_code === to_account_code);
      if (!srcAcc || !srcAcc.is_active) {
        throw new Error(`Source account ${from_account_code} is invalid or inactive`);
      }
      if (!dstAcc || !dstAcc.is_active) {
        throw new Error(`Destination account ${to_account_code} is invalid or inactive`);
      }

      const sourceAvailable = round2(srcAcc.current_balance);
      if (sourceAvailable < amt) {
        throw new Error(`Insufficient funds in ${srcAcc.account_code} (${srcAcc.account_name}): available Rs. ${sourceAvailable.toFixed(2)}, requested Rs. ${amt.toFixed(2)}`);
      }

      const trfNum = `TRF-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
      const jRes = await postJournalEntry(conn, {
        entryDate: transfer_date || today,
        referenceType: 'fund_transfer',
        sourceModule: 'finance',
        sourceEvent: 'INTERNAL_TRANSFER',
        referenceId: trfNum,
        idempotencyKey: idempotency_key || `trf_${trfNum}`,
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
    return apiError(err.message, err.status || 400);
  }
}
