// Module 03: Appointment Status Update & Reschedule Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function PATCH(request, { params }) {
  const { authorized, user } = await authorize('appointments', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const appointmentId = parseInt(id, 10);
  if (!appointmentId) return apiError('Invalid appointment ID', 400);

  try {
    const { status, cancellation_reason, appointment_date, slot_time } = await request.json();

    const [existing] = await query(`SELECT * FROM appointments WHERE id = ? LIMIT 1`, [appointmentId]);
    if (!existing) return apiError('Appointment not found', 404);

    // Rescheduling check
    if (appointment_date && slot_time) {
      const conflictCheck = await query(
        `SELECT id FROM appointments 
         WHERE doctor_id = ? AND appointment_date = ? AND slot_time = ? AND id != ? AND status IN ('scheduled', 'confirmed') LIMIT 1`,
        [existing.doctor_id, appointment_date, slot_time, appointmentId]
      );
      if (conflictCheck.length > 0) {
        return apiError('The requested new slot is already booked for this doctor.', 409);
      }
      await query(
        `UPDATE appointments SET appointment_date = ?, slot_time = ? WHERE id = ?`,
        [appointment_date, slot_time, appointmentId]
      );
    }

    if (status) {
      await query(
        `UPDATE appointments SET status = ?, cancellation_reason = ? WHERE id = ?`,
        [status, cancellation_reason || null, appointmentId]
      );
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'APPOINTMENT_UPDATE',
      module: 'appointments',
      recordId: appointmentId,
      details: { status, date: appointment_date, slot: slot_time },
    });

    return apiSuccess(null, 'Appointment updated successfully');
  } catch (err) {
    return apiError(err.message, 400);
  }
}
