// Module 01: Single Patient Details, Update & History Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole } from '@/lib/permissions-config';
import { apiSuccess, apiError } from '@/lib/security';
import { PatientSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';
import { getPatientBenefitEligibility, upsertPatientBenefit } from '@/lib/benefits';
import { buildPatientSlipData } from '@/lib/patientSlip';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request, { params }) {
  const { authorized, user } = await authorize('patients', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const patientId = parseInt(id, 10);
  if (!patientId) return apiError('Invalid patient ID', 400);

  const { searchParams } = new URL(request.url);
  if (searchParams.get('slip') === '1') {
    try {
      const slip = await buildPatientSlipData(query, {
        patientId,
        doctorId: searchParams.get('doctorId'),
        queueId: searchParams.get('queueId'),
        appointmentId: searchParams.get('appointmentId'),
        consultationId: searchParams.get('consultationId'),
        user,
        createVisitIfMissing: false,
      });
      return apiSuccess({ slip });
    } catch (err) {
      return apiError(err.message, err.status || 500);
    }
  }

  try {
    const rows = await query(`SELECT * FROM patients WHERE id = ? LIMIT 1`, [patientId]);
    if (rows.length === 0) return apiError('Patient not found', 404);

    const patient = rows[0];

    // Visit Chronology & Consultations
    const visits = await query(
      `SELECT c.id, c.consultation_number, c.visit_date, c.chief_complaint, c.diagnosis, 
              c.bp, c.pulse, c.temperature, c.weight, c.spo2, c.status,
              d.full_name as doctor_name, d.specialty
       FROM consultations c
       JOIN doctors d ON c.doctor_id = d.id
       WHERE c.patient_id = ?
       ORDER BY c.visit_date DESC, c.id DESC`,
      [patientId]
    );

    // Prescriptions History
    const prescriptions = await query(
      `SELECT p.id, p.prescription_number, p.instructions, p.status, p.created_at,
              d.full_name as doctor_name
       FROM prescriptions p
       JOIN doctors d ON p.doctor_id = d.id
       WHERE p.patient_id = ?
       ORDER BY p.id DESC`,
      [patientId]
    );

    // Lab Orders History
    const labOrders = await query(
      `SELECT l.id, l.order_number, l.order_date, l.priority, l.status, l.total_amount,
              d.full_name as doctor_name
       FROM lab_orders l
       LEFT JOIN doctors d ON l.doctor_id = d.id
       WHERE l.patient_id = ?
       ORDER BY l.id DESC`,
      [patientId]
    );

    // Invoices & Billing History
    const invoices = await query(
      `SELECT id, invoice_number, invoice_type, subtotal, discount_amount, benefit_type, benefit_amount, benefit_relationship, grand_total, paid_amount, balance_amount, payment_status, created_at
       FROM invoices
       WHERE patient_id = ?
       ORDER BY id DESC`,
      [patientId]
    );

    const benefit = await getPatientBenefitEligibility(query, patientId);

    const normRole = normalizeRole(user.role);

    // Section 22: Patient Information Access Restrictions
    // Non-clinical roles (Receptionist, Cashier, Accountant, Auditor) have restricted clinical visibility
    const isClinicalRole = ['SuperAdmin', 'Doctor', 'Nurse', 'MedicalDirector'].includes(normRole);
    const isPharmacyRole = ['Pharmacist'].includes(normRole);
    const isLabRole = ['LabAdmin', 'LabTechnician', 'LabVerifier'].includes(normRole);

    let sanitizedVisits = visits;
    let sanitizedPrescriptions = prescriptions;
    let sanitizedLabOrders = labOrders;
    let sanitizedPatient = { ...patient };

    if (!isClinicalRole) {
      if (!isPharmacyRole && !isLabRole) {
        // Admin, Receptionist, Cashier, Accountant, Auditor:
        // Strictly blocked from medical histories, allergies, chronic conditions, clinical notes, diagnoses, prescriptions, and lab results
        sanitizedPatient.allergies = null;
        sanitizedPatient.chronic_conditions = null;
        sanitizedPatient.medical_history = null;
        sanitizedPatient.notes = null;
        sanitizedVisits = [];
        sanitizedPrescriptions = [];
        sanitizedLabOrders = [];
      } else if (isPharmacyRole) {
        // Pharmacist: view allergies, chronic conditions and prescriptions for dispensing; no general clinical notes or lab orders
        sanitizedPatient.medical_history = null;
        sanitizedPatient.notes = null;
        sanitizedVisits = [];
        sanitizedLabOrders = [];
      } else if (isLabRole) {
        // Lab staff: view lab orders; no prescriptions or doctor consultation notes
        sanitizedPatient.allergies = null;
        sanitizedPatient.chronic_conditions = null;
        sanitizedPatient.medical_history = null;
        sanitizedPatient.notes = null;
        sanitizedVisits = [];
        sanitizedPrescriptions = [];
      }
    }

    sanitizedPatient.benefit = benefit;
    sanitizedPatient.patient_category = benefit.isEligible ? benefit.beneficiary_type : benefit.registered_category || 'regular';
    sanitizedPatient.benefit_eligible = benefit.isEligible;

    return apiSuccess({
      patient: sanitizedPatient,
      benefit,
      visits: sanitizedVisits,
      prescriptions: sanitizedPrescriptions,
      labOrders: sanitizedLabOrders,
      invoices,
    });
  } catch (err) {
    console.error('Fetch patient details error:', err);
    return apiError('Failed to fetch patient record: ' + err.message, err.status || 500);
  }
}

export async function POST(request, { params }) {
  const [patCreate, patEdit, recCreate, consCreate] = await Promise.all([
    authorize('patients', 'create'),
    authorize('patients', 'edit'),
    authorize('reception', 'create'),
    authorize('consultations', 'create'),
  ]);
  const actor = patCreate.authorized ? patCreate : patEdit.authorized ? patEdit : recCreate.authorized ? recCreate : consCreate;
  if (!actor.authorized) {
    return apiError(
      actor.user ? 'Access forbidden: insufficient permissions to generate patient clinical slips' : 'Unauthorized: please sign in',
      actor.user ? 403 : 401
    );
  }
  const user = actor.user;

  const { id } = await params;
  const patientId = parseInt(id, 10);
  if (!patientId) return apiError('Invalid patient ID', 400);

  try {
    const body = await request.json().catch(() => ({}));
    const action = body?.action || 'generate_slip';
    if (action !== 'generate_slip') {
      return apiError('Unsupported patient action', 400);
    }

    const mode = body?.mode === 'reprint' ? 'reprint' : 'generate';
    const slip = await withTransaction(async (conn) =>
      buildPatientSlipData(conn, {
        patientId,
        doctorId: body?.doctor_id || null,
        queueId: body?.queue_id || null,
        appointmentId: body?.appointment_id || null,
        consultationId: body?.consultation_id || null,
        user,
        createVisitIfMissing: mode !== 'reprint',
      })
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: mode === 'reprint' ? 'PATIENT_SLIP_REPRINTED' : 'PATIENT_SLIP_GENERATED',
      module: 'patients',
      recordId: patientId,
      details: {
        serial_number: slip.encounter?.serial_number,
        visit_number: slip.encounter?.visit_number,
        appointment_id: slip.encounter?.appointment_id,
        queue_id: slip.encounter?.queue_id,
        created_new_visit: slip.createdNewVisit,
      },
    });

    return apiSuccess(
      { slip, createdNewVisit: slip.createdNewVisit },
      slip.createdNewVisit ? 'OPD visit initialized and patient slip prepared' : 'Patient clinical slip loaded from saved visit',
      slip.createdNewVisit ? 201 : 200
    );
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PUT(request, { params }) {
  const { authorized, user } = await authorize('patients', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const patientId = parseInt(id, 10);
  if (!patientId) return apiError('Invalid patient ID', 400);

  try {
    const body = await request.json();
    const validated = PatientSchema.parse(body);

    const normRole = normalizeRole(user.role);
    const nonClinical = ['Receptionist', 'Cashier', 'Accountant'];
    let finalAllergies = validated.allergies || null;
    let finalChronic = validated.chronic_conditions || null;
    let finalNotes = validated.notes || null;

    if (nonClinical.includes(normRole)) {
      // Field-level protection: Non-clinical roles cannot modify clinical allergies, chronic conditions, or notes
      const existingPatient = await query(`SELECT allergies, chronic_conditions, notes FROM patients WHERE id = ? LIMIT 1`, [patientId]);
      if (existingPatient && existingPatient.length > 0) {
        finalAllergies = existingPatient[0].allergies;
        finalChronic = existingPatient[0].chronic_conditions;
        finalNotes = existingPatient[0].notes;
      }
    }

    const isBenefitCategory = validated.patient_category === 'clinic_employee' || validated.patient_category === 'employee_family';
    if (validated.patient_type === 'free' && !isBenefitCategory) {
      return apiError('Free patient type requires selecting an authorized Employee (Free) or Employee Family Member (Free) category linked to an active employee.', 400);
    }
    const resolvedPatientType = isBenefitCategory && (validated.eligibility_status || 'active') === 'active' ? 'free' : 'paid';

    const updatedBenefit = await withTransaction(async (conn) => {
      await conn.query(
        `UPDATE patients SET
          first_name = ?, last_name = ?, gender = ?, dob = ?, cnic = ?, phone = ?, email = ?,
          address = ?, city = ?, blood_group = ?, marital_status = ?, guardian_name = ?,
          guardian_phone = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
          referral_source = ?, patient_type = ?, patient_category = ?,
          allergies = ?, chronic_conditions = ?, notes = ?, consent_agreed = ?
         WHERE id = ?`,
        [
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
          finalAllergies,
          finalChronic,
          finalNotes,
          validated.consent_agreed ? 1 : 0,
          patientId,
        ]
      );

      if (body.patient_category !== undefined || body.benefit_employee_id !== undefined || body.eligibility_status !== undefined) {
        return upsertPatientBenefit(conn, {
          patientId,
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
      return getPatientBenefitEligibility(conn, patientId);
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PATIENT_UPDATE',
      module: 'patients',
      recordId: patientId,
      details: {
        name: `${validated.first_name} ${validated.last_name}`,
        patient_category: validated.patient_category,
        benefit_status: updatedBenefit?.effective_status || 'none',
      },
    });

    return apiSuccess({ benefit: updatedBenefit }, 'Patient record updated successfully');
  } catch (err) {
    console.error('Update patient error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request, { params }) {
  const { authorized, user } = await authorize('patients', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const normRole = normalizeRole(user.role);
  if (!['SuperAdmin', 'Admin'].includes(normRole)) {
    return apiError('Access forbidden: Only System Administrators can permanently delete patient records', 403);
  }

  const { id } = await params;
  const patientId = parseInt(id, 10);
  if (!patientId) return apiError('Invalid patient ID', 400);

  try {
    const patRows = await query(`SELECT id, mrn, first_name, last_name FROM patients WHERE id = ? LIMIT 1`, [patientId]);
    if (!patRows || patRows.length === 0) return apiError('Patient not found', 404);
    const pat = patRows[0];

    // Check clinical, appointment, laboratory, and billing dependencies
    const depChecks = [
      { name: 'Consultations', sql: `SELECT COUNT(*) as cnt FROM consultations WHERE patient_id = ?`, params: [patientId] },
      { name: 'Prescriptions', sql: `SELECT COUNT(*) as cnt FROM prescriptions WHERE patient_id = ?`, params: [patientId] },
      { name: 'Laboratory Orders', sql: `SELECT COUNT(*) as cnt FROM lab_orders WHERE patient_id = ?`, params: [patientId] },
      { name: 'Invoices', sql: `SELECT COUNT(*) as cnt FROM invoices WHERE patient_id = ?`, params: [patientId] },
      { name: 'Payments', sql: `SELECT COUNT(*) as cnt FROM payments WHERE patient_id = ?`, params: [patientId] },
      { name: 'Patient Advances', sql: `SELECT COUNT(*) as cnt FROM patient_advances WHERE patient_id = ?`, params: [patientId] },
      { name: 'Credit Notes', sql: `SELECT COUNT(*) as cnt FROM credit_notes WHERE patient_id = ?`, params: [patientId] },
      { name: 'Appointments', sql: `SELECT COUNT(*) as cnt FROM appointments WHERE patient_id = ?`, params: [patientId] },
      { name: 'Inpatient Admissions', sql: `SELECT COUNT(*) as cnt FROM patient_admissions WHERE patient_id = ?`, params: [patientId] },
      { name: 'Queue Entries', sql: `SELECT COUNT(*) as cnt FROM queues WHERE patient_id = ?`, params: [patientId] },
      { name: 'Service Requests', sql: `SELECT COUNT(*) as cnt FROM service_requests WHERE patient_id = ?`, params: [patientId] },
      { name: 'Theater Bookings', sql: `SELECT COUNT(*) as cnt FROM theater_bookings WHERE patient_id = ?`, params: [patientId] },
      { name: 'Patient Merge History', sql: `SELECT COUNT(*) as cnt FROM patient_merges WHERE primary_patient_id = ? OR merged_patient_id = ?`, params: [patientId, patientId] },
    ];

    const conflicts = [];
    for (const c of depChecks) {
      const res = await query(c.sql, c.params);
      const cnt = Number(res[0]?.cnt || 0);
      if (cnt > 0) conflicts.push(`${c.name} (${cnt})`);
    }

    if (conflicts.length > 0) {
      return apiError(
        `Cannot permanently delete patient "${pat.first_name} ${pat.last_name}" (${pat.mrn}). ` +
        `Protected clinical, financial or operational records exist: ${conflicts.join(', ')}. ` +
        `To retain medical history, please deactivate this patient record instead.`,
        409
      );
    }

    // Physical permanent deletion for unreferenced record
    const result = await query(`DELETE FROM patients WHERE id = ?`, [patientId]);
    if (result.affectedRows === 0) {
      return apiError('Patient record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PATIENT_DELETE_PERMANENT',
      module: 'patients',
      recordId: patientId,
      details: { mrn: pat.mrn, name: `${pat.first_name} ${pat.last_name}` },
    });

    return apiSuccess(
      { id: patientId, mrn: pat.mrn },
      `Patient master record "${pat.first_name} ${pat.last_name}" permanently deleted successfully.`
    );
  } catch (err) {
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete patient because linked clinical or financial records exist. Deactivate the patient record instead.', 409);
    }
    return apiError('Failed to delete patient: ' + err.message, err.status || 500);
  }
}
