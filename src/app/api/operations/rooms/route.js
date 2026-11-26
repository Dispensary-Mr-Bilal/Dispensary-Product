// Module 13: Inpatient Hospital Rooms API Route Handler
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
    const department = searchParams.get('department');
    const roomType = searchParams.get('type');

    let sql = `
      SELECT r.*,
             COUNT(b.id) as total_beds,
             SUM(CASE WHEN b.status = 'available' AND b.is_active = 1 THEN 1 ELSE 0 END) as available_beds,
             SUM(CASE WHEN b.status = 'occupied' AND b.is_active = 1 THEN 1 ELSE 0 END) as occupied_beds
      FROM rooms r
      LEFT JOIN beds b ON r.id = b.room_id AND b.is_active = 1
      WHERE r.is_active = 1
    `;
    const params = [];

    if (department) {
      sql += ' AND r.department = ?';
      params.push(department);
    }
    if (roomType) {
      sql += ' AND r.room_type = ?';
      params.push(roomType);
    }

    sql += ' GROUP BY r.id ORDER BY r.department ASC, r.room_number ASC';

    const rooms = await query(sql, params);
    return apiSuccess(rooms);
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE' || err?.message?.includes("doesn't exist")) {
      return apiSuccess([]);
    }
    console.error('Fetch rooms error:', err);
    return apiError('Failed to fetch rooms: ' + err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('operations', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { room_number, room_name, department, floor, room_type, charge_per_day, capacity } = body;

    if (!room_number || !room_name) {
      return apiError('Room number and room name are required', 400);
    }

    const [existing] = await query('SELECT id FROM rooms WHERE room_number = ?', [room_number.trim()]);
    if (existing) {
      return apiError(`Room number '${room_number}' already exists`, 409);
    }

    const res = await query(
      `INSERT INTO rooms (room_number, room_name, department, floor, room_type, charge_per_day, capacity, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        room_number.trim(),
        room_name.trim(),
        department ? department.trim() : 'General Ward',
        floor ? floor.trim() : 'Ground Floor',
        room_type || 'general',
        parseFloat(charge_per_day || 0),
        parseInt(capacity || 1, 10)
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ROOM_CREATED',
      module: 'operations',
      recordId: res.insertId,
      details: { room_number, room_name, department, room_type, charge_per_day }
    });

    return apiSuccess({ id: res.insertId, room_number }, 'Room created successfully', 201);
  } catch (err) {
    console.error('Create room error:', err);
    return apiError('Failed to create room: ' + err.message, 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('operations', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, room_name, department, floor, room_type, charge_per_day, capacity, is_active } = body;

    if (!id) return apiError('Room ID is required', 400);

    const [room] = await query('SELECT * FROM rooms WHERE id = ?', [id]);
    if (!room) return apiError('Room not found', 404);

    const updates = [];
    const params = [];

    if (room_name !== undefined) { updates.push('room_name = ?'); params.push(room_name.trim()); }
    if (department !== undefined) { updates.push('department = ?'); params.push(department.trim()); }
    if (floor !== undefined) { updates.push('floor = ?'); params.push(floor.trim()); }
    if (room_type !== undefined) { updates.push('room_type = ?'); params.push(room_type); }
    if (charge_per_day !== undefined) { updates.push('charge_per_day = ?'); params.push(parseFloat(charge_per_day)); }
    if (capacity !== undefined) { updates.push('capacity = ?'); params.push(parseInt(capacity, 10)); }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE rooms SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ROOM_UPDATED',
      module: 'operations',
      recordId: id,
      details: { updatedFields: updates }
    });

    return apiSuccess({ id }, 'Room updated successfully');
  } catch (err) {
    console.error('Update room error:', err);
    return apiError('Failed to update room: ' + err.message, 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('operations', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Room ID is required', 400);

    const [room] = await query('SELECT * FROM rooms WHERE id = ?', [id]);
    if (!room) return apiError('Room not found', 404);

    // Prevent deactivation if occupied beds exist
    const [occupied] = await query('SELECT COUNT(*) as c FROM beds WHERE room_id = ? AND status = "occupied" AND is_active = 1', [id]);
    if (occupied && occupied[0].c > 0) {
      return apiError(`Cannot deactivate room. It currently has ${occupied[0].c} occupied bed(s).`, 400);
    }

    await query('UPDATE rooms SET is_active = 0 WHERE id = ?', [id]);

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ROOM_DEACTIVATED',
      module: 'operations',
      recordId: id,
      details: { room_number: room.room_number }
    });

    return apiSuccess(null, 'Room deactivated successfully');
  } catch (err) {
    console.error('Delete room error:', err);
    return apiError('Failed to delete room: ' + err.message, 400);
  }
}
