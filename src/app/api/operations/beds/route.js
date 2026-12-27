// Module 13: Hospital Beds API Route Handler
import { query, withTransaction } from '@/lib/db';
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
    const roomId = searchParams.get('roomId');
    const status = searchParams.get('status');
    const includeInactive = searchParams.get('includeInactive') === '1';

    let sql = `
      SELECT b.*,
             r.room_number, r.room_name, r.department, r.floor, r.room_type, r.charge_per_day as room_charge
      FROM beds b
      JOIN rooms r ON b.room_id = r.id
      WHERE ${includeInactive ? '1=1' : 'b.is_active = 1'}
    `;
    const params = [];

    if (roomId) {
      sql += ' AND b.room_id = ?';
      params.push(roomId);
    }
    if (status) {
      sql += ' AND b.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY r.room_number ASC, b.bed_number ASC';

    const beds = await query(sql, params);
    return apiSuccess(beds);
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE' || err?.message?.includes("doesn't exist")) {
      return apiSuccess([]);
    }
    console.error('Fetch beds error:', err);
    return apiError('Failed to fetch beds: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('operations', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { room_id, bed_number, bed_type, daily_charge, status } = body;

    if (!room_id || !bed_number) {
      return apiError('Room ID and Bed Number are required', 400);
    }

    const created = await withTransaction(async (conn) => {
      // Lock room row so concurrent bed creations cannot exceed room.capacity
      const [roomRows] = await conn.query('SELECT * FROM rooms WHERE id = ? AND is_active = 1 FOR UPDATE', [room_id]);
      const room = roomRows[0];
      if (!room) {
        const err = new Error('Target room not found or inactive');
        err.statusCode = 404;
        throw err;
      }

      const [existingBeds] = await conn.query(
        'SELECT id FROM beds WHERE room_id = ? AND bed_number = ? AND is_active = 1 FOR UPDATE',
        [room_id, bed_number.trim()]
      );
      if (existingBeds.length > 0) {
        const err = new Error(`Bed '${bed_number}' already exists in Room '${room.room_number}'`);
        err.statusCode = 409;
        throw err;
      }

      const [countRows] = await conn.query('SELECT COUNT(*) as c FROM beds WHERE room_id = ? AND is_active = 1', [room_id]);
      const currentCount = Number(countRows[0]?.c || 0);
      if (currentCount >= Number(room.capacity || 0)) {
        const err = new Error(`Room capacity reached (${room.capacity} beds maximum). Increase room capacity first.`);
        err.statusCode = 400;
        throw err;
      }

      const [res] = await conn.query(
        `INSERT INTO beds (room_id, bed_number, bed_type, daily_charge, status, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`,
        [
          room_id,
          bed_number.trim(),
          bed_type || 'standard',
          parseFloat(daily_charge || 0),
          status || 'available'
        ]
      );
      return { id: res.insertId, bed_number: bed_number.trim() };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'BED_CREATED',
      module: 'operations',
      recordId: created.id,
      details: { room_id, bed_number: created.bed_number, bed_type, daily_charge }
    });

    return apiSuccess(created, 'Bed created successfully', 201);
  } catch (err) {
    console.error('Create bed error:', err);
    return apiError('Failed to create bed: ' + err.message, err.statusCode || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('operations', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, bed_type, daily_charge, status, is_active } = body;

    if (!id) return apiError('Bed ID is required', 400);

    const [bed] = await query('SELECT * FROM beds WHERE id = ?', [id]);
    if (!bed) return apiError('Bed not found', 404);

    const updates = [];
    const params = [];

    if (bed_type !== undefined) { updates.push('bed_type = ?'); params.push(bed_type); }
    if (daily_charge !== undefined) { updates.push('daily_charge = ?'); params.push(parseFloat(daily_charge)); }
    if (status !== undefined) {
      // Prevent manual override to available if patient is still admitted
      if (status === 'available' && bed.status === 'occupied') {
        const [activeAdm] = await query('SELECT id FROM patient_admissions WHERE bed_id = ? AND status = "admitted"', [id]);
        if (activeAdm) {
          return apiError('Cannot mark bed as available while a patient is actively admitted to it. Discharge patient first.', 400);
        }
      }
      updates.push('status = ?');
      params.push(status);
    }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE beds SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'BED_UPDATED',
      module: 'operations',
      recordId: id,
      details: { updatedFields: updates }
    });

    return apiSuccess({ id }, 'Bed updated successfully');
  } catch (err) {
    console.error('Update bed error:', err);
    return apiError('Failed to update bed: ' + err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('operations', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Bed ID is required', 400);

    const [bed] = await query('SELECT * FROM beds WHERE id = ?', [id]);
    if (!bed) return apiError('Bed not found', 404);

    if (bed.status === 'occupied') {
      return apiError('Cannot delete bed while actively occupied by an admitted patient', 409);
    }

    try {
      const [adm] = await query('SELECT COUNT(*) as cnt FROM patient_admissions WHERE bed_id = ?', [id]);
      if (adm && adm.cnt > 0) {
        return apiError(`Cannot permanently delete bed ${bed.bed_number}. It is referenced in ${adm.cnt} historical patient admission(s). Please deactivate instead.`, 409);
      }
    } catch {}

    const delRes = await query('DELETE FROM beds WHERE id = ?', [id]);
    if (delRes.affectedRows === 0) {
      return apiError('Bed record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'BED_DELETE_PERMANENT',
      module: 'operations',
      recordId: id,
      details: { bed_number: bed.bed_number, room_id: bed.room_id }
    });

    return apiSuccess({ id, bed_number: bed.bed_number }, `Hospital bed "${bed.bed_number}" permanently deleted successfully.`);
  } catch (err) {
    console.error('Delete bed error:', err);
    return apiError('Failed to delete bed: ' + err.message, err.status || 500);
  }
}
