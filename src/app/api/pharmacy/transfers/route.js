// Auditable Inter-Branch Pharmacy Stock Transfers API
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { resolveReadBranchContext, getUserBranchScope } from '@/lib/branch';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('pharmacy', 'view');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let where = 'WHERE 1=1';
    const params = [];
    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      where += ' AND (st.from_branch_id = ? OR st.to_branch_id = ?)';
      params.push(branchCtx.activeBranchId, branchCtx.activeBranchId);
    }

    const transfers = await query(
      `SELECT st.*,
              fb.name AS from_branch_name, fb.code AS from_branch_code,
              tb.name AS to_branch_name, tb.code AS to_branch_code,
              u.username AS requested_by_username
       FROM stock_transfers st
       JOIN branches fb ON st.from_branch_id = fb.id
       JOIN branches tb ON st.to_branch_id = tb.id
       LEFT JOIN users u ON st.requested_by = u.id
       ${where}
       ORDER BY st.id DESC
       LIMIT 100`,
      params
    );

    return apiSuccess(transfers);
  } catch (err) {
    console.error('Stock transfers GET error:', err);
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('pharmacy', 'edit');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  try {
    const body = await request.json();
    const fromBranchId = parseInt(body.from_branch_id, 10);
    const toBranchId = parseInt(body.to_branch_id, 10);
    const items = Array.isArray(body.items) ? body.items : [];
    const notes = body.notes ? String(body.notes).trim().slice(0, 255) : null;

    if (!fromBranchId || !toBranchId) {
      return apiError('Both source branch (from_branch_id) and destination branch (to_branch_id) are required.', 400);
    }
    if (fromBranchId === toBranchId) {
      return apiError('Source and destination branches must be different for a stock transfer.', 400);
    }
    if (items.length === 0) {
      return apiError('At least one batch item is required for stock transfer.', 400);
    }

    const scope = await getUserBranchScope(user);
    if (!scope.isCentral && !scope.allowedBranchIds.includes(fromBranchId)) {
      return apiError('Access forbidden: you are not authorized to transfer stock out of the selected source branch.', 403);
    }

    const [branchRows] = await Promise.all([
      query(`SELECT id, name, status FROM branches WHERE id IN (?, ?)`, [fromBranchId, toBranchId]),
    ]);
    const fromBranch = branchRows.find((b) => Number(b.id) === fromBranchId);
    const toBranch = branchRows.find((b) => Number(b.id) === toBranchId);
    if (!fromBranch || !toBranch) {
      return apiError('Source or destination branch was not found.', 404);
    }
    if (fromBranch.status !== 'active' || toBranch.status !== 'active') {
      return apiError('Both source and destination branches must be active to complete a stock transfer.', 400);
    }

    const transferNumber = `TRF-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const result = await withTransaction(async (conn) => {
      const [trfRes] = await conn.query(
        `INSERT INTO stock_transfers (transfer_number, from_branch_id, to_branch_id, status, notes, requested_by, approved_by, completed_by, completed_at)
         VALUES (?, ?, ?, 'completed', ?, ?, ?, ?, NOW())`,
        [transferNumber, fromBranchId, toBranchId, notes, user.id, user.id, user.id]
      );
      const transferId = trfRes.insertId;

      for (const item of items) {
        const batchId = parseInt(item.batch_id, 10);
        const qty = parseInt(item.quantity, 10);
        if (!batchId || !qty || qty <= 0) {
          throw new Error('Each transfer item requires a valid batch_id and positive quantity.');
        }

        const [srcRows] = await conn.query(
          `SELECT b.*, m.brand_name FROM medicine_batches b JOIN medicines m ON b.medicine_id = m.id WHERE b.id = ? FOR UPDATE`,
          [batchId]
        );
        if (srcRows.length === 0) throw new Error(`Source batch #${batchId} not found.`);
        const src = srcRows[0];
        if (src.branch_id && Number(src.branch_id) !== fromBranchId) {
          throw new Error(`Batch ${src.batch_number} belongs to Branch #${src.branch_id}, not source Branch #${fromBranchId}.`);
        }
        if (Number(src.current_qty) < qty) {
          throw new Error(`Insufficient stock in source batch ${src.batch_number} (${src.brand_name}): available ${src.current_qty}, requested ${qty}.`);
        }

        const srcPrev = Number(src.current_qty);
        const srcNew = srcPrev - qty;
        await conn.query(
          `UPDATE medicine_batches SET current_qty = ?, status = ? WHERE id = ?`,
          [srcNew, srcNew === 0 ? 'depleted' : 'available', src.id]
        );

        // Destination batch: merge into matching (medicine_id, batch_number, to_branch_id) or create new batch
        const [destRows] = await conn.query(
          `SELECT id, current_qty FROM medicine_batches WHERE medicine_id = ? AND batch_number = ? AND branch_id = ? LIMIT 1 FOR UPDATE`,
          [src.medicine_id, src.batch_number, toBranchId]
        );
        let destBatchId;
        let destPrev = 0;
        if (destRows.length > 0) {
          destBatchId = destRows[0].id;
          destPrev = Number(destRows[0].current_qty);
          await conn.query(
            `UPDATE medicine_batches SET current_qty = current_qty + ?, status = 'available' WHERE id = ?`,
            [qty, destBatchId]
          );
        } else {
          const [insDest] = await conn.query(
            `INSERT INTO medicine_batches (medicine_id, branch_id, batch_number, expiry_date, purchase_rate, selling_price, initial_qty, current_qty, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'available')`,
            [src.medicine_id, toBranchId, src.batch_number, src.expiry_date, src.purchase_rate, src.selling_price, qty, qty]
          );
          destBatchId = insDest.insertId;
        }

        await conn.query(
          `INSERT INTO stock_transfer_items (transfer_id, medicine_id, source_batch_id, destination_batch_id, batch_number, expiry_date, quantity, unit_cost)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [transferId, src.medicine_id, src.id, destBatchId, src.batch_number, src.expiry_date, qty, src.purchase_rate]
        );

        // Ledger entries for both branches
        await conn.query(
          `INSERT INTO stock_ledger (medicine_id, batch_id, branch_id, transaction_type, reference_type, reference_id, quantity_change, previous_balance, new_balance, unit_rate, total_amount, remarks, created_by)
           VALUES (?, ?, ?, 'transfer_out', 'stock_transfer', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [src.medicine_id, src.id, fromBranchId, transferNumber, -qty, srcPrev, srcNew, src.purchase_rate, qty * Number(src.purchase_rate), `Transfer to ${toBranch.name}`, user.id]
        );
        await conn.query(
          `INSERT INTO stock_ledger (medicine_id, batch_id, branch_id, transaction_type, reference_type, reference_id, quantity_change, previous_balance, new_balance, unit_rate, total_amount, remarks, created_by)
           VALUES (?, ?, ?, 'transfer_in', 'stock_transfer', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [src.medicine_id, destBatchId, toBranchId, transferNumber, qty, destPrev, destPrev + qty, src.purchase_rate, qty * Number(src.purchase_rate), `Transfer from ${fromBranch.name}`, user.id]
        );
      }

      return { id: transferId, transferNumber, fromBranchId, toBranchId };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'INTER_BRANCH_STOCK_TRANSFER',
      module: 'pharmacy',
      recordId: result.id,
      details: result,
    });

    return apiSuccess(result, 'Inter-branch stock transfer completed successfully', 201);
  } catch (err) {
    console.error('Stock transfer POST error:', err);
    return apiError(err.message, err.status || 400);
  }
}
