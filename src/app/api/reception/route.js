// Module 04: Token, Queue & Reception API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { QueueCheckInSchema } from '@/lib/validation';
import { generateTokenNumber } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('reception', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
  const doctorId = searchParams.get('doctorId');
  const status = searchParams.get('status');

  try {
    let sql = `
      SELECT q.*,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.gender, p.dob, p.phone as patient_phone,
             d.full_name as doctor_name, d.specialty, d.room_number
      FROM queues q
      JOIN patients p ON q.patient_id = p.id
      JOIN doctors d ON q.doctor_id = d.id
      WHERE q.queue_date = ?
    `;
    const params = [date];

    if (doctorId) {
      sql += ` AND q.doctor_id = ?`;
      params.push(doctorId);
    }
    if (status) {
      sql += ` AND q.status = ?`;
      params.push(status);
    }

    // Sort order: Emergency first, then priority, then token number / created_at
    sql += ` ORDER BY FIELD(q.priority, 'emergency', 'elderly', 'vip', 'normal'), q.id ASC`;

    const queues = await query(sql, params);
    return apiSuccess(queues);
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
      `SELECT id, token_number FROM queues 
       WHERE patient_id = ? AND doctor_id = ? AND queue_date = ? AND status IN ('waiting', 'calling', 'with_doctor', 'hold') LIMIT 1`,
      [validated.patient_id, validated.doctor_id, today]
    );

    if (activeQueue.length > 0) {
      return apiError(
        `Patient already has an active queue token today with this doctor: ${activeQueue[0].token_number}`,
        409
      );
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
        validated.appointment_id || null,
        validated.department || 'General OPD',
        validated.priority,
      ]
    );

    // If appointment ID was provided, mark appointment status as arrived
    if (validated.appointment_id) {
      await query(`UPDATE appointments SET status = 'arrived' WHERE id = ?`, [validated.appointment_id]);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'QUEUE_CHECKIN',
      module: 'reception',
      recordId: result.insertId,
      details: { tokenNumber, patientId: validated.patient_id, doctorId: validated.doctor_id },
    });

    return apiSuccess({ id: result.insertId, tokenNumber }, 'Patient checked in and token generated', 201);
  } catch (err) {
    console.error('Queue check-in error:', err);
    return apiError(err.message, 400);
  }
}
