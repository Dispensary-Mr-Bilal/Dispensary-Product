// Administration Designations API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const { authorized, user } = await authorize('administration', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const rows = await query(`
      SELECT des.*, dept.name as department_name, COUNT(u.id) as staff_count
      FROM designations des
      LEFT JOIN departments dept ON des.department_id = dept.id
      LEFT JOIN users u ON u.designation_id = des.id
      GROUP BY des.id
      ORDER BY des.name ASC
    `);
    return apiSuccess(rows);
  } catch (err) {
    console.error('Designations GET error:', err);
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('administration', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { name, department_id, description, status } = await request.json();
    if (!name) return apiError('Designation name is required', 400);

    const result = await query(
      `INSERT INTO designations (name, department_id, description, status) VALUES (?, ?, ?, ?)`,
      [name.trim(), department_id ? parseInt(department_id, 10) : null, description ? description.trim() : null, status || 'active']
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DESIGNATION_CREATED',
      module: 'administration',
      recordId: result.insertId,
      details: { name },
    });

    return apiSuccess({ id: result.insertId }, 'Designation created successfully', 201);
  } catch (err) {
    console.error('Designation create error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('administration', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { id, name, department_id, description, status } = await request.json();
    if (!id) return apiError('Designation ID is required', 400);

    const updates = [];
    const params = [];
    if (name) { updates.push('name = ?'); params.push(name.trim()); }
    if (department_id !== undefined) { updates.push('department_id = ?'); params.push(department_id ? parseInt(department_id, 10) : null); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description.trim()); }
    if (status) { updates.push('status = ?'); params.push(status); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE designations SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    return apiSuccess(null, 'Designation updated successfully');
  } catch (err) {
    console.error('Designation update error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('administration', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id') || '', 10);
    if (!id) return apiError('Valid Designation ID is required', 400);

    const existing = await query(`SELECT id, name FROM designations WHERE id = ? LIMIT 1`, [id]);
    if (!existing || existing.length === 0) return apiError('Designation not found', 404);
    const desig = existing[0];

    const [cntRow] = await query(`SELECT COUNT(*) AS cnt FROM users WHERE designation_id = ?`, [id]);
    if (Number(cntRow?.cnt || 0) > 0) {
      return apiError(`Cannot permanently delete designation "${desig.name}" because ${cntRow.cnt} staff account(s) are assigned to it.`, 409);
    }

    await query(`DELETE FROM designations WHERE id = ?`, [id]);
    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DESIGNATION_DELETE_PERMANENT',
      module: 'administration',
      recordId: id,
      details: { name: desig.name },
    });

    return apiSuccess({ id }, `Designation "${desig.name}" permanently deleted.`);
  } catch (err) {
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete designation because linked staff accounts exist.', 409);
    }
    return apiError(err.message, err.status || 500);
  }
}
