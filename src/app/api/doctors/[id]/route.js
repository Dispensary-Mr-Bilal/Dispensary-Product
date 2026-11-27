// Module 02: Single Doctor Update & Rosters Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole } from '@/lib/permissions-config';
import { apiSuccess, apiError } from '@/lib/security';
import { DoctorSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request, { params }) {
  const { authorized, user } = await authorize('doctors', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const doctorId = parseInt(id, 10);
  if (!doctorId) return apiError('Invalid doctor ID', 400);

  try {
    const rows = await query(`SELECT * FROM doctors WHERE id = ? LIMIT 1`, [doctorId]);
    if (rows.length === 0) return apiError('Doctor not found', 404);

    const doctor = rows[0];
    doctor.rosters = await query(
      `SELECT * FROM doctor_rosters WHERE doctor_id = ? ORDER BY FIELD(day_of_week, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')`,
      [doctorId]
    );

    return apiSuccess(doctor);
  } catch (err) {
    return apiError('Failed to fetch doctor: ' + err.message, 500);
  }
}

export async function PUT(request, { params }) {
  const { authorized, user } = await authorize('doctors', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const doctorId = parseInt(id, 10);
  if (!doctorId) return apiError('Invalid doctor ID', 400);

  try {
    const targetDoc = await query(`SELECT user_id FROM doctors WHERE id = ? LIMIT 1`, [doctorId]);
    if (!targetDoc || targetDoc.length === 0) return apiError('Doctor not found', 404);

    const normRole = normalizeRole(user.role);
    // Section 5: Doctor cannot edit unrelated doctor profiles
    if (normRole === 'Doctor' && targetDoc[0].user_id !== user.id) {
      return apiError('Access forbidden: Physicians cannot modify other doctor profiles', 403);
    }

    const body = await request.json();
    const validated = DoctorSchema.parse(body);

    await query(
      `UPDATE doctors SET
        full_name = ?, qualification = ?, department = ?, specialty = ?,
        consultation_fee = ?, room_number = ?, phone = ?, email = ?, is_active = ?
       WHERE id = ?`,
      [
        validated.full_name,
        validated.qualification,
        validated.department,
        validated.specialty,
        validated.consultation_fee,
        validated.room_number || null,
        validated.phone || null,
        validated.email || null,
        validated.is_active,
        doctorId,
      ]
    );

    // Update rosters if provided
    if (body.rosters && Array.isArray(body.rosters)) {
      await query(`DELETE FROM doctor_rosters WHERE doctor_id = ?`, [doctorId]);
      for (const r of body.rosters) {
        await query(
          `INSERT INTO doctor_rosters (doctor_id, day_of_week, start_time, end_time, max_patients, room_number, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [doctorId, r.day_of_week, r.start_time, r.end_time, r.max_patients || 30, r.room_number || validated.room_number, r.status || 'active']
        );
      }
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DOCTOR_UPDATE',
      module: 'doctors',
      recordId: doctorId,
    });

    return apiSuccess(null, 'Doctor details updated successfully');
  } catch (err) {
    return apiError(err.message, 400);
  }
}

export async function DELETE(request, { params }) {
  const { authorized, user } = await authorize('doctors', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const doctorId = parseInt(id, 10);
  if (!doctorId) return apiError('Invalid doctor ID', 400);

  try {
    await query(`UPDATE doctors SET is_active = 0 WHERE id = ?`, [doctorId]);
    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DOCTOR_DEACTIVATE',
      module: 'doctors',
      recordId: doctorId,
    });
    return apiSuccess(null, 'Doctor deactivated successfully');
  } catch (err) {
    return apiError('Failed to deactivate doctor: ' + err.message, 500);
  }
}
