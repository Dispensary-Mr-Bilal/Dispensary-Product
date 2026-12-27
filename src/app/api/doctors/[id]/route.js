// Module 02: Single Doctor Update, Rosters & Permanent Deletion Route Handler
import { query, pool } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole } from '@/lib/permissions-config';
import { apiSuccess, apiError } from '@/lib/security';
import { DoctorSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';
import { getUserBranchScope, assertRecordBranchAccess } from '@/lib/branch';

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
    assertRecordBranchAccess(await getUserBranchScope(user), doctor.branch_id);
    doctor.rosters = await query(
      `SELECT * FROM doctor_rosters WHERE doctor_id = ? ORDER BY FIELD(day_of_week, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')`,
      [doctorId]
    );

    return apiSuccess(doctor);
  } catch (err) {
    return apiError('Failed to fetch doctor: ' + err.message, err.status || 500);
  }
}

export async function PUT(request, { params }) {
  const { authorized, user } = await authorize('doctors', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const doctorId = parseInt(id, 10);
  if (!doctorId) return apiError('Invalid doctor ID', 400);

  try {
    const targetDoc = await query(`SELECT id, user_id, branch_id, full_name, is_active FROM doctors WHERE id = ? LIMIT 1`, [doctorId]);
    if (!targetDoc || targetDoc.length === 0) return apiError('Doctor not found', 404);
    assertRecordBranchAccess(await getUserBranchScope(user), targetDoc[0].branch_id);

    const normRole = normalizeRole(user.role);
    // Physician self-profile check
    if (normRole === 'Doctor' && targetDoc[0].user_id && targetDoc[0].user_id !== user.id) {
      return apiError('Access forbidden: Physicians cannot modify other doctor profiles', 403);
    }

    const body = await request.json();
    const validated = DoctorSchema.parse(body);

    const prevActive = targetDoc[0].is_active;
    const newActive = validated.is_active;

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
        newActive,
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

    // Determine audit action: profile update or status toggle
    const auditAction = prevActive !== newActive
      ? (newActive === 1 ? 'DOCTOR_ACTIVATE' : 'DOCTOR_DEACTIVATE')
      : 'DOCTOR_UPDATE';

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: auditAction,
      module: 'doctors',
      recordId: doctorId,
      details: {
        name: validated.full_name,
        is_active: newActive,
        previous_status: prevActive,
      },
    });

    return apiSuccess(null, prevActive !== newActive
      ? `Doctor status updated to ${newActive === 1 ? 'Active' : 'Inactive'}`
      : 'Doctor profile updated successfully'
    );
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request, { params }) {
  const { authorized, user } = await authorize('doctors', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const normRole = normalizeRole(user.role);
  if (!['SuperAdmin', 'Admin'].includes(normRole)) {
    return apiError('Access forbidden: Only System Administrators can permanently delete doctors', 403);
  }

  const { id } = await params;
  const doctorId = parseInt(id, 10);
  if (!doctorId) return apiError('Invalid doctor ID', 400);

  let connection = null;
  try {
    // 1. Fetch target doctor
    const docRows = await query(`SELECT id, branch_id, full_name, doctor_code FROM doctors WHERE id = ? LIMIT 1`, [doctorId]);
    if (!docRows || docRows.length === 0) return apiError('Doctor not found', 404);
    const doctor = docRows[0];
    assertRecordBranchAccess(await getUserBranchScope(user), doctor.branch_id);

    // 2. Comprehensive relational dependency checks
    const dependencyChecks = [
      { name: 'Appointments', sql: `SELECT COUNT(*) as cnt FROM appointments WHERE doctor_id = ?` },
      { name: 'Consultations', sql: `SELECT COUNT(*) as cnt FROM consultations WHERE doctor_id = ?` },
      { name: 'Prescriptions', sql: `SELECT COUNT(*) as cnt FROM prescriptions WHERE doctor_id = ?` },
      { name: 'Laboratory Orders', sql: `SELECT COUNT(*) as cnt FROM lab_orders WHERE doctor_id = ?` },
      { name: 'Inpatient Admissions', sql: `SELECT COUNT(*) as cnt FROM patient_admissions WHERE doctor_id = ?` },
      { name: 'Queue Entries', sql: `SELECT COUNT(*) as cnt FROM queues WHERE doctor_id = ?` },
      { name: 'Service Requests', sql: `SELECT COUNT(*) as cnt FROM service_requests WHERE doctor_id = ?` },
      { name: 'Theater Bookings', sql: `SELECT COUNT(*) as cnt FROM theater_bookings WHERE doctor_id = ?` },
    ];

    const activeDependencies = [];
    for (const check of dependencyChecks) {
      try {
        const res = await query(check.sql, [doctorId]);
        const count = Number(res[0]?.cnt || 0);
        if (count > 0) {
          activeDependencies.push(`${check.name} (${count})`);
        }
      } catch (checkErr) {
        // If table doesn't exist in schema, ignore
      }
    }

    // 3. Reject permanent deletion if dependencies exist (HTTP 409 Conflict)
    if (activeDependencies.length > 0) {
      return apiError(
        `Cannot permanently delete doctor "${doctor.full_name}" (${doctor.doctor_code}). ` +
        `This specialist has active operational/clinical records: ${activeDependencies.join(', ')}. ` +
        `To retain healthcare and audit history, please deactivate this doctor instead.`,
        409
      );
    }

    // 4. Execute transactional hard delete for unreferenced doctor
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Remove subordinate doctor rosters first
    await connection.query(`DELETE FROM doctor_rosters WHERE doctor_id = ?`, [doctorId]);

    // Physically delete doctor record
    const [delResult] = await connection.query(`DELETE FROM doctors WHERE id = ?`, [doctorId]);

    if (delResult.affectedRows === 0) {
      await connection.rollback();
      return apiError('Doctor record could not be deleted', 404);
    }

    // Record audit event
    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DOCTOR_DELETE_PERMANENT',
      module: 'doctors',
      recordId: doctorId,
      details: {
        doctor_code: doctor.doctor_code,
        full_name: doctor.full_name,
        reason: 'Permanent deletion of unreferenced doctor record by authorized administrator',
      },
    });

    await connection.commit();

    return apiSuccess(
      { id: doctorId, doctor_code: doctor.doctor_code },
      `Doctor "${doctor.full_name}" permanently deleted successfully.`
    );
  } catch (err) {
    if (connection) {
      try { await connection.rollback(); } catch {}
    }
    console.error('Doctor permanent delete error:', err);
    return apiError('Failed to delete doctor: ' + err.message, err.status || 500);
  } finally {
    if (connection) connection.release();
  }
}
