// Module 08: Payments & Accounting Posting API Route Handler (Workflow E)
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { InvoicePaymentSchema } from '@/lib/validation';
import { generatePaymentNumber, postJournalEntry } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, assertRecordBranchAccess, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('billing', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    const { searchParams } = new URL(request.url);
    const invoiceId = searchParams.get('invoice_id');
    const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

    let whereClause = 'WHERE 1=1';
    const params = [];
    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ' AND (COALESCE(p.branch_id, i.branch_id) = ? OR COALESCE(p.branch_id, i.branch_id) IS NULL)';
      params.push(branchCtx.activeBranchId);
    }
    if (invoiceId) {
      whereClause += ' AND p.invoice_id = ?';
      params.push(invoiceId);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM payments p JOIN invoices i ON p.invoice_id = i.id JOIN patients pt ON i.patient_id = pt.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT p.*, i.invoice_number, CONCAT(pt.first_name, ' ', pt.last_name) as patient_name
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.id
      JOIN patients pt ON i.patient_id = pt.id
      ${whereClause}
      ORDER BY p.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ' LIMIT ? OFFSET ?';
      dataParams.push(limit, offset);
    } else {
      sql += ' LIMIT 50';
    }

    const rows = await query(sql, dataParams);
    return apiSuccess(rows, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError('Failed to fetch payments: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('billing', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = InvoicePaymentSchema.parse(body);
    const branchCtx = await resolveReadBranchContext(request, user);

    const today = new Date().toISOString().split('T')[0];

    const result = await withTransaction(async (conn) => {
      // 1. Fetch Invoice with Lock
      const [invRows] = await conn.query(
        `SELECT * FROM invoices WHERE id = ? FOR UPDATE`,
        [validated.invoice_id]
      );

      if (invRows.length === 0) {
        throw new Error('Invoice not found');
      }

      const invoice = invRows[0];
      assertRecordBranchAccess(branchCtx, invoice.branch_id);
      const paymentBranchId = invoice.branch_id || await resolveWriteBranchId(request, user, body.branch_id);

      if (invoice.benefit_type === 'employee_free_treatment') {
        throw new Error('Employee/Family free-treatment benefit invoices have Rs. 0.00 patient payable and require no cash payment.');
      }

      if (invoice.payment_status === 'paid') {
        throw new Error('This invoice is already fully paid');
      }

      const currentBalance = parseFloat(invoice.balance_amount);
      const payAmount = parseFloat(validated.amount);

      if (payAmount <= 0) {
        throw new Error('Payment amount must be greater than zero');
      }

      if (payAmount > currentBalance + 0.01) {
        throw new Error(`Payment amount (Rs. ${payAmount.toFixed(2)}) exceeds outstanding balance (Rs. ${currentBalance.toFixed(2)})`);
      }

      const newPaidAmount = parseFloat(invoice.paid_amount) + payAmount;
      const newBalance = Math.max(0, parseFloat(invoice.grand_total) - newPaidAmount);
      const newStatus = newBalance <= 0.01 ? 'paid' : 'partially_paid';

      // 2. Insert Payment Record
      const paymentNumber = await generatePaymentNumber();
      const [payRes] = await conn.query(
        `INSERT INTO payments (
          payment_number, invoice_id, branch_id, patient_id, amount, payment_method,
          reference_number, cashier_id, notes, payment_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          paymentNumber,
          validated.invoice_id,
          paymentBranchId,
          invoice.patient_id,
          payAmount,
          validated.payment_method,
          validated.reference_number || null,
          user.id,
          validated.notes || null,
          today,
        ]
      );
      const paymentId = payRes.insertId;

      // 3. Update Invoice Balance & Status
      await conn.query(
        `UPDATE invoices SET paid_amount = ?, balance_amount = ?, payment_status = ? WHERE id = ?`,
        [newPaidAmount, newBalance, newStatus, validated.invoice_id]
      );

      // 4. Double-Entry Accounting Posting
      // Accrual invoices (accrual_journal_id IS NOT NULL or matching invoice_accrual journal): Debit Cash/Bank, Credit 1030 Accounts Receivable (no double revenue).
      // Legacy unaccrued invoices: Debit Cash/Bank, Credit revenue account.
      let hasAccrual = Boolean(invoice.accrual_journal_id);
      if (!hasAccrual) {
        const [accrRows] = await conn.query(
          `SELECT id FROM journal_entries WHERE reference_type = 'invoice_accrual' AND reference_id = ? LIMIT 1`,
          [invoice.invoice_number]
        );
        hasAccrual = accrRows && accrRows.length > 0;
      }
      const debitAccount = validated.payment_method === 'cash' ? '1010' : '1020';
      let creditAccount = hasAccrual ? '1030' : '4010';
      if (!hasAccrual) {
        if (invoice.invoice_type === 'pharmacy') creditAccount = '4020';
        else if (invoice.invoice_type === 'laboratory') creditAccount = '4030';
        else if (invoice.invoice_type === 'procedure') creditAccount = '4040';
        else if (invoice.invoice_type === 'ipd') {
          const [ipdCoa] = await conn.query(`SELECT account_code FROM chart_of_accounts WHERE account_code = '4050' AND is_active = 1 LIMIT 1`);
          creditAccount = ipdCoa && ipdCoa.length > 0 ? '4050' : '4010';
        }
      }

      const journalResult = await postJournalEntry(conn, {
        entryDate: today,
        referenceType: 'payment',
        sourceModule: 'billing',
        sourceEvent: 'PAYMENT_COLLECTED',
        referenceId: paymentNumber,
        idempotencyKey: `pay_${paymentId}`,
        narration: `Payment received for ${invoice.invoice_number} via ${validated.payment_method}`,
        createdBy: user.id,
        lines: [
          {
            accountCode: debitAccount,
            debit: payAmount,
            credit: 0,
            description: `Payment received for Invoice ${invoice.invoice_number}`,
          },
          {
            accountCode: creditAccount,
            debit: 0,
            credit: payAmount,
            description: hasAccrual
              ? `AR settlement (1030) for Invoice ${invoice.invoice_number}`
              : `Revenue recognized for Invoice ${invoice.invoice_number}`,
          },
        ],
      });

      return {
        paymentId,
        paymentNumber,
        newPaidAmount,
        newBalance,
        newStatus,
        journalEntry: journalResult.entryNumber,
      };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PAYMENT_POSTED',
      module: 'billing',
      recordId: result.paymentId,
      details: result,
    });

    return apiSuccess(result, 'Payment recorded and ledger posted successfully', 201);
  } catch (err) {
    console.error('Payment processing error:', err);
    return apiError(err.message, err.status || 400);
  }
}
