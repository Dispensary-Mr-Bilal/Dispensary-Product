// Module 06: Pharmacy Medicine Master API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { MedicineSchema } from '@/lib/validation';
import { attachChildrenBatch } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('pharmacy', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const category = searchParams.get('category');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (category) {
      whereClause += ` AND m.category = ?`;
      params.push(category);
    }
    if (search) {
      whereClause += ` AND (m.brand_name LIKE ? OR m.generic_name LIKE ? OR m.item_code LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(DISTINCT m.id) as total FROM medicines m ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT m.*,
             COALESCE(SUM(b.current_qty), 0) as total_stock,
             COALESCE(SUM(b.current_qty * b.selling_price), 0) as stock_valuation
      FROM medicines m
      LEFT JOIN medicine_batches b ON m.id = b.medicine_id AND b.status = 'available' AND b.current_qty > 0
      ${whereClause}
      GROUP BY m.id ORDER BY m.brand_name ASC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const medicines = await query(sql, dataParams);

    // Attach active batches sorted by FEFO (First Expired First Out) in one batched query
    await attachChildrenBatch({
      parents: medicines,
      childSql: `SELECT id, medicine_id, batch_number, expiry_date, purchase_rate, selling_price, current_qty, status
                 FROM medicine_batches
                 WHERE medicine_id IN (__IDS__) AND current_qty > 0 AND status = 'available'
                 ORDER BY expiry_date ASC`,
      fkField: 'medicine_id',
      targetProp: 'batches',
    });

    return apiSuccess(medicines, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    console.error('Fetch medicines error:', err);
    return apiError('Failed to fetch medicines: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('pharmacy', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = MedicineSchema.parse(body);

    const [countRows] = await query(`SELECT COUNT(*) as count FROM medicines`);
    const count = (countRows?.count || 0) + 1;
    const itemCode = `MED-${String(count).padStart(4, '0')}`;

    const result = await query(
      `INSERT INTO medicines (
        item_code, generic_name, brand_name, category, strength, unit, manufacturer, min_reorder_level, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        itemCode,
        validated.generic_name,
        validated.brand_name,
        validated.category,
        validated.strength || null,
        validated.unit || 'Pcs',
        validated.manufacturer || null,
        validated.min_reorder_level,
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'MEDICINE_CREATE',
      module: 'pharmacy',
      recordId: result.insertId,
      details: { itemCode, brandName: validated.brand_name },
    });

    return apiSuccess({ id: result.insertId, itemCode }, 'Medicine added successfully', 201);
  } catch (err) {
    console.error('Create medicine error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('pharmacy', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, brand_name, generic_name, category, strength, unit, manufacturer, min_reorder_level, status } = body;

    if (!id) return apiError('Medicine ID is required', 400);

    const [existing] = await query(`SELECT * FROM medicines WHERE id = ?`, [id]);
    if (!existing) return apiError('Medicine not found', 404);

    const updates = [];
    const params = [];

    if (brand_name !== undefined) { updates.push('brand_name = ?'); params.push(brand_name.trim()); }
    if (generic_name !== undefined) { updates.push('generic_name = ?'); params.push(generic_name.trim()); }
    if (category !== undefined) { updates.push('category = ?'); params.push(category.trim()); }
    if (strength !== undefined) { updates.push('strength = ?'); params.push(strength ? strength.trim() : null); }
    if (unit !== undefined) { updates.push('unit = ?'); params.push(unit ? unit.trim() : 'Pcs'); }
    if (manufacturer !== undefined) { updates.push('manufacturer = ?'); params.push(manufacturer ? manufacturer.trim() : null); }
    if (min_reorder_level !== undefined) { updates.push('min_reorder_level = ?'); params.push(parseInt(min_reorder_level, 10) || 0); }
    if (status !== undefined) { updates.push('status = ?'); params.push(status); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE medicines SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'MEDICINE_UPDATED',
      module: 'pharmacy',
      recordId: id,
      details: { updatedFields: updates },
    });

    return apiSuccess({ id }, 'Medicine updated successfully');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('pharmacy', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Medicine ID is required', 400);

    const [existing] = await query(`SELECT * FROM medicines WHERE id = ?`, [id]);
    if (!existing) return apiError('Medicine not found', 404);

    // Relational dependency checks
    const depChecks = [
      { name: 'Stock Batches', sql: `SELECT COUNT(*) as cnt FROM medicine_batches WHERE medicine_id = ?` },
      { name: 'Prescription Dispensing', sql: `SELECT COUNT(*) as cnt FROM prescription_items WHERE medicine_id = ?` },
      { name: 'Purchase Order Items', sql: `SELECT COUNT(*) as cnt FROM purchase_order_items WHERE item_type = 'medicine' AND item_id = ?` },
      { name: 'GRN Receipts', sql: `SELECT COUNT(*) as cnt FROM grn_items WHERE item_type = 'medicine' AND item_id = ?` },
      { name: 'Stock Ledger', sql: `SELECT COUNT(*) as cnt FROM stock_ledger WHERE medicine_id = ?` },
      { name: 'Inventory Adjustments', sql: `SELECT COUNT(*) as cnt FROM inventory_adjustments WHERE medicine_id = ?` },
    ];

    const conflicts = [];
    for (const c of depChecks) {
      const res = await query(c.sql, [id]);
      const cnt = Number(res[0]?.cnt || 0);
      if (cnt > 0) conflicts.push(`${c.name} (${cnt})`);
    }

    if (conflicts.length > 0) {
      return apiError(
        `Cannot permanently delete medicine "${existing.brand_name}" (${existing.item_code}). ` +
        `Linked inventory batches or prescription records exist: ${conflicts.join(', ')}. ` +
        `Please set status to inactive instead to preserve stock and dispensing history.`,
        409
      );
    }

    // Physical permanent deletion for unreferenced catalog item
    const result = await query(`DELETE FROM medicines WHERE id = ?`, [id]);
    if (result.affectedRows === 0) {
      return apiError('Medicine catalog record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'MEDICINE_DELETE_PERMANENT',
      module: 'pharmacy',
      recordId: id,
      details: { item_code: existing.item_code, brand_name: existing.brand_name },
    });

    return apiSuccess({ id, item_code: existing.item_code }, `Medicine "${existing.brand_name}" permanently deleted from catalog.`);
  } catch (err) {
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete medicine due to linked stock or prescription records. Deactivate it instead.', 409);
    }
    return apiError(err.message, err.status || 500);
  }
}
