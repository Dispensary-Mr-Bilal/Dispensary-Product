// Module 10: Goods Receipt Notes API Route Handler (Workflow D)
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { generateGRNNumber, postJournalEntry, attachChildrenBatch } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('procurement', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const supplierId = searchParams.get('supplierId');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND grn.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (supplierId) {
      whereClause += ` AND grn.supplier_id = ?`;
      params.push(supplierId);
    }
    if (search) {
      whereClause += ` AND (grn.grn_number LIKE ? OR s.supplier_name LIKE ? OR po.po_number LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM goods_receipt_notes grn JOIN suppliers s ON grn.supplier_id = s.id LEFT JOIN purchase_orders po ON grn.purchase_order_id = po.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT grn.*, s.supplier_name, s.supplier_code, po.po_number
      FROM goods_receipt_notes grn
      JOIN suppliers s ON grn.supplier_id = s.id
      LEFT JOIN purchase_orders po ON grn.purchase_order_id = po.id
      ${whereClause}
      ORDER BY grn.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const grns = await query(sql, dataParams);

    await attachChildrenBatch({
      parents: grns,
      childSql: `SELECT * FROM grn_items WHERE grn_id IN (__IDS__)`,
      fkField: 'grn_id',
      targetProp: 'items',
    });

    return apiSuccess(grns, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('procurement', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { purchase_order_id, supplier_id, invoice_ref, items, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);

    if (!supplier_id || !items || !Array.isArray(items) || items.length === 0) {
      return apiError('Supplier ID and received items are required', 400);
    }

    const today = new Date().toISOString().split('T')[0];

    const result = await withTransaction(async (conn) => {
      let grandTotal = 0;
      for (const item of items) {
        grandTotal += parseFloat(item.unit_cost) * parseInt(item.quantity_received, 10);
      }

      const grnNumber = await generateGRNNumber();

      const [grnRes] = await conn.query(
        `INSERT INTO goods_receipt_notes (
          grn_number, purchase_order_id, supplier_id, branch_id, received_date, invoice_ref, grand_total, status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'verified', ?)`,
        [grnNumber, purchase_order_id || null, supplier_id, targetBranchId, today, invoice_ref || null, grandTotal, user.id]
      );
      const grnId = grnRes.insertId;

      for (const item of items) {
        const itemCost = parseFloat(item.unit_cost) * parseInt(item.quantity_received, 10);

        await conn.query(
          `INSERT INTO grn_items (
            grn_id, item_type, item_id, item_name, batch_number, expiry_date, quantity_received, unit_cost, total_cost
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            grnId,
            item.item_type || 'medicine',
            item.item_id,
            item.item_name,
            item.batch_number || 'DEFAULT-BATCH',
            item.expiry_date || '2028-12-31',
            item.quantity_received,
            item.unit_cost,
            itemCost,
          ]
        );

        if (item.item_type === 'medicine' || !item.item_type) {
          // Check/create batch in pharmacy for this branch
          const [batchRows] = await conn.query(
            `SELECT id, current_qty FROM medicine_batches WHERE medicine_id = ? AND batch_number = ? AND branch_id = ?`,
            [item.item_id, item.batch_number || 'DEFAULT-BATCH', targetBranchId]
          );

          let batchId;
          let prevQty = 0;
          let newQty = item.quantity_received;

          if (batchRows.length > 0) {
            batchId = batchRows[0].id;
            prevQty = batchRows[0].current_qty;
            newQty = prevQty + item.quantity_received;

            await conn.query(
              `UPDATE medicine_batches SET current_qty = current_qty + ?, purchase_rate = ?, expiry_date = ?, status = 'available' WHERE id = ?`,
              [item.quantity_received, item.unit_cost, item.expiry_date || '2028-12-31', batchId]
            );
          } else {
            const sellingPrice = parseFloat(item.unit_cost) * 1.35; // Standard 35% markup default
            const [bRes] = await conn.query(
              `INSERT INTO medicine_batches (medicine_id, branch_id, batch_number, expiry_date, purchase_rate, selling_price, initial_qty, current_qty, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'available')`,
              [
                item.item_id,
                targetBranchId,
                item.batch_number || 'DEFAULT-BATCH',
                item.expiry_date || '2028-12-31',
                item.unit_cost,
                sellingPrice,
                item.quantity_received,
                item.quantity_received,
              ]
            );
            batchId = bRes.insertId;
          }

          // Stock ledger entry
          await conn.query(
            `INSERT INTO stock_ledger (
              medicine_id, batch_id, branch_id, transaction_type, reference_type, reference_id,
              quantity_change, previous_balance, new_balance, unit_rate, total_amount, remarks, created_by
            ) VALUES (?, ?, ?, 'purchase_receipt', 'grn', ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              item.item_id,
              batchId,
              targetBranchId,
              grnNumber,
              item.quantity_received,
              prevQty,
              newQty,
              item.unit_cost,
              itemCost,
              `GRN receipt from Supplier #${supplier_id}`,
              user.id,
            ]
          );
        }
      }

      // Update supplier balance (AP)
      await conn.query(
        `UPDATE suppliers SET balance = balance + ? WHERE id = ?`,
        [grandTotal, supplier_id]
      );

      // If tied to PO, mark PO as received
      if (purchase_order_id) {
        await conn.query(
          `UPDATE purchase_orders SET status = 'received' WHERE id = ?`,
          [purchase_order_id]
        );
      }

      // Accounting Journal Entry: Debit Inventory Asset (1040), Credit Accounts Payable (2010)
      const [supRows] = await conn.query(`SELECT supplier_name FROM suppliers WHERE id = ?`, [supplier_id]);
      const supName = supRows[0]?.supplier_name || 'Supplier';

      const journalRes = await postJournalEntry(conn, {
        entryDate: today,
        referenceType: 'grn',
        referenceId: grnNumber,
        narration: `Goods received from ${supName} under ${grnNumber} (Inv: ${invoice_ref || 'N/A'})`,
        createdBy: user.id,
        lines: [
          {
            accountCode: '1040',
            debit: grandTotal,
            credit: 0,
            description: `Inventory stock addition from ${grnNumber}`,
          },
          {
            accountCode: '2010',
            debit: 0,
            credit: grandTotal,
            description: `Accounts payable liability to ${supName}`,
          },
        ],
      });

      return { grnId, grnNumber, grandTotal, journalEntry: journalRes.entryNumber };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'GRN_PROCESSED',
      module: 'procurement',
      recordId: result.grnId,
      details: result,
    });

    return apiSuccess(result, 'Goods receipt recorded, inventory stocked, and AP posted', 201);
  } catch (err) {
    console.error('GRN processing error:', err);
    return apiError(err.message, err.status || 400);
  }
}
