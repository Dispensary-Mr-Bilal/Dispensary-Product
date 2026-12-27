// Module 11: HR Employees API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { EmployeeSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { deactivateEmployeeBenefits, upsertPatientBenefit, RELATIONSHIP_LABELS } from '@/lib/benefits';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('hr', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);

  // Minimal active-patient directory for HR beneficiary linking (no clinical/medical history)
  if (searchParams.get('benefitPatients') === '1') {
    try {
      const patients = await query(
        `SELECT p.id, p.mrn, p.first_name, p.last_name, p.gender,
                peb.employee_id AS linked_employee_id,
                peb.beneficiary_type,
                peb.relationship,
                peb.eligibility_status
         FROM patients p
         LEFT JOIN patient_employee_benefits peb ON peb.patient_id = p.id
         WHERE p.is_active = 1
         ORDER BY p.id DESC
         LIMIT 200`
      );
      return apiSuccess({ patients });
    } catch (err) {
      return apiError('Failed to fetch patient directory for benefit linking: ' + err.message, err.status || 500);
    }
  }

  const search = (searchParams.get('search') || '').trim();
  const department = searchParams.get('department');
  const status = searchParams.get('status');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }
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

    // Attach linked employee & family beneficiaries (read-only demographic summary)
    const empIds = employees.map((e) => e.id);
    let benRows = [];
    if (empIds.length > 0) {
      try {
        benRows = await query(
          `SELECT peb.id, peb.patient_id, peb.employee_id, peb.beneficiary_type, peb.relationship,
                  peb.eligibility_status, peb.effective_from, peb.effective_to, peb.notes,
                  p.mrn, p.first_name, p.last_name, p.is_active AS patient_active
           FROM patient_employee_benefits peb
           JOIN patients p ON peb.patient_id = p.id
           WHERE peb.employee_id IN (${empIds.map(() => '?').join(',')})
           ORDER BY FIELD(peb.beneficiary_type, 'clinic_employee', 'employee_family'), peb.id DESC`,
          empIds
        );
      } catch (benErr) {
        if (benErr?.code !== 'ER_NO_SUCH_TABLE') throw benErr;
      }
    }

    const benByEmp = new Map();
    for (const b of benRows) {
      if (!benByEmp.has(b.employee_id)) benByEmp.set(b.employee_id, []);
      benByEmp.get(b.employee_id).push({
        ...b,
        patient_name: `${b.first_name} ${b.last_name}`.trim(),
        relationship_label: RELATIONSHIP_LABELS[b.relationship] || b.relationship,
      });
    }

    const enrichedEmployees = employees.map((emp) => {
      const list = benByEmp.get(emp.id) || [];
      return {
        ...emp,
        beneficiaries: list,
        active_beneficiary_count: list.filter((b) => emp.status === 'active' && b.eligibility_status === 'active').length,
      };
    });

    return apiSuccess(enrichedEmployees, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('hr', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = EmployeeSchema.parse(body);
    const branchId = await resolveWriteBranchId(request, user, body.branch_id);

    const [countRows] = await query(`SELECT COUNT(*) as count FROM employees`);
    const count = (countRows?.count || 0) + 1;
    const employeeCode = `EMP-${String(count).padStart(3, '0')}`;

    const result = await query(
      `INSERT INTO employees (
        employee_code, first_name, last_name, designation, department, branch_id,
        hire_date, basic_salary, phone, email, cnic, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        employeeCode,
        validated.first_name,
        validated.last_name,
        validated.designation,
        validated.department,
        branchId,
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
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('hr', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { action, id, first_name, last_name, designation, department, hire_date, basic_salary, phone, email, cnic, status } = body;

    if (action === 'link_patient_benefit') {
      const employeeId = parseInt(body.employee_id ?? id, 10);
      const patientId = parseInt(body.patient_id, 10);
      if (!employeeId || !patientId) {
        return apiError('Both employee_id and patient_id are required to link benefit eligibility', 400);
      }
      const benefit = await withTransaction(async (conn) => {
        const [patRows] = await conn.query(`SELECT id, is_active FROM patients WHERE id = ? LIMIT 1`, [patientId]);
        if (!patRows.length || !patRows[0].is_active) {
          throw new Error('Selected patient record was not found or is inactive.');
        }
        return upsertPatientBenefit(conn, {
          patientId,
          categoryInput: {
            patient_category: body.beneficiary_type || body.patient_category,
            benefit_employee_id: employeeId,
            benefit_relationship: body.relationship || body.benefit_relationship,
            eligibility_status: body.eligibility_status || 'active',
            effective_from: body.effective_from || null,
            effective_to: body.effective_to || null,
            benefit_notes: body.notes || body.benefit_notes || null,
          },
          user,
        });
      });

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'EMPLOYEE_BENEFIT_LINKED',
        module: 'hr',
        recordId: employeeId,
        details: { patient_id: patientId, relationship: benefit.relationship, status: benefit.effective_status },
      });

      return apiSuccess({ benefit }, 'Employee free-treatment beneficiary linked successfully');
    }

    if (action === 'revoke_patient_benefit') {
      const patientId = parseInt(body.patient_id, 10);
      if (!patientId) return apiError('patient_id is required to revoke benefit eligibility', 400);
      const nextStatus = body.eligibility_status === 'active' ? 'active' : 'revoked';

      if (nextStatus === 'active') {
        const [benRows] = await query(
          `SELECT peb.employee_id, peb.beneficiary_type, peb.relationship, e.status AS employee_status
           FROM patient_employee_benefits peb
           JOIN employees e ON peb.employee_id = e.id
           WHERE peb.patient_id = ? LIMIT 1`,
          [patientId]
        );
        if (!benRows) return apiError('Beneficiary link not found for this patient', 404);
        if (benRows.employee_status !== 'active') {
          return apiError('Cannot reactivate free-treatment eligibility because the linked employee is not active', 400);
        }
      }

      const upd = await query(
        `UPDATE patient_employee_benefits
         SET eligibility_status = ?,
             effective_to = CASE WHEN ? = 'active' THEN NULL ELSE CURDATE() END,
             verified_by = ?,
             verified_at = NOW(),
             notes = LEFT(COALESCE(?, notes), 255)
         WHERE patient_id = ?`,
        [nextStatus, nextStatus, user.id, body.notes || null, patientId]
      );
      if (upd.affectedRows === 0) return apiError('No employee benefit link found for this patient', 404);

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: nextStatus === 'active' ? 'EMPLOYEE_BENEFIT_RESTORED' : 'EMPLOYEE_BENEFIT_REVOKED',
        module: 'hr',
        recordId: patientId,
        details: { eligibility_status: nextStatus },
      });

      return apiSuccess({ patient_id: patientId, eligibility_status: nextStatus }, `Free-treatment eligibility marked as ${nextStatus}`);
    }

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

    let deactivatedBenefits = 0;
    await withTransaction(async (conn) => {
      if (updates.length > 0) {
        params.push(id);
        await conn.query(`UPDATE employees SET ${updates.join(', ')} WHERE id = ?`, params);
      }
      if (status !== undefined && status !== 'active' && existing.status === 'active') {
        deactivatedBenefits = await deactivateEmployeeBenefits(
          conn,
          id,
          user.id,
          `Auto-deactivated: Employee ${existing.employee_code} marked ${status}`
        );
      }
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'EMPLOYEE_UPDATED',
      module: 'hr',
      recordId: id,
      details: { updatedFields: updates, deactivatedBenefits },
    });

    return apiSuccess(
      { id, deactivatedBenefits },
      deactivatedBenefits > 0
        ? `Employee updated and ${deactivatedBenefits} linked free-treatment benefit(s) deactivated automatically`
        : 'Employee record updated successfully'
    );
  } catch (err) {
    return apiError(err.message, err.status || 400);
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
      { name: 'Linked Patient Benefits', sql: `SELECT COUNT(*) as cnt FROM patient_employee_benefits WHERE employee_id = ?`, params: [id] },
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
    return apiError(err.message, err.status || 500);
  }
}
