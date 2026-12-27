// Module 06: Pharmacy Dispensing API Route Handler (Workflow B)
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { DispenseSchema } from '@/lib/validation';
import { generateInvoiceNumber } from '@/lib/utilities';
import { postJournalEntry, postInvoiceAccrualJournal, round2 } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';
import { calculateBenefitInvoiceTotals } from '@/lib/benefits';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('pharmacy', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    let where = "WHERE sl.transaction_type = 'sale_dispense'";
    const params = [];
    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      where += ' AND sl.branch_id = ?';
      params.push(branchCtx.activeBranchId);
    }

    const dispenses = await query(
      `SELECT sl.id, sl.created_at, sl.medicine_id, sl.branch_id, br.name AS branch_name,
              m.brand_name, m.generic_name, b.batch_number, sl.quantity_change, sl.unit_rate, sl.total_amount, sl.remarks,
              u.username as dispensed_by
       FROM stock_ledger sl
       JOIN medicines m ON sl.medicine_id = m.id
       LEFT JOIN medicine_batches b ON sl.batch_id = b.id
       LEFT JOIN branches br ON sl.branch_id = br.id
       LEFT JOIN users u ON sl.created_by = u.id
       ${where}
       ORDER BY sl.id DESC
       LIMIT ?`,
      [...params, limit]
    );

    return apiSuccess(dispenses);
  } catch (err) {
    console.error('Fetch dispense history error:', err);
    return apiError('Failed to fetch dispense history: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('pharmacy', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = DispenseSchema.parse(body);
    const branchId = await resolveWriteBranchId(request, user, body.branch_id);

    const today = new Date().toISOString().split('T')[0];

    const result = await withTransaction(async (conn) => {
      let grandTotal = 0;
      let totalCogs = 0;
      const invoiceItemsToInsert = [];

      // 1. Verify batches and deduct stock safely
      for (const item of validated.items) {
        const [batchRows] = await conn.query(
          `SELECT b.*, m.brand_name, m.generic_name 
           FROM medicine_batches b
           JOIN medicines m ON b.medicine_id = m.id
           WHERE b.id = ? AND b.medicine_id = ? FOR UPDATE`,
          [item.batch_id, item.medicine_id]
        );

        if (batchRows.length === 0) {
          throw new Error(`Batch ID ${item.batch_id} not found for medicine`);
        }

        const batch = batchRows[0];

        // Prevent dispensing stock belonging to another branch without an authorized transfer
        if (batch.branch_id && Number(batch.branch_id) !== Number(branchId)) {
          throw new Error(
            `Cross-branch dispensing blocked: ${batch.brand_name} (Batch ${batch.batch_number}) belongs to Branch #${batch.branch_id}, not active Branch #${branchId}. Transfer stock first.`
          );
        }

        // Check if expired
        if (new Date(batch.expiry_date) < new Date(today)) {
          throw new Error(`Cannot dispense expired medicine: ${batch.brand_name} (Batch ${batch.batch_number} expired on ${batch.expiry_date})`);
        }

        // Check stock availability
        if (batch.current_qty < item.quantity) {
          throw new Error(
            `Insufficient stock for ${batch.brand_name} (Batch ${batch.batch_number}). Available: ${batch.current_qty}, Requested: ${item.quantity}`
          );
        }

        const prevBalance = batch.current_qty;
        const newBalance = prevBalance - item.quantity;
        const newStatus = newBalance === 0 ? 'depleted' : 'available';

        // Update batch quantity
        await conn.query(
          `UPDATE medicine_batches SET current_qty = ?, status = ? WHERE id = ?`,
          [newBalance, newStatus, batch.id]
        );

        // Record stock ledger entry & accumulate actual batch acquisition cost for COGS
        const itemTotal = round2(item.quantity * item.unit_price);
        const batchCost = round2(item.quantity * Number(batch.purchase_rate || 0));
        grandTotal = round2(grandTotal + itemTotal);
        totalCogs = round2(totalCogs + batchCost);

        await conn.query(
          `INSERT INTO stock_ledger (
            medicine_id, batch_id, branch_id, transaction_type, reference_type, reference_id,
            quantity_change, previous_balance, new_balance, unit_rate, total_amount, remarks, created_by
          ) VALUES (?, ?, ?, 'sale_dispense', 'pharmacy_dispense', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.medicine_id,
            item.batch_id,
            branchId,
            validated.prescription_id ? `RX-${validated.prescription_id}` : 'Counter Sale',
            -item.quantity,
            prevBalance,
            newBalance,
            item.unit_price,
            itemTotal,
            `Dispensed to Patient #${validated.patient_id}`,
            user.id,
          ]
        );

        invoiceItemsToInsert.push({
          itemId: item.medicine_id,
          itemName: `${batch.brand_name} (Batch ${batch.batch_number})`,
          quantity: item.quantity,
          unitPrice: item.unit_price,
          totalPrice: itemTotal,
        });

        // Update prescription item dispensed_qty if prescription_id provided
        if (validated.prescription_id) {
          await conn.query(
            `UPDATE prescription_items 
             SET dispensed_qty = dispensed_qty + ? 
             WHERE prescription_id = ? AND (medicine_id = ? OR medicine_name LIKE ?)`,
            [item.quantity, validated.prescription_id, item.medicine_id, `%${batch.brand_name}%`]
          );
        }
      }

      // 2. Generate Pharmacy Invoice (with server-verified Employee/Family Benefit check)
      const invoiceNumber = await generateInvoiceNumber();
      const benefitPlan = await calculateBenefitInvoiceTotals(conn, {
        patientId: validated.patient_id,
        subtotal: grandTotal,
        baseNote: 'Pharmacy dispensed medicines',
      });

      const [invResult] = await conn.query(
        `INSERT INTO invoices (
          invoice_number, patient_id, branch_id, invoice_type, reference_id,
          subtotal, discount_amount, benefit_type, benefit_employee_id, benefit_relationship, benefit_amount,
          tax_amount, grand_total, paid_amount, balance_amount,
          payment_status, notes
        ) VALUES (?, ?, ?, 'pharmacy', ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 0.00, ?, ?, ?)`,
        [
          invoiceNumber,
          validated.patient_id,
          branchId,
          validated.prescription_id ? `RX-${validated.prescription_id}` : 'Counter Sale',
          benefitPlan.subtotal,
          benefitPlan.discountAmount,
          benefitPlan.benefitType,
          benefitPlan.benefitEmployeeId,
          benefitPlan.benefitRelationship,
          benefitPlan.benefitAmount,
          benefitPlan.grandTotal,
          benefitPlan.balanceAmount,
          benefitPlan.paymentStatus,
          benefitPlan.notes,
        ]
      );
      const invoiceId = invResult.insertId;

      for (const invItem of invoiceItemsToInsert) {
        await conn.query(
          `INSERT INTO invoice_items (invoice_id, item_type, item_id, item_name, quantity, unit_price, total_price)
           VALUES (?, 'medicine', ?, ?, ?, ?, ?)`,
          [invoiceId, invItem.itemId, invItem.itemName, invItem.quantity, invItem.unitPrice, invItem.totalPrice]
        );
      }

      // 2b. Accrual Invoice Journal (Dr 1030 / Cr 4020) when patient payable > 0 + Perpetual COGS Journal (Dr 5010 / Cr 1040)
      if (benefitPlan.grandTotal > 0) {
        await postInvoiceAccrualJournal(conn, {
          invoiceId,
          invoiceNumber,
          invoiceType: 'pharmacy',
          items: invoiceItemsToInsert.map((x) => ({
            item_type: 'medicine',
            unit_price: x.unitPrice,
            quantity: x.quantity,
          })),
          grandTotal: benefitPlan.grandTotal,
          createdBy: user.id,
          entryDate: today,
        });
      }
      if (totalCogs > 0) {
        await postJournalEntry(conn, {
          entryDate: today,
          referenceType: 'pharmacy_cogs',
          sourceModule: 'pharmacy',
          sourceEvent: 'MEDICINE_DISPENSED',
          referenceId: invoiceNumber,
          idempotencyKey: `cogs_inv_${invoiceId}`,
          narration: `Perpetual COGS for Pharmacy Dispense ${invoiceNumber}`,
          createdBy: user.id,
          lines: [
            { accountCode: '5010', debit: totalCogs, credit: 0, description: `COGS (batch cost) for ${invoiceNumber}` },
            { accountCode: '1040', debit: 0, credit: totalCogs, description: `Inventory asset reduction for ${invoiceNumber}` },
          ],
        });
      }

      // 3. Update prescription status
      if (validated.prescription_id) {
        const [pendingItems] = await conn.query(
          `SELECT COUNT(*) as pending FROM prescription_items WHERE prescription_id = ? AND dispensed_qty < quantity`,
          [validated.prescription_id]
        );
        const finalStatus = (pendingItems[0]?.pending || 0) === 0 ? 'dispensed' : 'partially_dispensed';
        await conn.query(`UPDATE prescriptions SET status = ? WHERE id = ?`, [finalStatus, validated.prescription_id]);
      }

      return {
        invoiceId,
        invoiceNumber,
        subtotal: benefitPlan.subtotal,
        grandTotal: benefitPlan.grandTotal,
        benefitAmount: benefitPlan.benefitAmount,
        isFreeTreatment: benefitPlan.isFreeTreatment,
        itemsDispensed: validated.items.length,
      };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PHARMACY_DISPENSE',
      module: 'pharmacy',
      recordId: result.invoiceId,
      details: result,
    });

    return apiSuccess(result, 'Medicines dispensed and invoice generated successfully', 201);
  } catch (err) {
    console.error('Dispensing error:', err);
    return apiError(err.message, err.status || 400);
  }
}
