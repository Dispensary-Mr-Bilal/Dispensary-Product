// Module 11: HR Employees API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { EmployeeSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('hr', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const department = searchParams.get('department');
  const status = searchParams.get('status');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (department) {
      whereClause += ` AND department = ?`;
      params.push(department);
    }
    if (status) {
      whereClause += ` AND status = ?`;
      params.push(status);
    }
    if (search) {
      whereClause += ` AND (employee_code LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR phone LIKE ? OR designation LIKE ?)`;
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM employees ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `SELECT * FROM employees ${whereClause} ORDER BY id ASC`;
    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const employees = await query(sql, dataParams);
    return apiSuccess(employees, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('hr', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = EmployeeSchema.parse(body);

    const [countRows] = await query(`SELECT COUNT(*) as count FROM employees`);
    const count = (countRows?.count || 0) + 1;
    const employeeCode = `EMP-${String(count).padStart(3, '0')}`;

    const result = await query(
      `INSERT INTO employees (
        employee_code, first_name, last_name, designation, department,
        hire_date, basic_salary, phone, email, cnic, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        employeeCode,
        validated.first_name,
        validated.last_name,
        validated.designation,
        validated.department,
        validated.hire_date,
        validated.basic_salary,
        validated.phone,
        validated.email || null,
        validated.cnic || null,
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'EMPLOYEE_CREATE',
      module: 'hr',
      recordId: result.insertId,
      details: { employeeCode, name: `${validated.first_name} ${validated.last_name}` },
    });

    return apiSuccess({ id: result.insertId, employeeCode }, 'Employee onboarded successfully', 201);
  } catch (err) {
    return apiError(err.message, 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('hr', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, first_name, last_name, designation, department, hire_date, basic_salary, phone, email, cnic, status } = body;

    if (!id) return apiError('Employee ID is required', 400);

    const [existing] = await query(`SELECT * FROM employees WHERE id = ?`, [id]);
    if (!existing) return apiError('Employee not found', 404);

    const updates = [];
    const params = [];

    if (first_name !== undefined) { updates.push('first_name = ?'); params.push(first_name.trim()); }
    if (last_name !== undefined) { updates.push('last_name = ?'); params.push(last_name.trim()); }
    if (designation !== undefined) { updates.push('designation = ?'); params.push(designation.trim()); }
    if (department !== undefined) { updates.push('department = ?'); params.push(department.trim()); }
    if (hire_date !== undefined) { updates.push('hire_date = ?'); params.push(hire_date); }
    if (basic_salary !== undefined) { updates.push('basic_salary = ?'); params.push(parseFloat(basic_salary)); }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(phone ? phone.trim() : null); }
    if (email !== undefined) { updates.push('email = ?'); params.push(email ? email.trim() : null); }
    if (cnic !== undefined) { updates.push('cnic = ?'); params.push(cnic ? cnic.trim() : null); }
    if (status !== undefined) { updates.push('status = ?'); params.push(status); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE employees SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'EMPLOYEE_UPDATED',
      module: 'hr',
      recordId: id,
      details: { updatedFields: updates },
    });

    return apiSuccess({ id }, 'Employee record updated successfully');
  } catch (err) {
    return apiError(err.message, 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('hr', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Employee ID is required', 400);

    const [existing] = await query(`SELECT * FROM employees WHERE id = ?`, [id]);
    if (!existing) return apiError('Employee not found', 404);

    const depChecks = [
      { name: 'Payroll Records', sql: `SELECT COUNT(*) as cnt FROM payrolls WHERE employee_id = ?`, params: [id] },
      { name: 'Attendance Records', sql: `SELECT COUNT(*) as cnt FROM attendance WHERE employee_id = ?`, params: [id] },
      { name: 'Leave Records', sql: `SELECT COUNT(*) as cnt FROM leaves WHERE employee_id = ?`, params: [id] },
      { name: 'System User Link', sql: `SELECT COUNT(*) as cnt FROM users WHERE employee_id = ? OR employee_id = ?`, params: [String(id), existing.employee_code] },
    ];

    const conflicts = [];
    for (const c of depChecks) {
      const res = await query(c.sql, c.params);
      const cnt = Number(res[0]?.cnt || 0);
      if (cnt > 0) conflicts.push(`${c.name} (${cnt})`);
    }

    if (conflicts.length > 0) {
      return apiError(
        `Cannot permanently delete employee "${existing.first_name} ${existing.last_name}" (${existing.employee_code}). ` +
        `Linked HR records exist: ${conflicts.join(', ')}. ` +
        `Please update employment status to Terminated or Inactive instead to preserve historical records.`,
        409
      );
    }

    const delRes = await query(`DELETE FROM employees WHERE id = ?`, [id]);
    if (delRes.affectedRows === 0) {
      return apiError('Employee record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'EMPLOYEE_DELETE_PERMANENT',
      module: 'hr',
      recordId: id,
      details: { employee_code: existing.employee_code, name: `${existing.first_name} ${existing.last_name}` },
    });

    return apiSuccess({ id, employee_code: existing.employee_code }, `Employee "${existing.first_name} ${existing.last_name}" permanently deleted successfully.`);
  } catch (err) {
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete employee because linked HR/payroll records exist. Update employment status instead.', 409);
    }
    return apiError(err.message, 500);
  }
}
