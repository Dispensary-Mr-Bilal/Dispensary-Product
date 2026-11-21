// Module 06: Pharmacy Batch Stock Receipts API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { BatchReceiptSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('pharmacy', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const medicineId = searchParams.get('medicine_id');
    let sql = `
      SELECT b.*, m.brand_name, m.generic_name, m.unit
      FROM medicine_batches b
      JOIN medicines m ON b.medicine_id = m.id
    `;
    const params = [];
    if (medicineId) {
      sql += ' WHERE b.medicine_id = ?';
      params.push(medicineId);
    }
    sql += ' ORDER BY b.expiry_date ASC';
    const rows = await query(sql, params);
    return apiSuccess(rows);
  } catch (err) {
    return apiError('Failed to fetch batches: ' + err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('pharmacy', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = BatchReceiptSchema.parse(body);

    const result = await withTransaction(async (conn) => {
      // Check if medicine exists
      const [medRows] = await conn.query(`SELECT id, brand_name FROM medicines WHERE id = ?`, [validated.medicine_id]);
      if (medRows.length === 0) throw new Error('Medicine not found');

      // Check if batch already exists for this medicine
      const [existingBatch] = await conn.query(
        `SELECT id, current_qty FROM medicine_batches WHERE medicine_id = ? AND batch_number = ?`,
        [validated.medicine_id, validated.batch_number]
      );

      let batchId;
      let prevBalance = 0;
      let newBalance = validated.quantity;

      if (existingBatch.length > 0) {
        batchId = existingBatch[0].id;
        prevBalance = existingBatch[0].current_qty;
        newBalance = prevBalance + validated.quantity;

        await conn.query(
          `UPDATE medicine_batches SET 
            current_qty = current_qty + ?, 
            purchase_rate = ?, 
            selling_price = ?, 
            expiry_date = ?,
            status = 'available'
           WHERE id = ?`,
          [validated.quantity, validated.purchase_rate, validated.selling_price, validated.expiry_date, batchId]
        );
      } else {
        const [insertRes] = await conn.query(
          `INSERT INTO medicine_batches (
            medicine_id, batch_number, expiry_date, purchase_rate, selling_price, initial_qty, current_qty, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'available')`,
          [
            validated.medicine_id,
            validated.batch_number,
            validated.expiry_date,
            validated.purchase_rate,
            validated.selling_price,
            validated.quantity,
            validated.quantity,
          ]
        );
        batchId = insertRes.insertId;
      }

      // Record in Stock Ledger
      await conn.query(
        `INSERT INTO stock_ledger (
          medicine_id, batch_id, transaction_type, reference_type, reference_id,
          quantity_change, previous_balance, new_balance, unit_rate, total_amount, remarks, created_by
        ) VALUES (?, ?, 'purchase_receipt', 'manual_stock_in', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          validated.medicine_id,
          batchId,
          validated.batch_number,
          validated.quantity,
          prevBalance,
          newBalance,
          validated.purchase_rate,
          validated.quantity * validated.purchase_rate,
          body.remarks || 'Stock batch receipt',
          user.id,
        ]
      );

      return { batchId, newBalance };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'STOCK_RECEIPT',
      module: 'pharmacy',
      recordId: result.batchId,
      details: { medicineId: validated.medicine_id, batch: validated.batch_number, qty: validated.quantity },
    });

    return apiSuccess(result, 'Stock batch added successfully', 201);
  } catch (err) {
    console.error('Batch receipt error:', err);
    return apiError(err.message, 400);
  }
}
