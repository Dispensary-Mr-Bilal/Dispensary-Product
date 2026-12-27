// Clinics Directory API Route Handler (backed by branches master table)
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('administration', 'view');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const status = (searchParams.get('status') || '').trim();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (b.name LIKE ? OR b.code LIKE ? OR b.address LIKE ? OR b.phone LIKE ?)';
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn);
    }
    if (status === 'active' || status === 'inactive') {
      where += ' AND b.status = ?';
      params.push(status);
    }

    let total = null;
    if (isPaginated) {
      const [countRow] = await query(`SELECT COUNT(*) AS total FROM branches b ${where}`, params);
      total = countRow?.total || 0;
    }

    let sql = `
      SELECT b.*,
             COUNT(DISTINCT u.id) AS staff_count,
             COUNT(DISTINCT e.id) AS employee_count,
             COUNT(DISTINCT d.id) AS doctor_count
      FROM branches b
      LEFT JOIN users u ON u.branch_id = b.id
      LEFT JOIN employees e ON e.branch_id = b.id
      LEFT JOIN doctors d ON d.branch_id = b.id
      ${where}
      GROUP BY b.id
      ORDER BY b.id ASC
    `;
    const dataParams = [...params];
    if (isPaginated) {
      sql += ' LIMIT ? OFFSET ?';
      dataParams.push(limit, offset);
    }

    const rows = await query(sql, dataParams);
    return apiSuccess(rows, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    console.error('Clinics GET error:', err);
    return apiError('Failed to fetch clinics: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('administration', 'create');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const code = String(body.code || '').trim().toUpperCase();
    const address = body.address ? String(body.address).trim().slice(0, 255) : null;
    const phone = body.phone ? String(body.phone).trim().slice(0, 50) : null;
    const managerUserId = body.manager_user_id ? parseInt(body.manager_user_id, 10) : null;
    const managerName = body.manager_name ? String(body.manager_name).trim().slice(0, 120) : null;
    const configJson = body.config_json
      ? (typeof body.config_json === 'string' ? body.config_json : JSON.stringify(body.config_json))
      : null;
    const status = body.status === 'inactive' ? 'inactive' : 'active';

    if (name.length < 2 || code.length < 2) {
      return apiError('Clinic name and code are required (minimum 2 characters).', 400);
    }

    const dup = await query(`SELECT id FROM branches WHERE LOWER(name) = LOWER(?) OR UPPER(code) = ? LIMIT 1`, [name, code]);
    if (dup.length > 0) {
      return apiError('A clinic with this name or code already exists.', 409);
    }

    const result = await query(
      `INSERT INTO branches (name, code, address, phone, manager_user_id, manager_name, status, config_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [name.slice(0, 100), code.slice(0, 20), address, phone, managerUserId, managerName, status, configJson]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'CLINIC_CREATED',
      module: 'administration',
      recordId: result.insertId,
      details: { name, code, status },
    });

    return apiSuccess({ id: result.insertId, name, code, address, phone, status }, 'Clinic created successfully', 201);
  } catch (err) {
    console.error('Clinic POST error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('administration', 'edit');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  try {
    const body = await request.json();
    const id = parseInt(body.id, 10);
    if (!id) return apiError('Clinic ID is required', 400);

    const existing = await query(`SELECT * FROM branches WHERE id = ? LIMIT 1`, [id]);
    if (existing.length === 0) return apiError('Clinic not found', 404);

    const updates = [];
    const params = [];
    if (body.name !== undefined) {
      const cleanName = String(body.name || '').trim();
      if (cleanName.length < 2) return apiError('Clinic name must be at least 2 characters.', 400);
      updates.push('name = ?');
      params.push(cleanName.slice(0, 100));
    }
    if (body.code !== undefined) {
      const cleanCode = String(body.code || '').trim().toUpperCase();
      if (cleanCode.length < 2) return apiError('Clinic code must be at least 2 characters.', 400);
      updates.push('code = ?');
      params.push(cleanCode.slice(0, 20));
    }
    if (body.address !== undefined) {
      updates.push('address = ?');
      params.push(body.address ? String(body.address).trim().slice(0, 255) : null);
    }
    if (body.phone !== undefined) {
      updates.push('phone = ?');
      params.push(body.phone ? String(body.phone).trim().slice(0, 50) : null);
    }
    if (body.manager_user_id !== undefined) {
      updates.push('manager_user_id = ?');
      params.push(body.manager_user_id ? parseInt(body.manager_user_id, 10) : null);
    }
    if (body.manager_name !== undefined) {
      updates.push('manager_name = ?');
      params.push(body.manager_name ? String(body.manager_name).trim().slice(0, 120) : null);
    }
    if (body.config_json !== undefined) {
      updates.push('config_json = ?');
      params.push(body.config_json ? (typeof body.config_json === 'string' ? body.config_json : JSON.stringify(body.config_json)) : null);
    }
    if (body.status === 'active' || body.status === 'inactive') {
      updates.push('status = ?');
      params.push(body.status);
    }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE branches SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'CLINIC_UPDATED',
      module: 'administration',
      recordId: id,
      details: body,
    });

    return apiSuccess(null, 'Clinic updated successfully');
  } catch (err) {
    console.error('Clinic PATCH error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('administration', 'delete');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'), 10);
    if (!id) return apiError('Clinic ID is required', 400);

    const existing = await query(`SELECT * FROM branches WHERE id = ? LIMIT 1`, [id]);
    if (existing.length === 0) return apiError('Clinic not found', 404);
    if (String(existing[0].code || '').toUpperCase() === 'MAIN') {
      return apiError('Primary default clinic branch cannot be permanently deleted.', 409);
    }

    const [usage] = await query(`SELECT COUNT(*) AS cnt FROM users WHERE branch_id = ?`, [id]);
    const [empUsage] = await query(`SELECT COUNT(*) AS cnt FROM employees WHERE branch_id = ?`, [id]);
    const [docUsage] = await query(`SELECT COUNT(*) AS cnt FROM doctors WHERE branch_id = ?`, [id]);
    const [invUsage] = await query(`SELECT COUNT(*) AS cnt FROM invoices WHERE branch_id = ?`, [id]);
    if ((usage?.cnt || 0) > 0 || (empUsage?.cnt || 0) > 0 || (docUsage?.cnt || 0) > 0 || (invUsage?.cnt || 0) > 0) {
      return apiError(`Cannot delete clinic '${existing[0].name}' because it has linked staff or operational records. Deactivate it instead.`, 409);
    }

    await query(`DELETE FROM branches WHERE id = ?`, [id]);

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'CLINIC_DELETED',
      module: 'administration',
      recordId: id,
      details: { name: existing[0].name, code: existing[0].code },
    });

    return apiSuccess(null, 'Clinic permanently deleted');
  } catch (err) {
    console.error('Clinic DELETE error:', err);
    return apiError(err.message, err.status || 400);
  }
}
