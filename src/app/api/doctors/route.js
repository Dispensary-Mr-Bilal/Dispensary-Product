// Module 02: Doctors API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { DoctorSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('doctors', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const department = searchParams.get('department');
  const specialty = searchParams.get('specialty');
  const dateFrom = (searchParams.get('dateFrom') || '').trim();
  const dateTo = (searchParams.get('dateTo') || '').trim();
  const search = searchParams.get('search') || '';

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let sql = `
      SELECT d.*, b.name AS branch_name, b.code AS branch_code,
             COUNT(DISTINCT c.id) as total_consultations,
             COUNT(DISTINCT a.id) as total_appointments
      FROM doctors d
      LEFT JOIN branches b ON d.branch_id = b.id
      LEFT JOIN consultations c ON d.id = c.doctor_id
      LEFT JOIN appointments a ON d.id = a.doctor_id
      WHERE 1=1
    `;
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      sql += ` AND d.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (department) {
      sql += ` AND d.department = ?`;
      params.push(department);
    }
    if (specialty) {
      sql += ` AND d.specialty = ?`;
      params.push(specialty);
    }
    if (dateFrom) {
      sql += ` AND DATE(d.created_at) >= ?`;
      params.push(dateFrom);
    }
    if (dateTo) {
      sql += ` AND DATE(d.created_at) <= ?`;
      params.push(dateTo);
    }
    if (search) {
      sql += ` AND (d.full_name LIKE ? OR d.specialty LIKE ? OR d.doctor_code LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ` GROUP BY d.id ORDER BY d.id ASC`;

    const doctors = await query(sql, params);

    // Fetch rosters for each doctor
    for (const doc of doctors) {
      doc.rosters = await query(
        `SELECT id, day_of_week, start_time, end_time, max_patients, room_number, status
         FROM doctor_rosters WHERE doctor_id = ? ORDER BY FIELD(day_of_week, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')`,
        [doc.id]
      );
    }

    return apiSuccess(doctors);
  } catch (err) {
    console.error('Fetch doctors error:', err);
    return apiError('Failed to fetch doctors: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('doctors', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = DoctorSchema.parse(body);
    const branchId = await resolveWriteBranchId(request, user, body.branch_id);

    const [countRows] = await query(`SELECT COUNT(*) as count FROM doctors`);
    const count = (countRows?.count || 0) + 1;
    const doctorCode = `DOC-${String(count).padStart(3, '0')}`;

    const result = await query(
      `INSERT INTO doctors (
        doctor_code, branch_id, full_name, qualification, department, specialty,
        consultation_fee, room_number, phone, email, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        doctorCode,
        branchId,
        validated.full_name,
        validated.qualification,
        validated.department,
        validated.specialty,
        validated.consultation_fee,
        validated.room_number || null,
        validated.phone || null,
        validated.email || null,
        validated.is_active,
      ]
    );

    const doctorId = result.insertId;

    // Seed default weekly roster (Monday - Friday 09:00 to 17:00) if requested or provided
    if (body.rosters && Array.isArray(body.rosters)) {
      for (const r of body.rosters) {
        await query(
          `INSERT INTO doctor_rosters (doctor_id, day_of_week, start_time, end_time, max_patients, room_number, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [doctorId, r.day_of_week, r.start_time, r.end_time, r.max_patients || 30, r.room_number || validated.room_number, r.status || 'active']
        );
      }
    } else {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      for (const day of days) {
        await query(
          `INSERT INTO doctor_rosters (doctor_id, day_of_week, start_time, end_time, max_patients, room_number, status)
           VALUES (?, ?, '09:00:00', '17:00:00', 30, ?, 'active')`,
          [doctorId, day, validated.room_number || 'Room 1']
        );
      }
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'DOCTOR_CREATE',
      module: 'doctors',
      recordId: doctorId,
      details: { doctorCode, name: validated.full_name, specialty: validated.specialty },
    });

    return apiSuccess({ id: doctorId, doctorCode }, 'Doctor created successfully', 201);
  } catch (err) {
    console.error('Create doctor error:', err);
    return apiError(err.message, err.status || 400);
  }
}
