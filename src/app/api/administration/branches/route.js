// Administration Branches API Route Handler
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
      SELECT b.*, COUNT(u.id) as staff_count
      FROM branches b
      LEFT JOIN users u ON u.branch_id = b.id
      GROUP BY b.id
      ORDER BY b.id ASC
    `);
    return apiSuccess(rows);
  } catch (err) {
    console.error('Branches GET error:', err);
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('administration', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { name, code, address, phone, status } = await request.json();
    if (!name || !code) return apiError('Branch name and code are required', 400);

    const result = await query(
      `INSERT INTO branches (name, code, address, phone, status) VALUES (?, ?, ?, ?, ?)`,
      [name.trim(), code.trim().toUpperCase(), address ? address.trim() : null, phone ? phone.trim() : null, status || 'active']
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'BRANCH_CREATED',
      module: 'administration',
      recordId: result.insertId,
      details: { name, code },
    });

    return apiSuccess({ id: result.insertId }, 'Branch created successfully', 201);
  } catch (err) {
    console.error('Branch create error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('administration', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { id, name, code, address, phone, status } = await request.json();
    if (!id) return apiError('Branch ID is required', 400);

    const updates = [];
    const params = [];
    if (name) { updates.push('name = ?'); params.push(name.trim()); }
    if (code) { updates.push('code = ?'); params.push(code.trim().toUpperCase()); }
    if (address !== undefined) { updates.push('address = ?'); params.push(address ? address.trim() : null); }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(phone ? phone.trim() : null); }
    if (status) { updates.push('status = ?'); params.push(status); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE branches SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'BRANCH_UPDATED',
      module: 'administration',
      recordId: id,
      details: { updates },
    });

    return apiSuccess(null, 'Branch updated successfully');
  } catch (err) {
    console.error('Branch update error:', err);
    return apiError(err.message, err.status || 400);
  }
}
