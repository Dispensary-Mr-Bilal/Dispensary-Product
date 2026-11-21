// Module 01: Single Patient Details, Update & History Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { PatientSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request, { params }) {
  const { authorized, user } = await authorize('patients', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const patientId = parseInt(params.id, 10);
  if (!patientId) return apiError('Invalid patient ID', 400);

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
      `SELECT id, invoice_number, invoice_type, grand_total, paid_amount, balance_amount, payment_status, created_at
       FROM invoices
       WHERE patient_id = ?
       ORDER BY id DESC`,
      [patientId]
    );

    return apiSuccess({
      patient,
      visits,
      prescriptions,
      labOrders,
      invoices,
    });
  } catch (err) {
    console.error('Fetch patient details error:', err);
    return apiError('Failed to fetch patient record: ' + err.message, 500);
  }
}

export async function PUT(request, { params }) {
  const { authorized, user } = await authorize('patients', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const patientId = parseInt(params.id, 10);
  if (!patientId) return apiError('Invalid patient ID', 400);

  try {
    const body = await request.json();
    const validated = PatientSchema.parse(body);

    await query(
      `UPDATE patients SET
        first_name = ?, last_name = ?, gender = ?, dob = ?, cnic = ?, phone = ?, email = ?,
        address = ?, city = ?, blood_group = ?, marital_status = ?, guardian_name = ?,
        guardian_phone = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
        referral_source = ?, allergies = ?, chronic_conditions = ?, notes = ?, consent_agreed = ?
       WHERE id = ?`,
      [
        validated.first_name,
        validated.last_name,
        validated.gender,
        validated.dob,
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
        validated.allergies || null,
        validated.chronic_conditions || null,
        validated.notes || null,
        validated.consent_agreed ? 1 : 0,
        patientId,
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PATIENT_UPDATE',
      module: 'patients',
      recordId: patientId,
      details: { name: `${validated.first_name} ${validated.last_name}` },
    });

    return apiSuccess(null, 'Patient record updated successfully');
  } catch (err) {
    console.error('Update patient error:', err);
    return apiError(err.message, 400);
  }
}

export async function DELETE(request, { params }) {
  const { authorized, user } = await authorize('patients', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const patientId = parseInt(params.id, 10);
  if (!patientId) return apiError('Invalid patient ID', 400);

  try {
    // Soft delete to protect clinical history
    await query(`UPDATE patients SET is_active = 0 WHERE id = ?`, [patientId]);

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PATIENT_DEACTIVATE',
      module: 'patients',
      recordId: patientId,
    });

    return apiSuccess(null, 'Patient deactivated successfully');
  } catch (err) {
    return apiError('Failed to deactivate patient: ' + err.message, 500);
  }
}
