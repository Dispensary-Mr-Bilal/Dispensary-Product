// Module 11: HR Leaves Management API
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('hr', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    const { searchParams } = new URL(request.url);
    const employeeId = searchParams.get('employee_id');
    const status = searchParams.get('status');

    let sql = `
      SELECT l.*, 
             e.employee_code, e.first_name, e.last_name, e.department, e.designation,
             u.username as approved_by_name
      FROM leaves l
      JOIN employees e ON l.employee_id = e.id
      LEFT JOIN users u ON l.approved_by = u.id
      WHERE 1=1
    `;
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      sql += ' AND COALESCE(l.branch_id, e.branch_id) = ?';
      params.push(branchCtx.activeBranchId);
    }

    if (employeeId) {
      sql += ' AND l.employee_id = ?';
      params.push(employeeId);
    }
    if (status) {
      sql += ' AND l.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY l.id DESC';

    const leaves = await query(sql, params);
    return apiSuccess(leaves);
  } catch (err) {
    console.error('Fetch leaves error:', err);
    return apiError('Failed to fetch leaves: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('hr', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { employee_id, leave_type, start_date, end_date, reason, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);

    if (!employee_id || !leave_type || !start_date || !end_date || !reason) {
      return apiError('employee_id, leave_type, start_date, end_date, and reason are required', 400);
    }

    // Validate employee exists
    const [emp] = await query('SELECT id, first_name, last_name, branch_id FROM employees WHERE id = ?', [employee_id]);
    if (!emp) return apiError('Employee not found', 404);

    const result = await query(
      `INSERT INTO leaves (employee_id, branch_id, leave_type, start_date, end_date, reason, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', NOW())`,
      [employee_id, emp.branch_id || targetBranchId, leave_type, start_date, end_date, reason]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'LEAVE_REQUESTED',
      module: 'hr',
      recordId: result.insertId,
      details: { employee_id, leave_type, start_date, end_date }
    });

    return apiSuccess({ id: result.insertId }, 'Leave request created successfully', 201);
  } catch (err) {
    console.error('Create leave error:', err);
    return apiError('Failed to create leave: ' + err.message, err.status || 500);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('hr', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { leave_id, status } = body; // 'approved' or 'rejected'

    if (!leave_id || !['approved', 'rejected'].includes(status)) {
      return apiError('Valid leave_id and status (approved/rejected) required', 400);
    }

    const [leave] = await query('SELECT * FROM leaves WHERE id = ?', [leave_id]);
    if (!leave) return apiError('Leave record not found', 404);

    await query(
      `UPDATE leaves SET status = ?, approved_by = ? WHERE id = ?`,
      [status, user.id, leave_id]
    );

    if (status === 'approved') {
      await query(`UPDATE employees SET status = 'on_leave' WHERE id = ?`, [leave.employee_id]);
    } else if (status === 'rejected') {
      await query(`UPDATE employees SET status = 'active' WHERE id = ?`, [leave.employee_id]);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: `LEAVE_${status.toUpperCase()}`,
      module: 'hr',
      recordId: leave_id,
      details: { status, approved_by: user.id }
    });

    return apiSuccess({ id: leave_id, status }, `Leave request ${status}`);
  } catch (err) {
    console.error('Update leave error:', err);
    return apiError('Failed to update leave: ' + err.message, err.status || 500);
  }
}
