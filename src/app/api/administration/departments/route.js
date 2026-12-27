// Administration Departments API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const [adminAuth, hrAuth] = await Promise.all([
    authorize('administration', 'view'),
    authorize('hr', 'view'),
  ]);
  const actor = adminAuth.authorized ? adminAuth : hrAuth;
  if (!actor.authorized) return apiError(actor.user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', actor.user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();

  try {
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (d.name LIKE ? OR d.code LIKE ? OR d.description LIKE ?)';
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn);
    }

    const rows = await query(`
      SELECT d.*, COUNT(DISTINCT u.id) as staff_count, COUNT(DISTINCT e.id) as employee_count
      FROM departments d
      LEFT JOIN users u ON u.department_id = d.id
      LEFT JOIN employees e ON LOWER(TRIM(e.department)) = LOWER(TRIM(d.name))
      ${where}
      GROUP BY d.id
      ORDER BY d.name ASC
    `, params);
    return apiSuccess(rows);
  } catch (err) {
    console.error('Departments GET error:', err);
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const [adminAuth, hrAuth] = await Promise.all([
    authorize('administration', 'create'),
    authorize('hr', 'create'),
  ]);
  const actor = adminAuth.authorized ? adminAuth : hrAuth;
  if (!actor.authorized) return apiError(actor.user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', actor.user ? 403 : 401);
  const user = actor.user;

  try {
    const { name, code, description, status } = await request.json();
    if (!name || !code) return apiError('Department name and code are required', 400);

    const result = await query(
      `INSERT INTO departments (name, code, description, status) VALUES (?, ?, ?, ?)`,
      [name.trim(), code.trim().toUpperCase(), description ? description.trim() : null, status || 'active']
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DEPARTMENT_CREATED',
      module: 'administration',
      recordId: result.insertId,
      details: { name, code },
    });

    return apiSuccess({ id: result.insertId }, 'Department created successfully', 201);
  } catch (err) {
    console.error('Department create error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const [adminAuth, hrAuth] = await Promise.all([
    authorize('administration', 'edit'),
    authorize('hr', 'edit'),
  ]);
  const actor = adminAuth.authorized ? adminAuth : hrAuth;
  if (!actor.authorized) return apiError(actor.user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', actor.user ? 403 : 401);

  try {
    const { id, name, code, description, status } = await request.json();
    if (!id) return apiError('Department ID is required', 400);

    const updates = [];
    const params = [];
    if (name) { updates.push('name = ?'); params.push(name.trim()); }
    if (code) { updates.push('code = ?'); params.push(code.trim().toUpperCase()); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description ? description.trim() : null); }
    if (status) { updates.push('status = ?'); params.push(status); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE departments SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    return apiSuccess(null, 'Department updated successfully');
  } catch (err) {
    console.error('Department update error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const [adminAuth, hrAuth] = await Promise.all([
    authorize('administration', 'delete'),
    authorize('hr', 'delete'),
  ]);
  const actor = adminAuth.authorized ? adminAuth : hrAuth;
  if (!actor.authorized) return apiError(actor.user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', actor.user ? 403 : 401);
  const user = actor.user;

  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'), 10);
    if (!id) return apiError('Department ID is required', 400);

    const rows = await query(`SELECT * FROM departments WHERE id = ? LIMIT 1`, [id]);
    if (rows.length === 0) return apiError('Department not found', 404);

    const [uUsage] = await query(`SELECT COUNT(*) AS cnt FROM users WHERE department_id = ?`, [id]);
    const [eUsage] = await query(`SELECT COUNT(*) AS cnt FROM employees WHERE LOWER(TRIM(department)) = LOWER(TRIM(?))`, [rows[0].name]);
    if ((uUsage?.cnt || 0) > 0 || (eUsage?.cnt || 0) > 0) {
      return apiError(`Cannot delete department '${rows[0].name}' while staff or employees are assigned to it. Deactivate it instead.`, 409);
    }

    await query(`DELETE FROM departments WHERE id = ?`, [id]);
    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DEPARTMENT_DELETED',
      module: 'administration',
      recordId: id,
      details: { name: rows[0].name },
    });

    return apiSuccess(null, 'Department permanently deleted');
  } catch (err) {
    console.error('Department delete error:', err);
    return apiError(err.message, err.status || 400);
  }
}
