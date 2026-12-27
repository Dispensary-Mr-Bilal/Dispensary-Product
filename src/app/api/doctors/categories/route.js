// Doctor Specialty Categories API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('doctors', 'view');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const status = (searchParams.get('status') || '').trim();

  try {
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (dc.name LIKE ? OR dc.code LIKE ? OR dc.description LIKE ?)';
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn);
    }
    if (status === 'active' || status === 'inactive') {
      where += ' AND dc.status = ?';
      params.push(status);
    }

    const rows = await query(
      `SELECT dc.*, COUNT(d.id) AS doctor_count
       FROM doctor_categories dc
       LEFT JOIN doctors d ON LOWER(TRIM(d.specialty)) = LOWER(TRIM(dc.name))
       ${where}
       GROUP BY dc.id
       ORDER BY dc.name ASC`,
      params
    );

    return apiSuccess(rows);
  } catch (err) {
    console.error('Doctor categories GET error:', err);
    return apiError('Failed to fetch doctor categories: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('doctors', 'create');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const code = body.code ? String(body.code).trim().toUpperCase().slice(0, 30) : null;
    const description = body.description ? String(body.description).trim().slice(0, 255) : null;
    const status = body.status === 'inactive' ? 'inactive' : 'active';

    if (name.length < 2) {
      return apiError('Category name must be at least 2 characters.', 400);
    }

    const existing = await query(`SELECT id FROM doctor_categories WHERE LOWER(TRIM(name)) = LOWER(?) LIMIT 1`, [name]);
    if (existing.length > 0) {
      return apiError(`Doctor category '${name}' already exists.`, 409);
    }

    const result = await query(
      `INSERT INTO doctor_categories (name, code, description, status) VALUES (?, ?, ?, ?)`,
      [name.slice(0, 100), code, description, status]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DOCTOR_CATEGORY_CREATED',
      module: 'doctors',
      recordId: result.insertId,
      details: { name, code, status },
    });

    return apiSuccess({ id: result.insertId, name, code, description, status }, 'Doctor category created successfully', 201);
  } catch (err) {
    console.error('Doctor category POST error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('doctors', 'edit');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  try {
    const body = await request.json();
    const id = parseInt(body.id, 10);
    if (!id) return apiError('Doctor category ID is required', 400);

    const existing = await query(`SELECT * FROM doctor_categories WHERE id = ? LIMIT 1`, [id]);
    if (existing.length === 0) return apiError('Doctor category not found', 404);

    const updates = [];
    const params = [];
    if (body.name !== undefined) {
      const cleanName = String(body.name || '').trim();
      if (cleanName.length < 2) return apiError('Category name must be at least 2 characters.', 400);
      updates.push('name = ?');
      params.push(cleanName.slice(0, 100));
    }
    if (body.code !== undefined) {
      updates.push('code = ?');
      params.push(body.code ? String(body.code).trim().toUpperCase().slice(0, 30) : null);
    }
    if (body.description !== undefined) {
      updates.push('description = ?');
      params.push(body.description ? String(body.description).trim().slice(0, 255) : null);
    }
    if (body.status === 'active' || body.status === 'inactive') {
      updates.push('status = ?');
      params.push(body.status);
    }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE doctor_categories SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DOCTOR_CATEGORY_UPDATED',
      module: 'doctors',
      recordId: id,
      details: body,
    });

    return apiSuccess(null, 'Doctor category updated successfully');
  } catch (err) {
    console.error('Doctor category PATCH error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('doctors', 'delete');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'), 10);
    if (!id) return apiError('Doctor category ID is required', 400);

    const rows = await query(`SELECT * FROM doctor_categories WHERE id = ? LIMIT 1`, [id]);
    if (rows.length === 0) return apiError('Doctor category not found', 404);

    const [usage] = await query(
      `SELECT COUNT(*) AS cnt FROM doctors WHERE LOWER(TRIM(specialty)) = LOWER(TRIM(?))`,
      [rows[0].name]
    );
    if ((usage?.cnt || 0) > 0) {
      return apiError(`Cannot delete category '${rows[0].name}' because ${usage.cnt} doctor record(s) use it. Deactivate it instead.`, 409);
    }

    await query(`DELETE FROM doctor_categories WHERE id = ?`, [id]);

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DOCTOR_CATEGORY_DELETED',
      module: 'doctors',
      recordId: id,
      details: { name: rows[0].name },
    });

    return apiSuccess(null, 'Doctor category permanently deleted');
  } catch (err) {
    console.error('Doctor category DELETE error:', err);
    return apiError(err.message, err.status || 400);
  }
}
