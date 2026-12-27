// Patient Advances & Deposits API (Liability 2040)
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { postJournalEntry, mapPaymentMethodToAssetAccount, round2 } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('billing', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get('patient_id');
    const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

    let whereClause = 'WHERE 1=1';
    const params = [];
    if (patientId) {
      whereClause += ` AND pa.patient_id = ?`;
      params.push(patientId);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM patient_advances pa ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT pa.*, CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.mrn
      FROM patient_advances pa
      JOIN patients p ON pa.patient_id = p.id
      ${whereClause}
      ORDER BY pa.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    } else {
      sql += ` LIMIT 100`;
    }

    const advances = await query(sql, dataParams);
    const ids = advances.map((a) => a.id);
    let refundsByAdv = new Map();
    if (ids.length > 0) {
      const refunds = await query(
        `SELECT r.*, u.full_name AS refunded_by_name
         FROM patient_advance_refunds r
         LEFT JOIN users u ON r.refunded_by = u.id
         WHERE r.advance_id IN (${ids.map(() => '?').join(',')})
         ORDER BY r.id DESC`,
        ids
      );
      for (const rf of refunds) {
        if (!refundsByAdv.has(rf.advance_id)) refundsByAdv.set(rf.advance_id, []);
        refundsByAdv.get(rf.advance_id).push(rf);
      }
    }
    const result = advances.map((a) => ({ ...a, refunds: refundsByAdv.get(a.id) || [] }));
    return apiSuccess(result, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError('Failed to fetch patient advances: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { action = 'collect' } = body;
    const today = new Date().toISOString().split('T')[0];

    if (action === 'collect') {
      const { authorized, user } = await authorize('billing', 'create');
      if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);
      const amt = round2(body.amount);
      if (!body.patient_id || amt <= 0) return apiError('Valid patient_id and positive amount required', 400);

      const res = await withTransaction(async (conn) => {
        const [cnt] = await conn.query(`SELECT COUNT(*) AS c FROM patient_advances`);
        const advNum = `ADV-${new Date().getFullYear()}${String((cnt[0]?.c || 0) + 1).padStart(4, '0')}`;
        const method = body.payment_method || 'cash';
        const debitAcc = mapPaymentMethodToAssetAccount(method);

        const jRes = await postJournalEntry(conn, {
          entryDate: today,
          referenceType: 'patient_advance',
          sourceModule: 'billing',
          sourceEvent: 'ADVANCE_COLLECTED',
          referenceId: advNum,
          idempotencyKey: `adv_col_${advNum}`,
          narration: `Patient advance deposit ${advNum} via ${method}`,
          createdBy: user.id,
          lines: [
            { accountCode: debitAcc, debit: amt, credit: 0, description: `Advance deposit ${advNum}` },
            { accountCode: '2040', debit: 0, credit: amt, description: `Patient advance liability ${advNum}` },
          ],
        });

        const [ins] = await conn.query(
          `INSERT INTO patient_advances (advance_number, patient_id, collection_date, original_amount, remaining_amount, payment_method, reference_number, journal_entry_id, created_by, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [advNum, body.patient_id, today, amt, amt, method, body.reference_number || null, jRes.journalEntryId, user.id, body.notes || null]
        );
        return { id: ins.insertId, advanceNumber: advNum, amount: amt, journalEntry: jRes.entryNumber };
      });
      await logAudit({ userId: user.id, userName: user.username, action: 'PATIENT_ADVANCE_COLLECTED', module: 'billing', recordId: res.id, details: res });
      return apiSuccess(res, 'Patient advance collected', 201);
    }

    if (action === 'apply') {
      const { authorized, user } = await authorize('billing', 'create');
      if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);
      const amt = round2(body.amount);
      if (!body.advance_id || !body.invoice_id || amt <= 0) return apiError('advance_id, invoice_id and positive amount required', 400);

      const res = await withTransaction(async (conn) => {
        const [advRows] = await conn.query(`SELECT * FROM patient_advances WHERE id = ? FOR UPDATE`, [body.advance_id]);
        if (!advRows.length) throw new Error('Advance record not found');
        const adv = advRows[0];

        const [invRows] = await conn.query(`SELECT * FROM invoices WHERE id = ? FOR UPDATE`, [body.invoice_id]);
        if (!invRows.length) throw new Error('Invoice not found');
        const inv = invRows[0];

        if (adv.patient_id !== inv.patient_id) throw new Error('Cross-patient advance application is prohibited');
        if (amt > round2(adv.remaining_amount) + 0.01) throw new Error(`Amount exceeds remaining advance Rs. ${adv.remaining_amount}`);
        if (amt > round2(inv.balance_amount) + 0.01) throw new Error(`Amount exceeds invoice balance Rs. ${inv.balance_amount}`);

        const newAdvRem = round2(Math.max(0, round2(adv.remaining_amount) - amt));
        const newAdvStatus = newAdvRem <= 0.01 ? 'exhausted' : 'active';
        const newPaid = round2(round2(inv.paid_amount) + amt);
        const newBal = round2(Math.max(0, round2(inv.grand_total) - newPaid));
        const newInvStatus = newBal <= 0.01 ? 'paid' : 'partially_paid';

        const jRes = await postJournalEntry(conn, {
          entryDate: today,
          referenceType: 'advance_application',
          sourceModule: 'billing',
          sourceEvent: 'ADVANCE_APPLIED',
          referenceId: `${adv.advance_number}->${inv.invoice_number}`,
          narration: `Apply patient advance ${adv.advance_number} to ${inv.invoice_number}`,
          createdBy: user.id,
          lines: [
            { accountCode: '2040', debit: amt, credit: 0, description: `Advance applied from ${adv.advance_number}` },
            { accountCode: inv.accrual_journal_id ? '1030' : '4010', debit: 0, credit: amt, description: `Settle ${inv.invoice_number}` },
          ],
        });

        await conn.query(`UPDATE patient_advances SET remaining_amount = ?, status = ? WHERE id = ?`, [newAdvRem, newAdvStatus, adv.id]);
        await conn.query(`UPDATE invoices SET paid_amount = ?, balance_amount = ?, payment_status = ? WHERE id = ?`, [newPaid, newBal, newInvStatus, inv.id]);
        await conn.query(
          `INSERT INTO patient_advance_applications (advance_id, invoice_id, applied_amount, journal_entry_id, created_by) VALUES (?, ?, ?, ?, ?)`,
          [adv.id, inv.id, amt, jRes.journalEntryId, user.id]
        );
        return { advanceRemaining: newAdvRem, invoiceBalance: newBal, invoiceStatus: newInvStatus, journalEntry: jRes.entryNumber };
      });
      await logAudit({ userId: user.id, userName: user.username, action: 'PATIENT_ADVANCE_APPLIED', module: 'billing', recordId: body.advance_id, details: res });
      return apiSuccess(res, 'Patient advance applied to invoice');
    }

    if (action === 'refund') {
      const { authorized, user } = await authorize('billing', 'approve');
      if (!authorized) return apiError('Approval permission required to refund patient advances', 403);
      const amt = round2(body.amount);
      if (!body.advance_id || !Number.isFinite(amt) || amt <= 0) {
        return apiError('advance_id and positive amount required', 400);
      }
      const method = body.payment_method || 'cash';
      if (!['cash', 'bank_transfer', 'card', 'cheque'].includes(method)) {
        return apiError('Invalid payment_method for advance refund', 400);
      }
      const refundDate = body.refund_date || today;

      const res = await withTransaction(async (conn) => {
        if (body.idempotency_key) {
          const [existing] = await conn.query(
            `SELECT r.id, r.refund_number, r.journal_entry_id, a.remaining_amount, a.refunded_amount, j.entry_number
             FROM patient_advance_refunds r
             JOIN patient_advances a ON r.advance_id = a.id
             LEFT JOIN journal_entries j ON r.journal_entry_id = j.id
             WHERE r.idempotency_key = ? LIMIT 1`,
            [body.idempotency_key]
          );
          if (existing.length > 0) {
            return {
              id: existing[0].id,
              refundNumber: existing[0].refund_number,
              remainingAmount: round2(existing[0].remaining_amount),
              refundedAmount: round2(existing[0].refunded_amount),
              journalEntry: existing[0].entry_number,
              idempotent: true,
            };
          }
        }

        const [advRows] = await conn.query(`SELECT * FROM patient_advances WHERE id = ? FOR UPDATE`, [body.advance_id]);
        if (!advRows.length) throw new Error('Advance record not found');
        const adv = advRows[0];
        if (amt > round2(adv.remaining_amount) + 0.001) {
          throw new Error('Refund exceeds remaining advance balance');
        }
        const creditAcc = mapPaymentMethodToAssetAccount(method);
        const refundNum = `AREF-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

        const jRes = await postJournalEntry(conn, {
          entryDate: refundDate,
          referenceType: 'advance_refund',
          sourceModule: 'billing',
          sourceEvent: 'ADVANCE_REFUNDED',
          referenceId: refundNum,
          idempotencyKey: body.idempotency_key || `aref_${refundNum}`,
          narration: `Refund unused patient advance ${adv.advance_number} (${refundNum}, ${method})`,
          createdBy: user.id,
          approvedBy: user.id,
          lines: [
            { accountCode: '2040', debit: amt, credit: 0, description: `Refund advance ${adv.advance_number}` },
            { accountCode: creditAcc, debit: 0, credit: amt, description: `${method} refund for ${adv.advance_number}` },
          ],
        });

        const [refIns] = await conn.query(
          `INSERT INTO patient_advance_refunds
             (refund_number, advance_id, refund_amount, payment_method, refund_date, reference_number, idempotency_key, journal_entry_id, refunded_by, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            refundNum,
            adv.id,
            amt,
            method,
            refundDate,
            body.reference_number || null,
            body.idempotency_key || null,
            jRes.journalEntryId,
            user.id,
            body.notes || null,
          ]
        );

        const newRem = round2(Math.max(0, round2(adv.remaining_amount) - amt));
        const newRef = round2(round2(adv.refunded_amount) + amt);
        await conn.query(
          `UPDATE patient_advances SET remaining_amount = ?, refunded_amount = ?, status = ? WHERE id = ?`,
          [newRem, newRef, newRem <= 0.01 ? 'refunded' : 'active', adv.id]
        );
        return {
          id: refIns.insertId,
          refundNumber: refundNum,
          paymentMethod: method,
          remainingAmount: newRem,
          refundedAmount: newRef,
          journalEntry: jRes.entryNumber,
        };
      });
      await logAudit({ userId: user.id, userName: user.username, action: 'PATIENT_ADVANCE_REFUNDED', module: 'billing', recordId: body.advance_id, details: res });
      return apiSuccess(res, 'Patient advance refunded');
    }

    return apiError('Invalid action', 400);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
