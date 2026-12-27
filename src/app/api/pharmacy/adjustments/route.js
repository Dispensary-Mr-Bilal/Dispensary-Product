// Pharmacy Inventory Adjustments, Write-Offs & Returns API
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { postJournalEntry, round2 } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('pharmacy', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);
  try {
    const { searchParams } = new URL(request?.url || 'http://localhost');
    const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM inventory_adjustments ia JOIN medicines m ON ia.medicine_id = m.id JOIN medicine_batches mb ON ia.batch_id = mb.id`
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT ia.*, m.brand_name, mb.batch_number
      FROM inventory_adjustments ia
      JOIN medicines m ON ia.medicine_id = m.id
      JOIN medicine_batches mb ON ia.batch_id = mb.id
      ORDER BY ia.id DESC
    `;

    const params = [];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      params.push(limit, offset);
    } else {
      sql += ` LIMIT 100`;
    }

    const rows = await query(sql, params);
    return apiSuccess(rows, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError('Failed to fetch inventory adjustments: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('pharmacy', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);

  try {
    const { batch_id, adjustment_type, quantity, reason, supplier_id, reference_doc, restock_eligible = false } = await request.json();
    const qty = parseInt(quantity, 10);
    if (!batch_id || !adjustment_type || !qty || qty <= 0 || !reason) {
      return apiError('batch_id, adjustment_type, positive quantity, and reason are required', 400);
    }
    const today = new Date().toISOString().split('T')[0];

    const res = await withTransaction(async (conn) => {
      const [bRows] = await conn.query(`SELECT * FROM medicine_batches WHERE id = ? FOR UPDATE`, [batch_id]);
      if (!bRows.length) throw new Error('Medicine batch not found');
      const batch = bRows[0];

      const isIncrease = adjustment_type === 'positive_adj' || (adjustment_type === 'patient_return' && restock_eligible === true);
      if (adjustment_type === 'patient_return' && restock_eligible && new Date(batch.expiry_date) < new Date(today)) {
        throw new Error('Expired returned medicine cannot be restored to dispensable stock');
      }

      const prevQty = Number(batch.current_qty);
      const qtyChange = isIncrease ? qty : -qty;
      const newQty = prevQty + qtyChange;
      if (newQty < 0) throw new Error(`Insufficient batch stock (${prevQty}) for reduction of ${qty}`);

      const unitCost = round2(batch.purchase_rate || 0);
      const totalValue = round2(qty * unitCost);
      const [cnt] = await conn.query(`SELECT COUNT(*) AS c FROM inventory_adjustments`);
      const adjNum = `ADJ-${new Date().getFullYear()}${String((cnt[0]?.c || 0) + 1).padStart(4, '0')}`;

      await conn.query(
        `UPDATE medicine_batches SET current_qty = ?, status = ? WHERE id = ?`,
        [newQty, newQty === 0 ? 'depleted' : 'available', batch.id]
      );

      const ledgerType = adjustment_type === 'patient_return'
        ? 'return_in'
        : (adjustment_type === 'supplier_return' ? 'return_out' : (isIncrease ? 'adjustment_add' : 'adjustment_sub'));

      await conn.query(
        `INSERT INTO stock_ledger (medicine_id, batch_id, transaction_type, reference_type, reference_id, quantity_change, previous_balance, new_balance, unit_rate, total_amount, remarks, created_by)
         VALUES (?, ?, ?, 'inventory_adjustment', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [batch.medicine_id, batch.id, ledgerType, adjNum, qtyChange, prevQty, newQty, unitCost, totalValue, reason, user.id]
      );

      let journalRes = null;
      if (totalValue > 0) {
        let lines = [];
        if (adjustment_type === 'expired_writeoff' || adjustment_type === 'damaged_writeoff' || adjustment_type === 'negative_adj') {
          lines = [
            { accountCode: '5080', debit: totalValue, credit: 0, description: `${adjustment_type} (${adjNum})` },
            { accountCode: '1040', debit: 0, credit: totalValue, description: `Inventory reduction (${adjNum})` },
          ];
        } else if (adjustment_type === 'supplier_return') {
          lines = [
            { accountCode: '2010', debit: totalValue, credit: 0, description: `Supplier return AP reduction (${adjNum})` },
            { accountCode: '1040', debit: 0, credit: totalValue, description: `Returned inventory (${adjNum})` },
          ];
          if (supplier_id) {
            await conn.query(`UPDATE suppliers SET balance = GREATEST(0, balance - ?) WHERE id = ?`, [totalValue, supplier_id]);
          }
        } else if (adjustment_type === 'patient_return') {
          lines = [
            { accountCode: '1040', debit: totalValue, credit: 0, description: `Eligible patient return restocked (${adjNum})` },
            { accountCode: '5010', debit: 0, credit: totalValue, description: `COGS reversal on return (${adjNum})` },
          ];
        } else if (adjustment_type === 'positive_adj') {
          lines = [
            { accountCode: '1040', debit: totalValue, credit: 0, description: `Positive stock count adjustment (${adjNum})` },
            { accountCode: '5080', debit: 0, credit: totalValue, description: `Inventory gain offset (${adjNum})` },
          ];
        }
        if (lines.length) {
          journalRes = await postJournalEntry(conn, {
            entryDate: today,
            referenceType: 'inventory_adjustment',
            sourceModule: 'pharmacy',
            sourceEvent: adjustment_type.toUpperCase(),
            referenceId: adjNum,
            idempotencyKey: `inv_adj_${adjNum}`,
            narration: `Inventory ${adjustment_type} ${adjNum}: ${reason}`,
            createdBy: user.id,
            approvedBy: user.id,
            lines,
          });
        }
      }

      const [ins] = await conn.query(
        `INSERT INTO inventory_adjustments (adjustment_number, medicine_id, batch_id, adjustment_type, quantity_change, unit_cost, total_value, reason, reference_doc, journal_entry_id, created_by, approved_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [adjNum, batch.medicine_id, batch.id, adjustment_type, qtyChange, unitCost, totalValue, reason, reference_doc || null, journalRes?.journalEntryId || null, user.id, user.id]
      );

      return { id: ins.insertId, adjustmentNumber: adjNum, newBatchQty: newQty, totalValue, journalEntry: journalRes?.entryNumber || null };
    });

    await logAudit({ userId: user.id, userName: user.username, action: 'INVENTORY_ADJUSTMENT', module: 'pharmacy', recordId: res.id, details: res });
    return apiSuccess(res, 'Inventory adjustment processed', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
