// Module 07: Laboratory Test Catalog API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('laboratory', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const search = searchParams.get('search') || '';
  const includeInactive = searchParams.get('includeInactive') === '1';

  try {
    let sql = `SELECT * FROM lab_test_catalog WHERE ${includeInactive ? '1=1' : 'is_active = 1'}`;
    const params = [];

    if (category) {
      sql += ` AND category = ?`;
      params.push(category);
    }
    if (search) {
      sql += ` AND (test_name LIKE ? OR test_code LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ` ORDER BY category ASC, test_name ASC`;

    const catalog = await query(sql, params);
    return apiSuccess(catalog);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('laboratory', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { test_code, test_name, category, price, turnaround_hours, sample_type, normal_range, units } = await request.json();

    if (!test_code || !test_name || !category || price === undefined || !sample_type) {
      return apiError('Missing required fields for lab test', 400);
    }

    const result = await query(
      `INSERT INTO lab_test_catalog (
        test_code, test_name, category, price, turnaround_hours, sample_type, normal_range, units
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [test_code, test_name, category, price, turnaround_hours || 24, sample_type, normal_range || null, units || null]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'LAB_TEST_CREATE',
      module: 'laboratory',
      recordId: result.insertId,
      details: { test_code, test_name },
    });

    return apiSuccess({ id: result.insertId }, 'Lab test added to catalog', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('laboratory', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, test_name, category, price, turnaround_hours, sample_type, normal_range, units, is_active } = body;

    if (!id) return apiError('Test ID is required', 400);

    const [existing] = await query(`SELECT * FROM lab_test_catalog WHERE id = ?`, [id]);
    if (!existing) return apiError('Lab test not found in catalog', 404);

    const updates = [];
    const params = [];

    if (test_name !== undefined) { updates.push('test_name = ?'); params.push(test_name.trim()); }
    if (category !== undefined) { updates.push('category = ?'); params.push(category.trim()); }
    if (price !== undefined) { updates.push('price = ?'); params.push(parseFloat(price)); }
    if (turnaround_hours !== undefined) { updates.push('turnaround_hours = ?'); params.push(parseInt(turnaround_hours, 10)); }
    if (sample_type !== undefined) { updates.push('sample_type = ?'); params.push(sample_type.trim()); }
    if (normal_range !== undefined) { updates.push('normal_range = ?'); params.push(normal_range ? normal_range.trim() : null); }
    if (units !== undefined) { updates.push('units = ?'); params.push(units ? units.trim() : null); }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE lab_test_catalog SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'LAB_TEST_UPDATED',
      module: 'laboratory',
      recordId: id,
      details: { updatedFields: updates },
    });

    return apiSuccess({ id }, 'Lab test updated successfully');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('laboratory', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Test ID is required', 400);

    const [existing] = await query(`SELECT * FROM lab_test_catalog WHERE id = ?`, [id]);
    if (!existing) return apiError('Lab test not found in catalog', 404);

    const conflicts = [];
    try {
      const orderItems = await query(`SELECT COUNT(*) as cnt FROM lab_order_items WHERE test_id = ?`, [id]);
      const oCnt = Number(orderItems[0]?.cnt || 0);
      if (oCnt > 0) conflicts.push(`Laboratory Test Orders (${oCnt})`);
    } catch {}

    if (conflicts.length > 0) {
      return apiError(
        `Cannot permanently delete diagnostic test "${existing.test_name}" (${existing.test_code}). ` +
        `Linked clinical laboratory orders exist: ${conflicts.join(', ')}. ` +
        `Please deactivate this test in the catalog instead to preserve patient diagnostic history.`,
        409
      );
    }

    const delRes = await query(`DELETE FROM lab_test_catalog WHERE id = ?`, [id]);
    if (delRes.affectedRows === 0) {
      return apiError('Lab test record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'LAB_TEST_DELETE_PERMANENT',
      module: 'laboratory',
      recordId: id,
      details: { test_code: existing.test_code, test_name: existing.test_name },
    });

    return apiSuccess({ id, test_code: existing.test_code }, `Diagnostic test "${existing.test_name}" permanently deleted successfully.`);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}
