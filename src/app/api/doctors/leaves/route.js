// Module 02: Doctor Leave & Availability API
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('doctors', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const doctorId = searchParams.get('doctor_id');

    let sql = `
      SELECT dr.*, d.full_name as doctor_name, d.specialty, d.department
      FROM doctor_rosters dr
      JOIN doctors d ON dr.doctor_id = d.id
      WHERE 1=1
    `;
    const params = [];

    if (doctorId) {
      sql += ' AND dr.doctor_id = ?';
      params.push(doctorId);
    }

    sql += " ORDER BY dr.doctor_id ASC, FIELD(dr.day_of_week, 'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')";

    const rosters = await query(sql, params);
    return apiSuccess(rosters);
  } catch (err) {
    console.error('Fetch doctor schedules error:', err);
    return apiError('Failed to fetch doctor schedules: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('doctors', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { doctor_id, day_of_week, status } = body; // status: 'active' or 'off'

    if (!doctor_id || !day_of_week || !status) {
      return apiError('doctor_id, day_of_week, and status (active/off) are required', 400);
    }

    const [doc] = await query('SELECT id, full_name FROM doctors WHERE id = ?', [doctor_id]);
    if (!doc) return apiError('Doctor not found', 404);

    await query(
      `UPDATE doctor_rosters SET status = ? WHERE doctor_id = ? AND day_of_week = ?`,
      [status, doctor_id, day_of_week]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DOCTOR_AVAILABILITY_CHANGE',
      module: 'doctors',
      recordId: doctor_id,
      details: { doctor_id, day_of_week, status }
    });

    return apiSuccess({ doctor_id, day_of_week, status }, `Doctor roster status updated to ${status}`);
  } catch (err) {
    console.error('Update doctor roster error:', err);
    return apiError('Failed to update doctor roster: ' + err.message, err.status || 500);
  }
}
