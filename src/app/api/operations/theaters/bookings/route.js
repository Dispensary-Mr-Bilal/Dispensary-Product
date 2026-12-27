// Module 13: Operation Theater Bookings API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('operations', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const theaterId = searchParams.get('theaterId');
    const status = searchParams.get('status');
    const search = (searchParams.get('search') || '').trim();
    const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (theaterId) {
      whereClause += ' AND tb.theater_id = ?';
      params.push(theaterId);
    }
    if (status) {
      whereClause += ' AND tb.status = ?';
      params.push(status);
    }
    if (search) {
      whereClause += ' AND (tb.booking_number LIKE ? OR p.mrn LIKE ? OR CONCAT(p.first_name, \' \', p.last_name) LIKE ? OR ot.theater_name LIKE ? OR d.full_name LIKE ?)';
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM theater_bookings tb JOIN operation_theaters ot ON tb.theater_id = ot.id JOIN patients p ON tb.patient_id = p.id JOIN doctors d ON tb.doctor_id = d.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT tb.*,
             ot.theater_code, ot.theater_name, ot.department as theater_dept, ot.floor as theater_floor,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.phone as patient_phone,
             d.full_name as surgeon_name, d.specialization as surgeon_spec
      FROM theater_bookings tb
      JOIN operation_theaters ot ON tb.theater_id = ot.id
      JOIN patients p ON tb.patient_id = p.id
      JOIN doctors d ON tb.doctor_id = d.id
      ${whereClause}
      ORDER BY tb.scheduled_start DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ' LIMIT ? OFFSET ?';
      dataParams.push(limit, offset);
    }

    const bookings = await query(sql, dataParams);
    return apiSuccess(bookings, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE' || err?.message?.includes("doesn't exist")) {
      return apiSuccess([]);
    }
    console.error('Fetch theater bookings error:', err);
    return apiError('Failed to fetch theater bookings: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('operations', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { theater_id, patient_id, doctor_id, procedure_name, scheduled_start, scheduled_end, notes } = body;

    if (!theater_id || !patient_id || !doctor_id || !procedure_name || !scheduled_start || !scheduled_end) {
      return apiError('Theater, Patient, Surgeon, Procedure Name, Start Time and End Time are required', 400);
    }

    const start = new Date(scheduled_start);
    const end = new Date(scheduled_end);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return apiError('Invalid start or end date format', 400);
    }

    if (end <= start) {
      return apiError('Scheduled end time must be after scheduled start time', 400);
    }

    // Verify theater exists and is active
    const [theater] = await query('SELECT * FROM operation_theaters WHERE id = ? AND is_active = 1', [theater_id]);
    if (!theater) return apiError('Target operation theater not found or inactive', 404);

    // Overlap Prevention: Check if this theater has any conflicting bookings in scheduled or in_progress status
    const overlapping = await query(
      `SELECT id, booking_number, procedure_name, scheduled_start, scheduled_end
       FROM theater_bookings
       WHERE theater_id = ?
         AND status IN ('scheduled', 'in_progress')
         AND scheduled_start < ?
         AND scheduled_end > ?
       LIMIT 1`,
      [theater_id, end, start]
    );

    if (overlapping && overlapping.length > 0) {
      const conflict = overlapping[0];
      return apiError(
        `Operation Theater schedule conflict! Theater '${theater.theater_name}' is already reserved for '${conflict.procedure_name}' (${conflict.booking_number}) between ${new Date(conflict.scheduled_start).toLocaleString()} and ${new Date(conflict.scheduled_end).toLocaleString()}.`,
        409
      );
    }

    // Generate sequential booking number: OTB-YYYYMM-XXXX
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const countRows = await query(
      'SELECT COUNT(*) as cnt FROM theater_bookings WHERE booking_number LIKE ?',
      [`OTB-${ym}-%`]
    );
    const count = Number(countRows[0]?.cnt || 0) + 1;
    const bookingNumber = `OTB-${ym}-${String(count).padStart(4, '0')}`;

    const res = await query(
      `INSERT INTO theater_bookings (
        booking_number, theater_id, patient_id, doctor_id, procedure_name,
        scheduled_start, scheduled_end, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)`,
      [
        bookingNumber,
        theater_id,
        patient_id,
        doctor_id,
        procedure_name.trim(),
        start,
        end,
        notes ? notes.trim() : null
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'THEATER_BOOKING_SCHEDULED',
      module: 'operations',
      recordId: res.insertId,
      details: { bookingNumber, theater_id, patient_id, procedure_name, scheduled_start, scheduled_end }
    });

    return apiSuccess({ id: res.insertId, bookingNumber }, 'Theater booking scheduled successfully', 201);
  } catch (err) {
    console.error('Create theater booking error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('operations', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, status, notes } = body;

    if (!id) return apiError('Booking ID is required', 400);

    const [booking] = await query('SELECT * FROM theater_bookings WHERE id = ?', [id]);
    if (!booking) return apiError('Theater booking not found', 404);

    const validStatuses = ['scheduled', 'in_progress', 'completed', 'cancelled'];
    if (status && !validStatuses.includes(status)) {
      return apiError(`Invalid status '${status}'. Permitted: ${validStatuses.join(', ')}`, 400);
    }

    const updates = [];
    const params = [];

    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
      if (status === 'in_progress' && !booking.actual_start) {
        updates.push('actual_start = NOW()');
      } else if ((status === 'completed' || status === 'cancelled') && !booking.actual_end) {
        updates.push('actual_end = NOW()');
      }
    }
    if (notes !== undefined) {
      updates.push('notes = ?');
      params.push(notes ? notes.trim() : null);
    }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE theater_bookings SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'THEATER_BOOKING_UPDATED',
      module: 'operations',
      recordId: id,
      details: { newStatus: status }
    });

    return apiSuccess({ id, status }, 'Booking status updated successfully');
  } catch (err) {
    console.error('Update theater booking error:', err);
    return apiError(err.message, err.status || 400);
  }
}
