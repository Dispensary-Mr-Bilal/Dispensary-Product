// Module 08: Billing Refund API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { postJournalEntry } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { resolveReadBranchContext, getUserBranchScope, assertRecordBranchAccess } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('billing', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    const params = [];
    let branchFilter = '';
    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      branchFilter = ' AND COALESCE(p.branch_id, i.branch_id) = ?';
      params.push(branchCtx.activeBranchId);
    }
    const refunds = await query(`
      SELECT p.*, i.invoice_number, CONCAT(pt.first_name, ' ', pt.last_name) as patient_name, pt.mrn as patient_mrn,
             u.username as cashier_name
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.id
      JOIN patients pt ON p.patient_id = pt.id
      LEFT JOIN users u ON p.cashier_id = u.id
      WHERE (p.amount < 0 OR p.payment_number LIKE 'REF-%') ${branchFilter}
      ORDER BY p.id DESC
    `, params);
    return apiSuccess(refunds);
  } catch (err) {
    console.error('Fetch refunds error:', err);
    return apiError('Failed to fetch refunds: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { action = 'approve', invoice_id, refund_amount, reason, payment_method = 'cash' } = body;

    const amount = parseFloat(refund_amount);
    if (!invoice_id || isNaN(amount) || amount <= 0) {
      return apiError('Valid invoice_id and positive refund_amount are required', 400);
    }
    if (!reason || reason.trim().length < 5) {
      return apiError('A valid refund reason of at least 5 characters is required', 400);
    }

    // 1. Refund Request Workflow (Cashier can request)
    if (action === 'request') {
      const { authorized, user } = await authorize('billing', 'create');
      if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

      const invRows = await query(`SELECT * FROM invoices WHERE id = ?`, [invoice_id]);
      if (!invRows || invRows.length === 0) return apiError('Invoice not found', 404);

      const inv = invRows[0];
      assertRecordBranchAccess(await getUserBranchScope(user), inv.branch_id);
      const currentPaid = parseFloat(inv.paid_amount);
      if (amount > currentPaid) {
        return apiError(`Requested refund amount (${amount}) exceeds total paid amount (${currentPaid})`, 400);
      }

      const requestTag = `[REFUND_REQUESTED: amount=${amount}, by=${user.id}:${user.username}, reason=${reason.trim()}]`;
      await query(
        `UPDATE invoices SET notes = CONCAT(COALESCE(notes, ''), ' ', ?) WHERE id = ?`,
        [requestTag, invoice_id]
      );

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'BILLING_REFUND_REQUESTED',
        module: 'billing',
        recordId: invoice_id,
        details: { invoiceId: invoice_id, refundAmount: amount, reason }
      });

      return apiSuccess({ status: 'requested', invoice_id, refund_amount: amount }, 'Refund request submitted for supervisor/accountant approval', 201);
    }

    // 2. Refund Approval & Execution Workflow (Requires dedicated approval permission)
    const { authorized, user } = await authorize('billing', 'approve');
    if (!authorized) {
      return apiError('Approval permission required to approve and execute refunds. Cashiers can only request refunds.', 403);
    }

    const result = await withTransaction(async (conn) => {
      // Fetch and lock invoice
      const [invRows] = await conn.query(
        `SELECT * FROM invoices WHERE id = ? FOR UPDATE`,
        [invoice_id]
      );
      if (invRows.length === 0) throw new Error('Invoice not found');

      const inv = invRows[0];
      assertRecordBranchAccess(await getUserBranchScope(user), inv.branch_id);

      // Enforce Separation of Duties: user cannot approve their own refund if they collected or requested it (applies to ALL roles including SuperAdmin)
      if (inv.cashier_id && inv.cashier_id === user.id) {
        throw new Error('Separation of duties violation: A staff member cannot approve a refund for an invoice they originally collected as cashier.');
      }
      // Exact structured tag matching prevents partial ID collisions or ambiguous note substring matches
      const isRequester = inv.notes && (
        new RegExp(`\\[REFUND_REQUESTED:[^\\]]*\\bby=${user.id}:`, 'i').test(inv.notes) ||
        inv.notes.includes(`by=${user.id}:`)
      );
      if (isRequester) {
        throw new Error('Separation of duties violation: You cannot approve a refund that you requested.');
      }

      const currentPaid = parseFloat(inv.paid_amount);
      if (amount > currentPaid) {
        throw new Error(`Refund amount (${amount}) exceeds total paid amount (${currentPaid})`);
      }

      const newPaid = currentPaid - amount;
      const newBalance = parseFloat(inv.grand_total) - newPaid;
      const newStatus = newPaid <= 0 ? 'refunded' : (newBalance > 0 ? 'partially_paid' : 'paid');

      // Generate refund payment number
      const [countRows] = await conn.query(
        `SELECT COUNT(*) as count FROM payments WHERE payment_number LIKE 'REF-%'`
      );
      const refCount = (countRows[0]?.count || 0) + 1;
      const paymentNumber = `REF-${new Date().getFullYear()}${String(refCount).padStart(4, '0')}`;
      const today = new Date().toISOString().split('T')[0];

      // Insert negative payment entry
      const [payResult] = await conn.query(
        `INSERT INTO payments (
          payment_number, invoice_id, patient_id, branch_id, amount, payment_method,
          reference_number, cashier_id, notes, payment_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          paymentNumber,
          invoice_id,
          inv.patient_id,
          inv.branch_id || null,
          -amount,
          payment_method,
          `REFUND-${inv.invoice_number}`,
          user.id,
          `Refund Approved by ${user.username}: ${reason.trim()}`,
          today,
        ]
      );

      // Clean request note tag if present and record refund approval
      const cleanNotes = (inv.notes || '').replace(/\[REFUND_REQUESTED:[^\]]+\]/g, '').trim();
      await conn.query(
        `UPDATE invoices 
         SET paid_amount = ?, balance_amount = ?, payment_status = ?, notes = CONCAT(?, ' [Refunded: ', ?, ' by ', ?, ']')
         WHERE id = ?`,
        [newPaid, newBalance, newStatus, cleanNotes, amount, user.username, invoice_id]
      );

      // Post reversing journal entry using standard double-entry engine
      const creditAccount = (payment_method === 'bank' || payment_method === 'online' || payment_method === 'card' || payment_method === 'bank_transfer') ? '1020' : '1010';
      let debitAccount = '4010';
      if (inv.invoice_type === 'pharmacy') debitAccount = '4020';
      else if (inv.invoice_type === 'laboratory') debitAccount = '4030';
      else if (inv.invoice_type === 'procedure') debitAccount = '4040';
      else if (inv.invoice_type === 'ipd') debitAccount = '4050';

      const journalRes = await postJournalEntry(conn, {
        entryDate: today,
        referenceType: 'refund',
        referenceId: paymentNumber,
        narration: `Refund for Invoice ${inv.invoice_number}: ${reason.trim()} via ${payment_method} (Approved by ${user.username})`,
        createdBy: user.id,
        lines: [
          {
            accountCode: debitAccount,
            debit: amount,
            credit: 0,
            description: `Refund debit reversal on ${inv.invoice_number}`,
          },
          {
            accountCode: creditAccount,
            debit: 0,
            credit: amount,
            description: `Refund ${payment_method} outflow on ${inv.invoice_number}`,
          },
        ],
      });

      return {
        paymentId: payResult.insertId,
        paymentNumber,
        refundAmount: amount,
        newPaidAmount: newPaid,
        newBalanceAmount: newBalance,
        paymentStatus: newStatus,
        journalEntryId: journalRes.journalEntryId,
        journalEntryNumber: journalRes.entryNumber,
      };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'BILLING_REFUND_APPROVED',
      module: 'billing',
      recordId: invoice_id,
      details: { invoiceId: invoice_id, refundAmount: amount, reason, approvedBy: user.username }
    });

    return apiSuccess(result, 'Refund approved and processed successfully; financial reversal journal posted', 201);
  } catch (err) {
    console.error('Refund processing error:', err);
    return apiError(err.message, err.status || 400);
  }
}
