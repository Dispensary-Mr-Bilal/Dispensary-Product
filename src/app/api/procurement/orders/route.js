// Module 10: Purchase Orders API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { generatePONumber, attachChildrenBatch } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, resolveWriteBranchId, getUserBranchScope, assertRecordBranchAccess } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('procurement', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const status = searchParams.get('status');
  const supplierId = searchParams.get('supplierId');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND po.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (status) {
      whereClause += ` AND po.status = ?`;
      params.push(status);
    }
    if (supplierId) {
      whereClause += ` AND po.supplier_id = ?`;
      params.push(supplierId);
    }
    if (search) {
      whereClause += ` AND (po.po_number LIKE ? OR s.supplier_name LIKE ? OR s.supplier_code LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM purchase_orders po JOIN suppliers s ON po.supplier_id = s.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT po.*, s.supplier_name, s.supplier_code, u.full_name as created_by_name
      FROM purchase_orders po
      JOIN suppliers s ON po.supplier_id = s.id
      LEFT JOIN users u ON po.created_by = u.id
      ${whereClause}
      ORDER BY po.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const orders = await query(sql, dataParams);

    await attachChildrenBatch({
      parents: orders,
      childSql: `SELECT * FROM purchase_order_items WHERE purchase_order_id IN (__IDS__)`,
      fkField: 'purchase_order_id',
      targetProp: 'items',
    });

    return apiSuccess(orders, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('procurement', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { supplier_id, order_date, expected_date, items, tax_amount, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);

    if (!supplier_id || !items || !Array.isArray(items) || items.length === 0) {
      return apiError('Supplier ID and items are required', 400);
    }

    const result = await withTransaction(async (conn) => {
      let subtotal = 0;
      for (const item of items) {
        subtotal += parseFloat(item.unit_price) * parseInt(item.quantity, 10);
      }
      const tax = parseFloat(tax_amount || 0);
      const grandTotal = subtotal + tax;

      const poNumber = await generatePONumber();

      const [poRes] = await conn.query(
        `INSERT INTO purchase_orders (
          po_number, supplier_id, branch_id, order_date, expected_date, subtotal, tax_amount, grand_total, status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?)`,
        [poNumber, supplier_id, targetBranchId, order_date || new Date().toISOString().split('T')[0], expected_date || null, subtotal, tax, grandTotal, user.id]
      );
      const poId = poRes.insertId;

      for (const item of items) {
        const itemTotal = parseFloat(item.unit_price) * parseInt(item.quantity, 10);
        await conn.query(
          `INSERT INTO purchase_order_items (purchase_order_id, item_type, item_id, item_name, quantity, unit_price, total_price)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [poId, item.item_type || 'medicine', item.item_id || 0, item.item_name, item.quantity, item.unit_price, itemTotal]
        );
      }

      return { poId, poNumber, grandTotal };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PO_CREATE',
      module: 'procurement',
      recordId: result.poId,
      details: result,
    });

    return apiSuccess(result, 'Purchase order generated successfully', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('procurement', 'approve');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { id, status } = await request.json();

    const existing = await query(`SELECT id, created_by, branch_id FROM purchase_orders WHERE id = ?`, [id]);
    if (!existing || existing.length === 0) {
      return apiError('Purchase order not found', 404);
    }
    assertRecordBranchAccess(await getUserBranchScope(user), existing[0].branch_id);

    // Separation of duties: Creator cannot approve their own purchase order (applies to ALL roles including SuperAdmin)
    if (existing[0].created_by === user.id) {
      return apiError('Separation of duties violation: You cannot approve a purchase order you created', 403);
    }

    await query(
      `UPDATE purchase_orders SET status = ?, approved_by = ?, approved_at = NOW() WHERE id = ?`,
      [status, user.id, id]
    );

    return apiSuccess(null, `Purchase order status updated to ${status}`);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
