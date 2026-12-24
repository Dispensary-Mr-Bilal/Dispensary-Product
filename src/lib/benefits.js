// Centralized Employee & Immediate Family Free-Treatment Benefit Helper
// All eligibility verification and billing concessions are enforced server-side.

export const PATIENT_CATEGORIES = ['walk_in', 'regular', 'clinic_employee', 'employee_family'];
export const FAMILY_RELATIONSHIPS = ['father', 'mother', 'husband', 'wife', 'son', 'daughter'];
export const ALL_BENEFIT_RELATIONSHIPS = ['self', ...FAMILY_RELATIONSHIPS];

export const RELATIONSHIP_LABELS = {
  self: 'Self (Employee)',
  father: 'Father',
  mother: 'Mother',
  husband: 'Husband',
  wife: 'Wife',
  son: 'Son',
  daughter: 'Daughter',
};

export const CATEGORY_LABELS = {
  walk_in: 'Walk-in',
  regular: 'Regular Patient',
  clinic_employee: 'Employee (Free)',
  employee_family: 'Employee Family Member (Free)',
};

export function round2(val) {
  return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
}

async function runQuery(connOrQuery, sql, params = []) {
  if (typeof connOrQuery === 'function') {
    return connOrQuery(sql, params);
  }
  if (connOrQuery && typeof connOrQuery.query === 'function') {
    const [rows] = await connOrQuery.query(sql, params);
    return rows;
  }
  throw new Error('Invalid database executor passed to benefits helper');
}

function emptyEligibility() {
  return {
    hasBenefitRecord: false,
    isEligible: false,
    patient_category: 'regular',
    beneficiary_type: null,
    relationship: null,
    relationship_label: null,
    eligibility_status: null,
    effective_status: 'none',
    employee_id: null,
    employee_code: null,
    employee_name: null,
    employee_department: null,
    employee_designation: null,
    employee_status: null,
    effective_from: null,
    effective_to: null,
    benefit_badge: null,
    notes: null,
  };
}

function formatDateOnly(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val).slice(0, 10);
}

function buildEligibilityFromRow(row) {
  if (!row) return emptyEligibility();

  const today = new Date().toISOString().split('T')[0];
  const effectiveFrom = formatDateOnly(row.effective_from);
  const effectiveTo = formatDateOnly(row.effective_to);

  const isEmployeeActive = row.employee_status === 'active';
  const isBenefitActive = row.eligibility_status === 'active';
  const afterStart = !effectiveFrom || today >= effectiveFrom;
  const beforeEnd = !effectiveTo || today <= effectiveTo;
  const isEligible = Boolean(isEmployeeActive && isBenefitActive && afterStart && beforeEnd);

  let effectiveStatus = row.eligibility_status || 'inactive';
  if (!isEmployeeActive) {
    effectiveStatus = 'employee_inactive';
  } else if (isBenefitActive && (!afterStart || !beforeEnd)) {
    effectiveStatus = 'expired';
  }

  const beneficiaryType = row.beneficiary_type;
  const relationship = row.relationship;
  const relationshipLabel = RELATIONSHIP_LABELS[relationship] || relationship;
  const needsVerification = Boolean(isEmployeeActive && isBenefitActive && !row.verified_at);

  let badgeLabel = 'Regular Patient';
  if (isEligible) {
    badgeLabel =
      beneficiaryType === 'clinic_employee'
        ? 'Employee — Free Treatment'
        : 'Employee Family — Free Treatment';
  } else if (needsVerification) {
    badgeLabel = 'Benefit Verification Required';
  } else if (beneficiaryType) {
    badgeLabel = 'Benefit Inactive';
  }

  return {
    hasBenefitRecord: true,
    isEligible,
    needs_verification: needsVerification,
    patient_category: isEligible ? beneficiaryType : 'regular',
    registered_category: beneficiaryType,
    beneficiary_type: beneficiaryType,
    relationship,
    relationship_label: relationshipLabel,
    eligibility_status: row.eligibility_status,
    effective_status: effectiveStatus,
    employee_id: row.employee_id,
    employee_code: row.employee_code,
    employee_name: `${row.emp_first_name || ''} ${row.emp_last_name || ''}`.trim(),
    employee_department: row.department || null,
    employee_designation: row.designation || null,
    employee_status: row.employee_status,
    effective_from: effectiveFrom,
    effective_to: effectiveTo,
    activation_date: effectiveFrom || formatDateOnly(row.created_at),
    verified_by: row.verified_by || null,
    verified_by_name: row.verified_by_name || null,
    verified_at: row.verified_at ? new Date(row.verified_at).toISOString() : null,
    treatment_coverage: isEligible
      ? '100% Clinic-Provided Treatment Coverage (Patient Payable Rs. 0.00)'
      : 'Standard Clinic Billing (Benefit Not Active)',
    benefit_badge: badgeLabel,
    notes: row.notes || null,
  };
}

/**
 * Validate and normalize patient benefit payload on create/update/link.
 */
export function normalizeBenefitInput(input = {}) {
  const category = String(input.patient_category || 'regular').trim();
  if (!PATIENT_CATEGORIES.includes(category)) {
    throw new Error(`Invalid patient category '${category}'. Must be walk_in, regular, clinic_employee, or employee_family.`);
  }

  const eligibilityStatus = String(input.eligibility_status || 'active').trim();
  if (!['active', 'inactive', 'revoked'].includes(eligibilityStatus)) {
    throw new Error(`Invalid eligibility status '${eligibilityStatus}'.`);
  }

  const effectiveFrom = input.effective_from ? String(input.effective_from).slice(0, 10) : null;
  const effectiveTo = input.effective_to ? String(input.effective_to).slice(0, 10) : null;
  if (effectiveFrom && effectiveTo && effectiveTo < effectiveFrom) {
    throw new Error('Benefit effective_to date cannot be earlier than effective_from date.');
  }

  if (category === 'regular' || category === 'walk_in') {
    return {
      patient_category: category,
      employee_id: null,
      relationship: null,
      eligibility_status: 'inactive',
      effective_from: null,
      effective_to: null,
      notes: input.benefit_notes ? String(input.benefit_notes).trim().slice(0, 255) : null,
    };
  }

  const rawEmpId = input.benefit_employee_id ?? input.employee_id;
  const employeeId = rawEmpId !== null && rawEmpId !== undefined && rawEmpId !== '' ? parseInt(rawEmpId, 10) : NaN;
  if (!Number.isInteger(employeeId) || employeeId <= 0) {
    throw new Error('An active employee must be selected for employee or family free-treatment eligibility.');
  }

  let relationship = input.benefit_relationship ?? input.relationship ?? null;
  if (category === 'clinic_employee') {
    relationship = 'self';
  } else {
    relationship = String(relationship || '').toLowerCase().trim();
    if (!FAMILY_RELATIONSHIPS.includes(relationship)) {
      throw new Error(
        `Immediate family relationship is required for Employee Family Member (${FAMILY_RELATIONSHIPS.join(', ')}).`
      );
    }
  }

  return {
    patient_category: category,
    employee_id: employeeId,
    relationship,
    eligibility_status: eligibilityStatus,
    effective_from: effectiveFrom,
    effective_to: effectiveTo,
    notes: input.benefit_notes ? String(input.benefit_notes).trim().slice(0, 255) : null,
  };
}

/**
 * Authoritative single-patient eligibility check from MySQL.
 */
export async function getPatientBenefitEligibility(connOrQuery, patientId) {
  const id = parseInt(patientId, 10);
  if (!id) return emptyEligibility();

  try {
    const rows = await runQuery(
      connOrQuery,
      `SELECT peb.*,
              e.employee_code, e.first_name AS emp_first_name, e.last_name AS emp_last_name,
              e.department, e.designation, e.status AS employee_status,
              vu.full_name AS verified_by_name
       FROM patient_employee_benefits peb
       JOIN employees e ON peb.employee_id = e.id
       LEFT JOIN users vu ON peb.verified_by = vu.id
       WHERE peb.patient_id = ?
       LIMIT 1`,
      [id]
    );
    if (!rows || rows.length === 0) return emptyEligibility();
    return buildEligibilityFromRow(rows[0]);
  } catch (err) {
    // Allow graceful fallback only if table does not exist during pre-migration inspection
    if (err?.code === 'ER_NO_SUCH_TABLE') return emptyEligibility();
    throw err;
  }
}

/**
 * Batch lookup of eligibility metadata for list endpoints (eliminates N+1 queries).
 */
export async function getPatientBenefitsMap(connOrQuery, patientIds = []) {
  const ids = [...new Set(patientIds.map((id) => parseInt(id, 10)).filter((id) => Number.isInteger(id) && id > 0))];
  const map = new Map();
  if (ids.length === 0) return map;

  try {
    const placeholders = ids.map(() => '?').join(',');
    const rows = await runQuery(
      connOrQuery,
      `SELECT peb.*,
              e.employee_code, e.first_name AS emp_first_name, e.last_name AS emp_last_name,
              e.department, e.designation, e.status AS employee_status,
              vu.full_name AS verified_by_name
       FROM patient_employee_benefits peb
       JOIN employees e ON peb.employee_id = e.id
       LEFT JOIN users vu ON peb.verified_by = vu.id
       WHERE peb.patient_id IN (${placeholders})`,
      ids
    );
    for (const row of rows) {
      map.set(Number(row.patient_id), buildEligibilityFromRow(row));
    }
    return map;
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE') return map;
    throw err;
  }
}

/**
 * Attach authoritative benefit summary onto a list of records containing patient_id / id.
 */
export async function attachBenefitsToRows(connOrQuery, rows = [], idField = 'patient_id') {
  if (!Array.isArray(rows) || rows.length === 0) return rows;
  const benefitMap = await getPatientBenefitsMap(
    connOrQuery,
    rows.map((r) => r[idField])
  );
  return rows.map((row) => {
    const ben = benefitMap.get(Number(row[idField])) || emptyEligibility();
    const resolvedCategory = ben.isEligible
      ? ben.beneficiary_type
      : (ben.registered_category || (row.patient_category === 'walk_in' ? 'walk_in' : 'regular'));
    return {
      ...row,
      patient_type: ben.isEligible ? 'free' : 'paid',
      patient_category: resolvedCategory,
      benefit_eligible: ben.isEligible,
      benefit_type: ben.isEligible ? 'employee_free_treatment' : null,
      benefit_relationship: ben.relationship,
      benefit_relationship_label: ben.relationship_label,
      benefit_employee_id: ben.employee_id,
      benefit_employee_code: ben.employee_code,
      benefit_employee_name: ben.employee_name,
      benefit_eligibility_status: ben.effective_status,
      benefit_badge: ben.benefit_badge,
      benefit: ben,
    };
  });
}

/**
 * Create, update, or cleanly deactivate a patient's employee/family benefit link.
 * Never deletes patient clinical records or historical invoices.
 */
export async function upsertPatientBenefit(connOrQuery, { patientId, categoryInput, user }) {
  const pid = parseInt(patientId, 10);
  if (!pid) throw new Error('Valid patient ID is required for benefit assignment.');

  const normalized = normalizeBenefitInput(categoryInput);

  if (normalized.patient_category === 'regular' || normalized.patient_category === 'walk_in') {
    const existing = await runQuery(
      connOrQuery,
      `SELECT id, eligibility_status FROM patient_employee_benefits WHERE patient_id = ? LIMIT 1`,
      [pid]
    );
    if (existing.length > 0 && existing[0].eligibility_status === 'active') {
      await runQuery(
        connOrQuery,
        `UPDATE patient_employee_benefits
         SET eligibility_status = 'inactive',
             effective_to = CURDATE(),
             verified_by = ?,
             verified_at = NOW(),
             notes = LEFT(COALESCE(?, 'Reclassified to Regular Patient'), 255)
         WHERE patient_id = ?`,
        [user?.id || null, normalized.notes, pid]
      );
    }
    return getPatientBenefitEligibility(connOrQuery, pid);
  }

  const empRows = await runQuery(
    connOrQuery,
    `SELECT id, employee_code, first_name, last_name, status FROM employees WHERE id = ? LIMIT 1`,
    [normalized.employee_id]
  );
  if (!empRows || empRows.length === 0) {
    throw new Error('Selected employee record was not found.');
  }
  const emp = empRows[0];

  if (normalized.eligibility_status === 'active' && emp.status !== 'active') {
    throw new Error(
      `Employee ${emp.first_name} ${emp.last_name} (${emp.employee_code}) is currently '${emp.status}'. Only active employees can hold active free-treatment eligibility.`
    );
  }

  if (normalized.patient_category === 'clinic_employee' && normalized.eligibility_status === 'active') {
    const selfConflict = await runQuery(
      connOrQuery,
      `SELECT peb.patient_id, p.mrn, p.first_name, p.last_name
       FROM patient_employee_benefits peb
       JOIN patients p ON peb.patient_id = p.id
       WHERE peb.employee_id = ?
         AND peb.beneficiary_type = 'clinic_employee'
         AND peb.eligibility_status = 'active'
         AND peb.patient_id <> ?
       LIMIT 1`,
      [normalized.employee_id, pid]
    );
    if (selfConflict.length > 0) {
      throw new Error(
        `Employee ${emp.employee_code} is already linked as Employee (Self) to patient ${selfConflict[0].first_name} ${selfConflict[0].last_name} (${selfConflict[0].mrn}).`
      );
    }
  }

  await runQuery(
    connOrQuery,
    `INSERT INTO patient_employee_benefits (
       patient_id, employee_id, beneficiary_type, relationship, eligibility_status,
       effective_from, effective_to, verified_by, verified_at, notes, created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)
     ON DUPLICATE KEY UPDATE
       employee_id = VALUES(employee_id),
       beneficiary_type = VALUES(beneficiary_type),
       relationship = VALUES(relationship),
       eligibility_status = VALUES(eligibility_status),
       effective_from = VALUES(effective_from),
       effective_to = VALUES(effective_to),
       verified_by = VALUES(verified_by),
       verified_at = NOW(),
       notes = VALUES(notes)`,
    [
      pid,
      normalized.employee_id,
      normalized.patient_category,
      normalized.relationship,
      normalized.eligibility_status,
      normalized.effective_from || new Date().toISOString().split('T')[0],
      normalized.effective_to,
      user?.id || null,
      normalized.notes,
      user?.id || null,
    ]
  );

  return getPatientBenefitEligibility(connOrQuery, pid);
}

/**
 * Automatically deactivate linked benefits when an HR employee ceases active employment.
 * Historical invoices and clinical records remain intact.
 */
export async function deactivateEmployeeBenefits(connOrQuery, employeeId, userId, reason = 'Employee status changed to inactive') {
  const empId = parseInt(employeeId, 10);
  if (!empId) return 0;

  try {
    const res = await runQuery(
      connOrQuery,
      `UPDATE patient_employee_benefits
       SET eligibility_status = 'inactive',
           effective_to = CURDATE(),
           verified_by = ?,
           verified_at = NOW(),
           notes = LEFT(?, 255)
       WHERE employee_id = ? AND eligibility_status = 'active'`,
      [userId || null, reason, empId]
    );
    return Number(res?.affectedRows || 0);
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE') return 0;
    throw err;
  }
}

/**
 * Compute authoritative server-side invoice amounts honoring employee/family benefit eligibility.
 * Preserves catalog charges in subtotal, applies benefit waiver, sets grand_total = 0.00,
 * and avoids generating fictitious cash payment records.
 */
export async function calculateBenefitInvoiceTotals(
  connOrQuery,
  { patientId, subtotal = 0, baseDiscount = 0, baseTax = 0, baseNote = '' }
) {
  const origSubtotal = Math.max(0, round2(subtotal));
  const eligibility = await getPatientBenefitEligibility(connOrQuery, patientId);

  if (eligibility.isEligible) {
    const benefitAmount = origSubtotal;
    const tag = `[${eligibility.beneficiary_type === 'clinic_employee' ? 'Clinic Employee' : `Employee Family (${eligibility.relationship_label})`} Free Treatment | Emp ${eligibility.employee_code} | Payable Rs. 0.00]`;
    const mergedNotes = [baseNote ? String(baseNote).trim() : '', tag].filter(Boolean).join(' — ').slice(0, 255);

    return {
      isFreeTreatment: true,
      eligibility,
      subtotal: origSubtotal,
      discountAmount: benefitAmount,
      taxAmount: 0,
      grandTotal: 0,
      paidAmount: 0,
      balanceAmount: 0,
      paymentStatus: 'paid',
      benefitType: 'employee_free_treatment',
      benefitEmployeeId: eligibility.employee_id,
      benefitRelationship: eligibility.relationship,
      benefitAmount,
      notes: mergedNotes,
    };
  }

  const discount = Math.max(0, Math.min(origSubtotal, round2(baseDiscount)));
  const tax = Math.max(0, round2(baseTax));
  const grandTotal = Math.max(0, round2(origSubtotal - discount + tax));

  return {
    isFreeTreatment: false,
    eligibility,
    subtotal: origSubtotal,
    discountAmount: discount,
    taxAmount: tax,
    grandTotal,
    paidAmount: 0,
    balanceAmount: grandTotal,
    paymentStatus: grandTotal <= 0 ? 'paid' : 'unpaid',
    benefitType: null,
    benefitEmployeeId: null,
    benefitRelationship: null,
    benefitAmount: 0,
    notes: baseNote ? String(baseNote).trim().slice(0, 255) : null,
  };
}
