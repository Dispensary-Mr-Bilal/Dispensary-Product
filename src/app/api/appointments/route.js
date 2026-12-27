// Module 03: Appointments & Scheduling API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { AppointmentSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { attachBenefitsToRows } from '@/lib/benefits';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('appointments', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date');
  const doctorId = searchParams.get('doctorId');
  const status = searchParams.get('status');
  const search = (searchParams.get('search') || '').trim();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND a.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (date) {
      whereClause += ` AND a.appointment_date = ?`;
      params.push(date);
    }
    if (doctorId) {
      whereClause += ` AND a.doctor_id = ?`;
      params.push(doctorId);
    }
    if (status) {
      whereClause += ` AND a.status = ?`;
      params.push(status);
    }
    if (search) {
      whereClause += ` AND (p.mrn LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR p.phone LIKE ? OR d.full_name LIKE ?)`;
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total
         FROM appointments a
         JOIN patients p ON a.patient_id = p.id
         JOIN doctors d ON a.doctor_id = d.id
         ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT a.*, 
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.phone as patient_phone,
             d.full_name as doctor_name, d.specialty, d.room_number, d.consultation_fee
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN doctors d ON a.doctor_id = d.id
      ${whereClause}
      ORDER BY a.appointment_date DESC, a.slot_time ASC, a.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const appointments = await query(sql, dataParams);
    const enrichedAppointments = await attachBenefitsToRows(query, appointments, 'patient_id');
    return apiSuccess(enrichedAppointments, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    console.error('Fetch appointments error:', err);
    return apiError('Failed to fetch appointments: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('appointments', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = AppointmentSchema.parse(body);
    const branchId = await resolveWriteBranchId(request, user, body.branch_id);

    // Conflict prevention check: Check if doctor already has an active appointment at this date & slot
    const conflictCheck = await query(
      `SELECT id, appointment_number FROM appointments 
       WHERE doctor_id = ? AND appointment_date = ? AND slot_time = ? AND status IN ('scheduled', 'confirmed') LIMIT 1`,
      [validated.doctor_id, validated.appointment_date, validated.slot_time]
    );

    if (conflictCheck.length > 0) {
      return apiError(
        `Doctor already has a booked appointment at ${validated.slot_time} on ${validated.appointment_date} (${conflictCheck[0].appointment_number}). Please choose another time slot.`,
        409
      );
    }

    const d = new Date();
    const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
    const [countRows] = await query(
      `SELECT COUNT(*) as count FROM appointments WHERE appointment_number LIKE ?`,
      [`APT-${ym}-%`]
    );
    const count = (countRows?.count || 0) + 1;
    const appointmentNumber = `APT-${ym}-${String(count).padStart(4, '0')}`;

    const result = await query(
      `INSERT INTO appointments (
        appointment_number, patient_id, doctor_id, branch_id, appointment_date, slot_time,
        booking_type, status, reason, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?)`,
      [
        appointmentNumber,
        validated.patient_id,
        validated.doctor_id,
        branchId,
        validated.appointment_date,
        validated.slot_time,
        validated.booking_type,
        validated.reason || null,
        user.id,
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'APPOINTMENT_CREATE',
      module: 'appointments',
      recordId: result.insertId,
      details: { appointmentNumber, date: validated.appointment_date, slot: validated.slot_time },
    });

    return apiSuccess(
      { id: result.insertId, appointmentNumber },
      'Appointment scheduled successfully',
      201
    );
  } catch (err) {
    console.error('Book appointment error:', err);
    return apiError(err.message, err.status || 400);
  }
}
