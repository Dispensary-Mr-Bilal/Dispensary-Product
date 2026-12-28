// Professional Patient Report Data & Authorization API
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole } from '@/lib/permissions-config';
import { apiSuccess, apiError } from '@/lib/security';
import { getPatientBenefitEligibility } from '@/lib/benefits';
import { getUserBranchScope, resolveReadBranchContext } from '@/lib/branch';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const VALID_REPORT_TYPES = [
  'registration',
  'medical',
  'consultation',
  'prescription',
  'laboratory',
  'visit_history',
  'consolidated',
  'employee_benefit',
  'billing_payment',
  'admission_discharge',
];

const REPORT_TITLES = {
  registration: 'Patient Registration Report',
  medical: 'Patient Medical Report',
  consultation: 'Clinical Consultation Report',
  prescription: 'Prescription Report',
  laboratory: 'Laboratory Investigation Report',
  visit_history: 'Patient Visit History Report',
  consolidated: 'Consolidated Patient Summary',
  employee_benefit: 'Employee-Family Free-Treatment Report',
  billing_payment: 'Patient Billing & Payment Report',
  admission_discharge: 'Inpatient Admission & Discharge Report',
};

function canViewClinicalSection(normRole) {
  return ['SuperAdmin', 'Admin', 'Doctor', 'Nurse', 'MedicalDirector', 'Auditor'].includes(normRole);
}

function canViewPrescriptionSection(normRole) {
  return ['SuperAdmin', 'Admin', 'Doctor', 'Nurse', 'MedicalDirector', 'Pharmacist', 'Auditor'].includes(normRole);
}

function canViewLabSection(normRole) {
  return ['SuperAdmin', 'Admin', 'Doctor', 'Nurse', 'MedicalDirector', 'LabAdmin', 'LabTechnician', 'LabVerifier'].includes(normRole);
}

function canViewBillingSection(normRole) {
  return ['SuperAdmin', 'Admin', 'Accountant', 'Cashier', 'Receptionist', 'MedicalDirector', 'Auditor'].includes(normRole);
}

export async function GET(request, { params }) {
  const { authorized, user } = await authorize('patients', 'view');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }

  const { id } = await params;
  const patientId = parseInt(id, 10);
  if (!patientId) return apiError('Invalid patient ID', 400);

  const { searchParams } = new URL(request.url);
  const reportType = (searchParams.get('type') || 'consolidated').trim();
  if (!VALID_REPORT_TYPES.includes(reportType)) {
    return apiError(`Invalid report type '${reportType}'.`, 400);
  }

  const normRole = normalizeRole(user.role);

  // Strict role-vs-report-type guards (backend authoritative)
  if (reportType === 'laboratory' && !canViewLabSection(normRole)) {
    return apiError(`Access forbidden: Role '${user.role}' cannot access laboratory investigation reports.`, 403);
  }
  if ((reportType === 'medical' || reportType === 'consultation' || reportType === 'admission_discharge') && !canViewClinicalSection(normRole)) {
    return apiError(`Access forbidden: Role '${user.role}' cannot access clinical medical reports.`, 403);
  }
  if (reportType === 'prescription' && !canViewPrescriptionSection(normRole)) {
    return apiError(`Access forbidden: Role '${user.role}' cannot access prescription reports.`, 403);
  }
  if (reportType === 'billing_payment' && !canViewBillingSection(normRole)) {
    return apiError(`Access forbidden: Role '${user.role}' cannot access financial billing reports.`, 403);
  }

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    const scope = await getUserBranchScope(user);

    // 1. Load patient master + registration branch
    const [pat] = await query(
      `SELECT p.*, rb.name AS registration_branch_name, rb.code AS registration_branch_code,
              rb.address AS registration_branch_address, rb.phone AS registration_branch_phone
       FROM patients p
       LEFT JOIN branches rb ON p.registration_branch_id = rb.id
       WHERE p.id = ? AND p.is_active = 1 LIMIT 1`,
      [patientId]
    );
    if (!pat) return apiError('Patient not found', 404);

    // 2. Load organization branding & active treating branch
    const settingsRows = await query(
      `SELECT setting_key, setting_value FROM system_settings
       WHERE setting_key IN ('clinic_name','clinic_tagline','clinic_phone','clinic_email','clinic_address','currency_symbol','clinic_slip_disclaimer')`
    );
    const org = {};
    for (const r of settingsRows) org[r.setting_key] = r.setting_value;

    let treatingBranch = null;
    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      treatingBranch = branchCtx.branches.find((b) => Number(b.id) === Number(branchCtx.activeBranchId)) || null;
    } else if (pat.registration_branch_id) {
      treatingBranch = {
        id: pat.registration_branch_id,
        name: pat.registration_branch_name,
        code: pat.registration_branch_code,
        address: pat.registration_branch_address,
        phone: pat.registration_branch_phone,
      };
    }

    const benefit = await getPatientBenefitEligibility(query, patientId);

    // Branch filter for clinical/financial encounters (central users in ALL see cross-branch history; branch users see their branch)
    const branchFilterSql = (!branchCtx.isAllBranches && branchCtx.activeBranchId)
      ? ' AND branch_id = ?'
      : '';
    const branchFilterParams = (!branchCtx.isAllBranches && branchCtx.activeBranchId)
      ? [branchCtx.activeBranchId]
      : [];

    // 3. Gather authorized sections
    let consultations = [];
    if (canViewClinicalSection(normRole) && ['medical', 'consultation', 'visit_history', 'consolidated'].includes(reportType)) {
      consultations = await query(
        `SELECT c.*, d.full_name AS doctor_name, d.specialty AS doctor_specialty, d.qualification AS doctor_qualification,
                b.name AS branch_name, b.code AS branch_code
         FROM consultations c
         JOIN doctors d ON c.doctor_id = d.id
         LEFT JOIN branches b ON c.branch_id = b.id
         WHERE c.patient_id = ? ${branchFilterSql.replace('branch_id', 'c.branch_id')}
         ORDER BY c.visit_date DESC, c.id DESC
         LIMIT 50`,
        [patientId, ...branchFilterParams]
      );
    }

    let prescriptions = [];
    if (canViewPrescriptionSection(normRole) && ['prescription', 'medical', 'consolidated'].includes(reportType)) {
      prescriptions = await query(
        `SELECT rx.*, d.full_name AS doctor_name, d.qualification AS doctor_qualification,
                b.name AS branch_name, c.consultation_number, c.diagnosis
         FROM prescriptions rx
         JOIN doctors d ON rx.doctor_id = d.id
         LEFT JOIN branches b ON rx.branch_id = b.id
         LEFT JOIN consultations c ON rx.consultation_id = c.id
         WHERE rx.patient_id = ? ${branchFilterSql.replace('branch_id', 'rx.branch_id')}
         ORDER BY rx.id DESC
         LIMIT 30`,
        [patientId, ...branchFilterParams]
      );
      for (const rx of prescriptions) {
        rx.items = await query(
          `SELECT * FROM prescription_items WHERE prescription_id = ? ORDER BY id ASC`,
          [rx.id]
        );
      }
    }

    let labOrders = [];
    if (canViewLabSection(normRole) && ['laboratory', 'medical', 'consolidated'].includes(reportType)) {
      labOrders = await query(
        `SELECT lo.*, d.full_name AS doctor_name, b.name AS branch_name
         FROM lab_orders lo
         LEFT JOIN doctors d ON lo.doctor_id = d.id
         LEFT JOIN branches b ON lo.branch_id = b.id
         WHERE lo.patient_id = ? ${branchFilterSql.replace('branch_id', 'lo.branch_id')}
         ORDER BY lo.id DESC
         LIMIT 30`,
        [patientId, ...branchFilterParams]
      );
      for (const lo of labOrders) {
        lo.items = await query(
          `SELECT loi.*, t.test_name, t.test_code, t.category, t.units, t.normal_range,
                  vu.full_name AS verified_by_name, ru.full_name AS released_by_name
           FROM lab_order_items loi
           JOIN lab_test_catalog t ON loi.test_id = t.id
           LEFT JOIN users vu ON loi.verified_by = vu.id
           LEFT JOIN users ru ON loi.released_by = ru.id
           WHERE loi.lab_order_id = ?
           ORDER BY loi.id ASC`,
          [lo.id]
        );
      }
    }

    let visits = [];
    if (['visit_history', 'consolidated', 'registration'].includes(reportType)) {
      visits = await query(
        `SELECT q.id, q.token_number, q.queue_date, q.department, q.priority, q.status,
                d.full_name AS doctor_name, b.name AS branch_name
         FROM queues q
         JOIN doctors d ON q.doctor_id = d.id
         LEFT JOIN branches b ON q.branch_id = b.id
         WHERE q.patient_id = ? ${branchFilterSql.replace('branch_id', 'q.branch_id')}
         ORDER BY q.queue_date DESC, q.id DESC
         LIMIT 50`,
        [patientId, ...branchFilterParams]
      );
    }

    let invoices = [];
    let payments = [];
    if (canViewBillingSection(normRole) && ['billing_payment', 'employee_benefit', 'consolidated'].includes(reportType)) {
      invoices = await query(
        `SELECT i.*, b.name AS branch_name
         FROM invoices i
         LEFT JOIN branches b ON i.branch_id = b.id
         WHERE i.patient_id = ? ${branchFilterSql.replace('branch_id', 'i.branch_id')}
         ORDER BY i.id DESC
         LIMIT 50`,
        [patientId, ...branchFilterParams]
      );
      payments = await query(
        `SELECT p.*, i.invoice_number, b.name AS branch_name
         FROM payments p
         JOIN invoices i ON p.invoice_id = i.id
         LEFT JOIN branches b ON p.branch_id = b.id
         WHERE p.patient_id = ? ${branchFilterSql.replace('branch_id', 'p.branch_id')}
         ORDER BY p.id DESC
         LIMIT 50`,
        [patientId, ...branchFilterParams]
      );
    }

    let admissions = [];
    if (canViewClinicalSection(normRole) && ['admission_discharge', 'consolidated'].includes(reportType)) {
      admissions = await query(
        `SELECT pa.*, d.full_name AS doctor_name, r.room_number, r.room_name, bd.bed_number, b.name AS branch_name
         FROM patient_admissions pa
         LEFT JOIN doctors d ON pa.doctor_id = d.id
         LEFT JOIN rooms r ON pa.room_id = r.id
         LEFT JOIN beds bd ON pa.bed_id = bd.id
         LEFT JOIN branches b ON pa.branch_id = b.id
         WHERE pa.patient_id = ? ${branchFilterSql.replace('branch_id', 'pa.branch_id')}
         ORDER BY pa.id DESC
         LIMIT 20`,
        [patientId, ...branchFilterParams]
      );
    }

    // Sanitize clinical fields from patient header for non-clinical roles
    const showClinicalFields = canViewClinicalSection(normRole) || normRole === 'Pharmacist';
    const sanitizedPatient = {
      id: pat.id,
      mrn: pat.mrn,
      full_name: `${pat.first_name || ''} ${pat.last_name || ''}`.trim(),
      gender: pat.gender,
      dob: pat.dob,
      phone: pat.phone,
      email: pat.email,
      address: pat.address,
      city: pat.city,
      blood_group: pat.blood_group,
      guardian_name: pat.guardian_name,
      guardian_phone: pat.guardian_phone,
      patient_type: benefit.isEligible ? 'free' : (pat.patient_type || 'paid'),
      patient_category: benefit.isEligible ? benefit.beneficiary_type : (pat.patient_category || 'regular'),
      registration_branch_name: pat.registration_branch_name || null,
      created_at: pat.created_at,
      allergies: showClinicalFields ? pat.allergies : null,
      chronic_conditions: showClinicalFields ? pat.chronic_conditions : null,
      medical_history: canViewClinicalSection(normRole) ? pat.medical_history : null,
    };

    const now = new Date();
    const reportRef = `RPT-${reportType.slice(0, 4).toUpperCase()}-${pat.mrn}-${now.toISOString().slice(0, 10).replace(/-/g, '')}`;

    // Determine authentic report verification status (never fabricated)
    let reportStatus = 'Recorded';
    if (reportType === 'laboratory' && labOrders.length > 0) {
      const latestStatus = labOrders[0].status;
      reportStatus = latestStatus === 'released' ? 'Released & Verified' : latestStatus === 'verified' ? 'Verified' : `Draft / ${latestStatus}`;
    } else if (reportType === 'consultation' && consultations.length > 0) {
      reportStatus = consultations[0].status === 'completed' ? 'Completed Encounter' : consultations[0].status;
    }

    return apiSuccess({
      reportType,
      reportTitle: REPORT_TITLES[reportType],
      reportReference: reportRef,
      reportStatus,
      generatedAt: now.toISOString(),
      generatedBy: {
        id: user.id,
        fullName: user.fullName || user.username,
        role: normRole,
      },
      organization: {
        name: org.clinic_name || 'Kishwar Razaq Welfare Medical Center',
        tagline: org.clinic_tagline || '',
        phone: org.clinic_phone || '',
        email: org.clinic_email || '',
        address: org.clinic_address || '',
        currencySymbol: org.currency_symbol || 'Rs.',
      },
      treatingBranch,
      branchScope: branchCtx.isAllBranches ? 'ALL' : branchCtx.activeBranchId,
      patient: sanitizedPatient,
      benefit,
      consultations,
      prescriptions,
      labOrders,
      visits,
      invoices,
      payments,
      admissions,
      permissions: {
        canPrint: (await authorize('patients', 'print')).authorized || normRole === 'SuperAdmin',
        canExport: (await authorize('patients', 'export')).authorized || normRole === 'SuperAdmin',
        allowedBranchCount: scope.allowedBranchIds.length,
      },
    });
  } catch (err) {
    console.error('Patient report error:', err);
    return apiError('Failed to generate patient report: ' + err.message, err.status || 500);
  }
}

export async function POST(request, { params }) {
  // Audit log endpoint when a user prints or exports a patient report
  const { id } = await params;
  const patientId = parseInt(id, 10);
  if (!patientId) return apiError('Invalid patient ID', 400);

  try {
    const body = await request.json();
    const mode = body.mode === 'export' ? 'export' : 'print';
    const { authorized, user } = await authorize('patients', mode);
    if (!authorized) {
      return apiError(user ? `Access forbidden: Role '${user.role}' lacks '${mode}' permission on patient reports.` : 'Unauthorized', user ? 403 : 401);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: mode === 'export' ? 'PATIENT_REPORT_EXPORTED' : 'PATIENT_REPORT_PRINTED',
      module: 'patients',
      recordId: patientId,
      details: {
        role: normalizeRole(user.role),
        reportType: body.reportType || 'consolidated',
        reportReference: body.reportReference || null,
        branchId: body.branchId || null,
      },
    });

    return apiSuccess({ logged: true }, 'Report action audited');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
