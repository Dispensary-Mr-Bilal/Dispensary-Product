// Module 01: Patients API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole } from '@/lib/permissions-config';
import { apiSuccess, apiError } from '@/lib/security';
import { PatientSchema } from '@/lib/validation';
import { generateMRN } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { attachBenefitsToRows, upsertPatientBenefit } from '@/lib/benefits';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { searchParams } = new URL(request.url);

  // Minimal active-employee directory for patient category linking (no salary/CNIC exposure)
  if (searchParams.get('eligibleEmployees') === '1') {
    const [patCreate, patEdit, hrView] = await Promise.all([
      authorize('patients', 'create'),
      authorize('patients', 'edit'),
      authorize('hr', 'view'),
    ]);
    const actor = patCreate.authorized ? patCreate : patEdit.authorized ? patEdit : hrView;
    if (!actor.authorized) {
      return apiError(actor.user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', actor.user ? 403 : 401);
    }
    try {
      const employees = await query(
        `SELECT id, employee_code, first_name, last_name, department, designation, status
         FROM employees
         WHERE status = 'active'
         ORDER BY first_name ASC, last_name ASC`
      );
      return apiSuccess({ employees });
    } catch (err) {
      return apiError('Failed to fetch eligible employees: ' + err.message, err.status || 500);
    }
  }

  const { authorized, user } = await authorize('patients', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const search = searchParams.get('search') || '';
  const categoryFilter = (searchParams.get('category') || '').trim();
  const patientTypeFilter = (searchParams.get('patientType') || '').trim().toLowerCase();
  const dateFrom = (searchParams.get('dateFrom') || '').trim();
  const dateTo = (searchParams.get('dateTo') || '').trim();
  const branchParam = (searchParams.get('branchId') || '').trim();
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = (page - 1) * limit;

  try {
    // Global Patient Registry: all authorized users can search across branches to avoid duplicate MRNs,
    // while central users can filter by a specific registration branch if requested.
    let branchCtx = null;
    if (branchParam && branchParam.toUpperCase() !== 'ALL') {
      branchCtx = await resolveReadBranchContext(request, user);
    }

    let whereClause = 'WHERE p.is_active = 1';
    const params = [];

    if (branchCtx && !branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND p.registration_branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (search) {
      whereClause += ` AND (p.mrn LIKE ? OR p.first_name LIKE ? OR p.last_name LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR p.phone LIKE ? OR p.cnic LIKE ?)`;
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern, searchPattern, searchPattern);
    }

    if (dateFrom) {
      whereClause += ` AND DATE(p.created_at) >= ?`;
      params.push(dateFrom);
    }
    if (dateTo) {
      whereClause += ` AND DATE(p.created_at) <= ?`;
      params.push(dateTo);
    }

    const activeBenefitCond = `(
      peb.id IS NOT NULL
      AND peb.eligibility_status = 'active'
      AND e.status = 'active'
      AND (peb.effective_from IS NULL OR peb.effective_from <= CURDATE())
      AND (peb.effective_to IS NULL OR peb.effective_to >= CURDATE())
    )`;

    const baseJoin = `LEFT JOIN patient_employee_benefits peb ON peb.patient_id = p.id LEFT JOIN employees e ON peb.employee_id = e.id LEFT JOIN branches rb ON p.registration_branch_id = rb.id`;

    if (patientTypeFilter === 'free') {
      whereClause += ` AND ${activeBenefitCond}`;
    } else if (patientTypeFilter === 'paid') {
      whereClause += ` AND NOT ${activeBenefitCond}`;
    }

    if (categoryFilter === 'clinic_employee' || categoryFilter === 'employee_family') {
      whereClause += ` AND ${activeBenefitCond} AND peb.beneficiary_type = ?`;
      params.push(categoryFilter);
    } else if (categoryFilter === 'free_treatment') {
      whereClause += ` AND ${activeBenefitCond}`;
    } else if (categoryFilter === 'inactive_benefit') {
      whereClause += ` AND peb.id IS NOT NULL AND NOT ${activeBenefitCond}`;
    } else if (categoryFilter === 'walk_in') {
      whereClause += ` AND peb.id IS NULL AND p.patient_category = 'walk_in'`;
    } else if (categoryFilter === 'regular') {
      whereClause += ` AND peb.id IS NULL AND (p.patient_category IS NULL OR p.patient_category <> 'walk_in')`;
    }

    const [countRows] = await query(
      `SELECT COUNT(*) as total FROM patients p ${baseJoin} ${whereClause}`,
      params
    );
    const total = countRows?.total || 0;

    // Live category breakdown across active patients (respecting search term if entered)
    let searchOnlyWhere = 'WHERE p.is_active = 1';
    const searchOnlyParams = [];
    if (search) {
      searchOnlyWhere += ` AND (p.mrn LIKE ? OR p.first_name LIKE ? OR p.last_name LIKE ? OR p.phone LIKE ? OR p.cnic LIKE ?)`;
      const searchPattern = `%${search}%`;
      searchOnlyParams.push(searchPattern, searchPattern, searchPattern, searchPattern, searchPattern);
    }
    const [catSummary] = await query(
      `SELECT
         COUNT(*) AS all_count,
         SUM(CASE WHEN peb.id IS NULL AND p.patient_category = 'walk_in' THEN 1 ELSE 0 END) AS walk_in_count,
         SUM(CASE WHEN peb.id IS NULL AND (p.patient_category IS NULL OR p.patient_category <> 'walk_in') THEN 1 ELSE 0 END) AS regular_count,
         SUM(CASE WHEN ${activeBenefitCond} AND peb.beneficiary_type = 'clinic_employee' THEN 1 ELSE 0 END) AS clinic_employee_count,
         SUM(CASE WHEN ${activeBenefitCond} AND peb.beneficiary_type = 'employee_family' THEN 1 ELSE 0 END) AS employee_family_count,
         SUM(CASE WHEN ${activeBenefitCond} THEN 1 ELSE 0 END) AS free_treatment_count,
         SUM(CASE WHEN peb.id IS NOT NULL AND NOT ${activeBenefitCond} THEN 1 ELSE 0 END) AS inactive_benefit_count
       FROM patients p
       ${baseJoin}
       ${searchOnlyWhere}`,
      searchOnlyParams
    );

    const patients = await query(
      `SELECT p.id, p.mrn, p.first_name, p.last_name, p.gender, p.dob, p.phone, p.cnic, p.email, p.blood_group, p.city, p.allergies, p.patient_type, p.patient_category, p.registration_branch_id, rb.name AS registration_branch_name, rb.code AS registration_branch_code, p.created_at
       FROM patients p ${baseJoin} ${whereClause}
       ORDER BY p.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const patientsWithBenefits = await attachBenefitsToRows(query, patients, 'id');

    // Section 22: Field-level masking in list and search responses
    const normRole = normalizeRole(user.role);
    const nonClinicalRoles = ['Admin', 'Receptionist', 'Cashier', 'Accountant', 'Auditor'];
    const sanitizedPatients = patientsWithBenefits.map(p => {
      if (nonClinicalRoles.includes(normRole)) {
        return { ...p, allergies: null };
      }
      return p;
    });

    return apiSuccess({
      patients: sanitizedPatients,
      categoryCounts: {
        ALL: Number(catSummary?.all_count || 0),
        walk_in: Number(catSummary?.walk_in_count || 0),
        regular: Number(catSummary?.regular_count || 0),
        clinic_employee: Number(catSummary?.clinic_employee_count || 0),
        employee_family: Number(catSummary?.employee_family_count || 0),
        free_treatment: Number(catSummary?.free_treatment_count || 0),
        inactive_benefit: Number(catSummary?.inactive_benefit_count || 0),
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error('Fetch patients error:', err);
    return apiError('Failed to fetch patients: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('patients', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = PatientSchema.parse(body);

    // Duplicate detection by phone or CNIC
    const duplicateCheck = await query(
      `SELECT id, mrn, first_name, last_name FROM patients WHERE phone = ? ${validated.cnic ? 'OR (cnic = ? AND cnic IS NOT NULL AND cnic != "")' : ''} LIMIT 1`,
      validated.cnic ? [validated.phone, validated.cnic] : [validated.phone]
    );

    if (duplicateCheck.length > 0 && !body.allow_duplicate) {
      return apiError(
        `A patient with this phone or CNIC already exists: ${duplicateCheck[0].first_name} ${duplicateCheck[0].last_name} (${duplicateCheck[0].mrn})`,
        409,
        { existingPatient: duplicateCheck[0] }
      );
    }

    const mrn = await generateMRN();
    const registrationBranchId = await resolveWriteBranchId(request, user, body.branch_id || body.registration_branch_id);
    const isBenefitCategory = validated.patient_category === 'clinic_employee' || validated.patient_category === 'employee_family';
    if (validated.patient_type === 'free' && !isBenefitCategory) {
      return apiError('Free patient type requires selecting an authorized Employee (Free) or Employee Family Member (Free) category linked to an active employee.', 400);
    }
    const resolvedPatientType = isBenefitCategory && (validated.eligibility_status || 'active') === 'active' ? 'free' : 'paid';

    const { patientId, benefit } = await withTransaction(async (conn) => {
      const [result] = await conn.query(
        `INSERT INTO patients (
          mrn, first_name, last_name, gender, dob, cnic, phone, email,
          address, city, blood_group, marital_status, guardian_name, guardian_phone,
          emergency_contact_name, emergency_contact_phone, referral_source,
          patient_type, patient_category,
          allergies, chronic_conditions, notes, consent_agreed, is_active, created_by, registration_branch_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          mrn,
          validated.first_name,
          validated.last_name,
          validated.gender,
          validated.dob || null,
          validated.cnic || null,
          validated.phone,
          validated.email || null,
          validated.address || null,
          validated.city || 'Local',
          validated.blood_group || null,
          validated.marital_status || null,
          validated.guardian_name || null,
          validated.guardian_phone || null,
          validated.emergency_contact_name || null,
          validated.emergency_contact_phone || null,
          validated.referral_source || 'Walk-in',
          resolvedPatientType,
          validated.patient_category || 'regular',
          validated.allergies || null,
          validated.chronic_conditions || null,
          validated.notes || null,
          validated.consent_agreed ? 1 : 0,
          user.id,
          registrationBranchId,
        ]
      );

      let ben = null;
      if (isBenefitCategory) {
        ben = await upsertPatientBenefit(conn, {
          patientId: result.insertId,
          categoryInput: {
            patient_category: validated.patient_category,
            benefit_employee_id: validated.benefit_employee_id,
            benefit_relationship: validated.benefit_relationship,
            eligibility_status: validated.eligibility_status,
            effective_from: validated.effective_from,
            effective_to: validated.effective_to,
            benefit_notes: validated.benefit_notes,
          },
          user,
        });
      }

      return { patientId: result.insertId, benefit: ben };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PATIENT_CREATE',
      module: 'patients',
      recordId: patientId,
      details: {
        mrn,
        name: `${validated.first_name} ${validated.last_name}`,
        phone: validated.phone,
        patient_category: validated.patient_category || 'regular',
        benefit_employee_id: benefit?.employee_id || null,
        benefit_relationship: benefit?.relationship || null,
      },
    });

    return apiSuccess({ id: patientId, mrn, benefit }, 'Patient registered successfully', 201);
  } catch (err) {
    console.error('Create patient error:', err);
    return apiError(err.message, 400, err.errors || null);
  }
}
