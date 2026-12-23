// Module 04: Token, Queue & Reception API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { QueueCheckInSchema } from '@/lib/validation';
import { generateTokenNumber } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { attachBenefitsToRows, getPatientBenefitEligibility } from '@/lib/benefits';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('reception', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
  const doctorId = searchParams.get('doctorId');
  const status = searchParams.get('status');
  const search = (searchParams.get('search') || '').trim();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    let whereClause = 'WHERE q.queue_date = ?';
    const params = [date];

    if (doctorId) {
      whereClause += ` AND q.doctor_id = ?`;
      params.push(doctorId);
    }
    if (status) {
      whereClause += ` AND q.status = ?`;
      params.push(status);
    }
    if (search) {
      whereClause += ` AND (q.token_number LIKE ? OR p.mrn LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR d.full_name LIKE ?)`;
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM queues q JOIN patients p ON q.patient_id = p.id JOIN doctors d ON q.doctor_id = d.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT q.*,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.gender, p.dob, p.phone as patient_phone,
             d.full_name as doctor_name, d.specialty, d.room_number, d.consultation_fee,
             c.id as consultation_id, c.consultation_number,
             inv.id as linked_invoice_id, inv.invoice_number as linked_invoice_number,
             inv.subtotal as linked_invoice_subtotal, inv.discount_amount as linked_invoice_discount,
             inv.benefit_type as linked_invoice_benefit_type, inv.benefit_amount as linked_invoice_benefit_amount,
             inv.grand_total as linked_invoice_grand_total, inv.paid_amount as linked_invoice_paid_amount,
             inv.balance_amount as linked_invoice_balance_amount, inv.payment_status as linked_invoice_payment_status
      FROM queues q
      JOIN patients p ON q.patient_id = p.id
      JOIN doctors d ON q.doctor_id = d.id
      LEFT JOIN consultations c ON c.queue_id = q.id
      LEFT JOIN invoices inv ON c.consultation_number IS NOT NULL AND inv.reference_id = c.consultation_number AND inv.invoice_type = 'consultation'
      ${whereClause}
      ORDER BY FIELD(q.priority, 'emergency', 'elderly', 'vip', 'normal'), q.id ASC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const queues = await query(sql, dataParams);
    const enrichedQueues = await attachBenefitsToRows(query, queues, 'patient_id');
    return apiSuccess(enrichedQueues, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    console.error('Fetch queues error:', err);
    return apiError('Failed to fetch queues: ' + err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('reception', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = QueueCheckInSchema.parse(body);

    const today = new Date().toISOString().split('T')[0];

    // Check if patient already has an active queue entry for this doctor today
    const activeQueue = await query(
      `SELECT q.*,
              CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.gender, p.dob, p.phone as patient_phone,
              d.full_name as doctor_name, d.specialty, d.room_number, d.consultation_fee
       FROM queues q
       JOIN patients p ON q.patient_id = p.id
       JOIN doctors d ON q.doctor_id = d.id
       WHERE q.patient_id = ? AND q.doctor_id = ? AND q.queue_date = ? AND q.status IN ('waiting', 'calling', 'with_doctor', 'hold')
       LIMIT 1`,
      [validated.patient_id, validated.doctor_id, today]
    );

    if (activeQueue.length > 0) {
      const benefit = await getPatientBenefitEligibility(query, validated.patient_id);
      const existingReceipt = {
        ...activeQueue[0],
        benefit_eligible: benefit.isEligible,
        benefit_type: benefit.isEligible ? 'employee_free_treatment' : null,
        benefit_relationship: benefit.relationship,
        benefit_relationship_label: benefit.relationship_label,
        benefit_employee_code: benefit.employee_code,
        benefit_employee_name: benefit.employee_name,
        benefit_badge: benefit.benefit_badge,
        benefit,
      };
      return apiError(
        `Patient already has an active queue token today with this doctor: ${activeQueue[0].token_number}`,
        409,
        { existingQueue: existingReceipt }
      );
    }

    // Reuse an existing today appointment / walk-in visit for this patient & doctor if not explicitly supplied
    let linkedAppointmentId = validated.appointment_id || null;
    if (!linkedAppointmentId) {
      const [existingAppt] = await query(
        `SELECT id FROM appointments
         WHERE patient_id = ? AND doctor_id = ? AND appointment_date = ? AND status IN ('scheduled', 'confirmed', 'arrived')
         ORDER BY id DESC LIMIT 1`,
        [validated.patient_id, validated.doctor_id, today]
      );
      if (existingAppt?.id) {
        linkedAppointmentId = existingAppt.id;
      }
    }

    const tokenNumber = await generateTokenNumber(validated.doctor_id, today);

    const result = await query(
      `INSERT INTO queues (
        token_number, queue_date, patient_id, doctor_id, appointment_id,
        department, priority, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'waiting')`,
      [
        tokenNumber,
        today,
        validated.patient_id,
        validated.doctor_id,
        linkedAppointmentId,
        validated.department || 'General OPD',
        validated.priority,
      ]
    );

    // If an appointment was linked or created earlier (e.g. walk-in slip visit), mark appointment status as arrived
    if (linkedAppointmentId) {
      await query(`UPDATE appointments SET status = 'arrived' WHERE id = ? AND status IN ('scheduled', 'confirmed')`, [linkedAppointmentId]);
    }

    const [savedQueue] = await query(
      `SELECT q.*,
              CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.gender, p.dob, p.phone as patient_phone,
              d.full_name as doctor_name, d.specialty, d.room_number, d.consultation_fee
       FROM queues q
       JOIN patients p ON q.patient_id = p.id
       JOIN doctors d ON q.doctor_id = d.id
       WHERE q.id = ? LIMIT 1`,
      [result.insertId]
    );
    const benefit = await getPatientBenefitEligibility(query, validated.patient_id);

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'QUEUE_CHECKIN',
      module: 'reception',
      recordId: result.insertId,
      details: { tokenNumber, patientId: validated.patient_id, doctorId: validated.doctor_id, isBenefitEligible: benefit.isEligible },
    });

    return apiSuccess(
      {
        id: result.insertId,
        tokenNumber,
        receipt: savedQueue ? { ...savedQueue, benefit_eligible: benefit.isEligible, benefit_type: benefit.isEligible ? 'employee_free_treatment' : null, benefit_relationship: benefit.relationship, benefit_relationship_label: benefit.relationship_label, benefit_employee_code: benefit.employee_code, benefit_employee_name: benefit.employee_name, benefit_badge: benefit.benefit_badge, benefit } : null,
      },
      'Patient checked in and token generated',
      201
    );
  } catch (err) {
    console.error('Queue check-in error:', err);
    return apiError(err.message, 400);
  }
}
