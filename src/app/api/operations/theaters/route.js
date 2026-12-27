// Module 13: Operation Theaters API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('operations', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === '1';
    const theaters = await query(`
      SELECT ot.*,
             COUNT(tb.id) as total_bookings,
             SUM(CASE WHEN tb.status = 'scheduled' THEN 1 ELSE 0 END) as scheduled_count,
             SUM(CASE WHEN tb.status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_count
      FROM operation_theaters ot
      LEFT JOIN theater_bookings tb ON ot.id = tb.theater_id
      WHERE ${includeInactive ? '1=1' : 'ot.is_active = 1'}
      GROUP BY ot.id
      ORDER BY ot.theater_code ASC
    `);
    return apiSuccess(theaters);
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE' || err?.message?.includes("doesn't exist")) {
      return apiSuccess([]);
    }
    console.error('Fetch operation theaters error:', err);
    return apiError('Failed to fetch operation theaters: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('operations', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { theater_code, theater_name, department, floor, status } = body;

    if (!theater_code || !theater_name) {
      return apiError('Theater Code and Theater Name are required', 400);
    }

    const [existing] = await query('SELECT id FROM operation_theaters WHERE theater_code = ?', [theater_code.trim()]);
    if (existing) {
      return apiError(`Operation Theater code '${theater_code}' already exists`, 409);
    }

    const res = await query(
      `INSERT INTO operation_theaters (theater_code, theater_name, department, floor, status, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [
        theater_code.trim(),
        theater_name.trim(),
        department ? department.trim() : 'Surgery',
        floor ? floor.trim() : '2nd Floor',
        status || 'active'
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'THEATER_CREATED',
      module: 'operations',
      recordId: res.insertId,
      details: { theater_code, theater_name, department }
    });

    return apiSuccess({ id: res.insertId, theater_code }, 'Operation Theater created successfully', 201);
  } catch (err) {
    console.error('Create theater error:', err);
    return apiError('Failed to create operation theater: ' + err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('operations', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, theater_name, department, floor, status, is_active } = body;

    if (!id) return apiError('Theater ID is required', 400);

    const [ot] = await query('SELECT * FROM operation_theaters WHERE id = ?', [id]);
    if (!ot) return apiError('Operation Theater not found', 404);

    const updates = [];
    const params = [];

    if (theater_name !== undefined) { updates.push('theater_name = ?'); params.push(theater_name.trim()); }
    if (department !== undefined) { updates.push('department = ?'); params.push(department.trim()); }
    if (floor !== undefined) { updates.push('floor = ?'); params.push(floor.trim()); }
    if (status !== undefined) { updates.push('status = ?'); params.push(status); }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE operation_theaters SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'THEATER_UPDATED',
      module: 'operations',
      recordId: id,
      details: { updatedFields: updates }
    });

    return apiSuccess({ id }, 'Operation Theater updated successfully');
  } catch (err) {
    console.error('Update theater error:', err);
    return apiError('Failed to update operation theater: ' + err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('operations', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Theater ID is required', 400);

    const [theater] = await query('SELECT id, theater_code, theater_name FROM operation_theaters WHERE id = ?', [id]);
    if (!theater) return apiError('Operation theater not found', 404);

    const [activeBookings] = await query(
      'SELECT COUNT(*) as c FROM theater_bookings WHERE theater_id = ?',
      [id]
    );
    if (activeBookings && Number(activeBookings.c) > 0) {
      return apiError(`Cannot permanently delete operation theater "${theater.theater_name}". It has ${activeBookings.c} associated surgical booking record(s). Please deactivate instead to preserve medical records.`, 409);
    }

    const delRes = await query('DELETE FROM operation_theaters WHERE id = ?', [id]);
    if (delRes.affectedRows === 0) {
      return apiError('Operation theater record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'THEATER_DELETE_PERMANENT',
      module: 'operations',
      recordId: id
    });

    return apiSuccess({ id }, `Operation Theater "${theater.theater_name}" permanently deleted successfully.`);
  } catch (err) {
    console.error('Delete theater error:', err);
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete operation theater due to existing booking references. Deactivate it instead.', 409);
    }
    return apiError('Failed to delete operation theater: ' + err.message, err.status || 500);
  }
}
