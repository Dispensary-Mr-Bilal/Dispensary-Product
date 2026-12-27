// Module 05: Single Consultation Record Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { getUserBranchScope, assertRecordBranchAccess } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request, { params }) {
  const { authorized, user } = await authorize('consultations', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const consultationId = parseInt(id, 10);
  if (!consultationId) return apiError('Invalid consultation ID', 400);

  try {
    const rows = await query(
      `SELECT c.*,
              CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.gender, p.dob, p.allergies, p.phone as patient_phone,
              d.full_name as doctor_name, d.specialty, d.qualification, d.room_number
       FROM consultations c
       JOIN patients p ON c.patient_id = p.id
       JOIN doctors d ON c.doctor_id = d.id
       WHERE c.id = ? LIMIT 1`,
      [consultationId]
    );

    if (rows.length === 0) return apiError('Consultation not found', 404);

    const consultation = rows[0];
    assertRecordBranchAccess(await getUserBranchScope(user), consultation.branch_id);

    // Prescriptions & items
    consultation.prescriptions = await query(
      `SELECT p.* FROM prescriptions p WHERE p.consultation_id = ?`,
      [consultationId]
    );
    for (const rx of consultation.prescriptions) {
      rx.items = await query(
        `SELECT * FROM prescription_items WHERE prescription_id = ?`,
        [rx.id]
      );
    }

    // Lab Orders & tests
    consultation.labOrders = await query(
      `SELECT l.* FROM lab_orders l WHERE l.consultation_id = ?`,
      [consultationId]
    );
    for (const order of consultation.labOrders) {
      order.items = await query(
        `SELECT loi.*, t.test_name, t.category, t.units, t.normal_range
         FROM lab_order_items loi
         JOIN lab_test_catalog t ON loi.test_id = t.id
         WHERE loi.lab_order_id = ?`,
        [order.id]
      );
    }

    return apiSuccess(consultation);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}
