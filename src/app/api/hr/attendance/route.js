// Module 11: HR Attendance & Biometric Ingestion Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('hr', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE a.attendance_date = ?';
    const params = [date];
    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ' AND COALESCE(a.branch_id, e.branch_id) = ?';
      params.push(branchCtx.activeBranchId);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM attendance a JOIN employees e ON a.employee_id = e.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT a.*, e.employee_code, e.first_name, e.last_name, e.designation, e.department
      FROM attendance a
      JOIN employees e ON a.employee_id = e.id
      ${whereClause}
      ORDER BY a.clock_in ASC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const attendance = await query(sql, dataParams);
    return apiSuccess(attendance, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('hr', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { employee_id, attendance_date, clock_in, clock_out, status, verification_method, notes, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);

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
        employee_id, branch_id, attendance_date, clock_in, clock_out, total_hours, status, verification_method, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE 
        branch_id = VALUES(branch_id), clock_in = VALUES(clock_in), clock_out = VALUES(clock_out), total_hours = VALUES(total_hours),
        status = VALUES(status), verification_method = VALUES(verification_method), notes = VALUES(notes)`,
      [
        employee_id,
        targetBranchId,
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
    return apiError(err.message, err.status || 400);
  }
}
