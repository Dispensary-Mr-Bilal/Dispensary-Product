// Module 11: HR Attendance & Biometric Ingestion Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('hr', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0];

  try {
    const attendance = await query(
      `SELECT a.*, e.employee_code, e.first_name, e.last_name, e.designation, e.department
       FROM attendance a
       JOIN employees e ON a.employee_id = e.id
       WHERE a.attendance_date = ?
       ORDER BY a.clock_in ASC`,
      [date]
    );
    return apiSuccess(attendance);
  } catch (err) {
    return apiError(err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('hr', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { employee_id, attendance_date, clock_in, clock_out, status, verification_method, notes } = await request.json();

    if (!employee_id || !attendance_date) {
      return apiError('Employee ID and date are required', 400);
    }

    let totalHours = 0;
    if (clock_in && clock_out) {
      const start = new Date(`1970-01-01T${clock_in}`);
      const end = new Date(`1970-01-01T${clock_out}`);
      totalHours = Math.max(0, ((end - start) / (1000 * 60 * 60)).toFixed(2));
    }

    await query(
      `INSERT INTO attendance (
        employee_id, attendance_date, clock_in, clock_out, total_hours, status, verification_method, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE 
        clock_in = VALUES(clock_in), clock_out = VALUES(clock_out), total_hours = VALUES(total_hours),
        status = VALUES(status), verification_method = VALUES(verification_method), notes = VALUES(notes)`,
      [
        employee_id,
        attendance_date,
        clock_in || null,
        clock_out || null,
        totalHours,
        status || 'present',
        verification_method || 'biometric',
        notes || null,
      ]
    );

    return apiSuccess(null, 'Attendance logged successfully');
  } catch (err) {
    return apiError(err.message, 400);
  }
}
