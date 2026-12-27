// Supplier Payments & Accounts Payable Settlement API
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { postJournalEntry, reverseJournalEntry, mapPaymentMethodToAssetAccount, round2 } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, resolveWriteBranchId, getUserBranchScope, assertRecordBranchAccess } from '@/lib/branch';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('procurement', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    const { searchParams } = new URL(request.url);
    const supplierId = searchParams.get('supplier_id');
    const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

    let whereClause = 'WHERE 1=1';
    const params = [];
    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND sp.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }
    if (supplierId) {
      whereClause += ` AND sp.supplier_id = ?`;
      params.push(supplierId);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM supplier_payments sp JOIN suppliers s ON sp.supplier_id = s.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT sp.*, s.supplier_name, s.supplier_code, s.balance AS current_supplier_balance
      FROM supplier_payments sp
      JOIN suppliers s ON sp.supplier_id = s.id
      ${whereClause}
      ORDER BY sp.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    } else {
      sql += ` LIMIT 100`;
    }

    const rows = await query(sql, dataParams);
    return apiSuccess(rows, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError('Failed to fetch supplier payments: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('procurement', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const body = await request.json();
    const { supplier_id, amount, payment_method = 'bank_transfer', payment_date, reference_number, idempotency_key, grn_id, notes, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);
    const payAmt = round2(amount);
    if (!supplier_id || payAmt <= 0) {
      return apiError('Valid supplier_id and positive amount are required', 400);
    }
    const today = payment_date || new Date().toISOString().split('T')[0];

    const result = await withTransaction(async (conn) => {
      if (idempotency_key) {
        const [dup] = await conn.query(`SELECT id, payment_number FROM supplier_payments WHERE idempotency_key = ? LIMIT 1`, [idempotency_key]);
        if (dup.length) throw new Error(`Duplicate supplier payment rejected (${dup[0].payment_number})`);
      }

      const [supRows] = await conn.query(`SELECT * FROM suppliers WHERE id = ? FOR UPDATE`, [supplier_id]);
      if (!supRows.length) throw new Error('Supplier not found');
      const sup = supRows[0];
      const curBal = round2(sup.balance);
      if (payAmt > curBal + 0.01) {
        throw new Error(`Payment Rs. ${payAmt.toFixed(2)} exceeds supplier payable balance Rs. ${curBal.toFixed(2)}`);
      }

      const [cntRows] = await conn.query(`SELECT COUNT(*) AS cnt FROM supplier_payments`);
      const paymentNumber = `SP-${new Date().getFullYear()}${String((cntRows[0]?.cnt || 0) + 1).padStart(4, '0')}`;
      const creditAcc = mapPaymentMethodToAssetAccount(payment_method);

      const jRes = await postJournalEntry(conn, {
        entryDate: today,
        referenceType: 'supplier_payment',
        sourceModule: 'procurement',
        sourceEvent: 'SUPPLIER_PAID',
        referenceId: paymentNumber,
        idempotencyKey: idempotency_key || `sup_pay_${paymentNumber}`,
        narration: `Supplier payment ${paymentNumber} to ${sup.supplier_name} via ${payment_method}`,
        createdBy: user.id,
        lines: [
          { accountCode: '2010', debit: payAmt, credit: 0, description: `Settle AP for ${sup.supplier_name}` },
          { accountCode: creditAcc, debit: 0, credit: payAmt, description: `${payment_method} outflow ${paymentNumber}` },
        ],
      });

      const [ins] = await conn.query(
        `INSERT INTO supplier_payments (payment_number, supplier_id, branch_id, payment_date, amount, payment_method, reference_number, idempotency_key, journal_entry_id, created_by, approved_by, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [paymentNumber, supplier_id, targetBranchId, today, payAmt, payment_method, reference_number || null, idempotency_key || null, jRes.journalEntryId, user.id, user.id, notes || null]
      );

      if (grn_id) {
        await conn.query(
          `INSERT INTO supplier_payment_allocations (supplier_payment_id, grn_id, allocated_amount) VALUES (?, ?, ?)`,
          [ins.insertId, grn_id, payAmt]
        );
      }

      const newBal = round2(Math.max(0, curBal - payAmt));
      await conn.query(`UPDATE suppliers SET balance = ? WHERE id = ?`, [newBal, supplier_id]);

      return { id: ins.insertId, paymentNumber, newSupplierBalance: newBal, journalEntry: jRes.entryNumber };
    });

    await logAudit({ userId: user.id, userName: user.username, action: 'SUPPLIER_PAYMENT_POSTED', module: 'procurement', recordId: result.id, details: result });
    return apiSuccess(result, 'Supplier payment recorded and reconciled', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('finance', 'approve');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const { id, action, reason } = await request.json();
    if (action !== 'reverse' || !id) return apiError('Valid id and action=reverse required', 400);

    const res = await withTransaction(async (conn) => {
      const [rows] = await conn.query(`SELECT * FROM supplier_payments WHERE id = ? FOR UPDATE`, [id]);
      if (!rows.length) throw new Error('Supplier payment not found');
      const sp = rows[0];
      assertRecordBranchAccess(await getUserBranchScope(user), sp.branch_id);
      if (sp.status === 'reversed') throw new Error('Supplier payment is already reversed');
      if (sp.created_by && sp.created_by === user.id) {
        throw new Error('Separation of duties violation: creator cannot reverse their own supplier payment');
      }

      const revJrn = await reverseJournalEntry(conn, {
        journalEntryId: sp.journal_entry_id,
        reason: reason || `Reversed ${sp.payment_number}`,
        reversedBy: user.id,
      });

      await conn.query(`UPDATE supplier_payments SET status = 'reversed' WHERE id = ?`, [id]);
      await conn.query(`UPDATE suppliers SET balance = balance + ? WHERE id = ?`, [sp.amount, sp.supplier_id]);
      return { id, paymentNumber: sp.payment_number, reversalJournal: revJrn.entryNumber };
    });

    await logAudit({ userId: user.id, userName: user.username, action: 'SUPPLIER_PAYMENT_REVERSED', module: 'procurement', recordId: id, details: res });
    return apiSuccess(res, 'Supplier payment reversed');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
