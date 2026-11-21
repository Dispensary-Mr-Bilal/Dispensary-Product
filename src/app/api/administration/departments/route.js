// Administration Departments API Route Handler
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
      SELECT d.*, COUNT(u.id) as staff_count
      FROM departments d
      LEFT JOIN users u ON u.department_id = d.id
      GROUP BY d.id
      ORDER BY d.name ASC
    `);
    return apiSuccess(rows);
  } catch (err) {
    console.error('Departments GET error:', err);
    return apiError(err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('administration', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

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
    return apiError(err.message, 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('administration', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { id, name, code, description, status } = await request.json();
    if (!id) return apiError('Department ID is required', 400);

    const updates = [];
    const params = [];
    if (name) { updates.push('name = ?'); params.push(name.trim()); }
    if (code) { updates.push('code = ?'); params.push(code.trim().toUpperCase()); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description.trim()); }
    if (status) { updates.push('status = ?'); params.push(status); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE departments SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    return apiSuccess(null, 'Department updated successfully');
  } catch (err) {
    console.error('Department update error:', err);
    return apiError(err.message, 400);
  }
}
