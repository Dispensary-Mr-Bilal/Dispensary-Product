// Module 01: Patient Merge API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('patients', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const merges = await query(`
      SELECT pm.*, 
             p1.mrn as primary_mrn, CONCAT(p1.first_name, ' ', p1.last_name) as primary_name,
             p2.mrn as merged_mrn, CONCAT(p2.first_name, ' ', p2.last_name) as merged_name,
             u.username as approved_by_name
      FROM patient_merges pm
      JOIN patients p1 ON pm.primary_patient_id = p1.id
      JOIN patients p2 ON pm.merged_patient_id = p2.id
      LEFT JOIN users u ON pm.approved_by = u.id
      ORDER BY pm.id DESC
    `);
    return apiSuccess(merges);
  } catch (err) {
    console.error('Fetch patient merges error:', err);
    return apiError('Failed to fetch patient merges: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('patients', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { primary_patient_id, merged_patient_id, reason } = body;

    if (!primary_patient_id || !merged_patient_id) {
      return apiError('Both primary_patient_id and merged_patient_id are required', 400);
    }

    if (Number(primary_patient_id) === Number(merged_patient_id)) {
      return apiError('Primary and duplicate patient cannot be the same', 400);
    }

    if (!reason || reason.trim().length < 5) {
      return apiError('A valid merge reason of at least 5 characters is required', 400);
    }

    const result = await withTransaction(async (conn) => {
      // 1. Verify primary patient
      const [p1] = await conn.query(`SELECT id, mrn, first_name, last_name FROM patients WHERE id = ?`, [primary_patient_id]);
      if (p1.length === 0) throw new Error(`Primary patient ID ${primary_patient_id} does not exist`);

      // 2. Verify duplicate patient
      const [p2] = await conn.query(`SELECT id, mrn, first_name, last_name, is_active FROM patients WHERE id = ?`, [merged_patient_id]);
      if (p2.length === 0) throw new Error(`Duplicate patient ID ${merged_patient_id} does not exist`);

      // 3. Transfer records in child tables
      const tablesToUpdate = [
        'appointments',
        'bed_assignments',
        'consultations',
        'credit_notes',
        'crm_communications',
        'crm_complaints',
        'crm_feedbacks',
        'invoices',
        'lab_orders',
        'patient_admissions',
        'patient_advances',
        'payments',
        'prescriptions',
        'queues',
        'service_requests',
        'theater_bookings'
      ];

      const transferredCounts = {};
      for (const table of tablesToUpdate) {
        const [updateRes] = await conn.query(
          `UPDATE ${table} SET patient_id = ? WHERE patient_id = ?`,
          [primary_patient_id, merged_patient_id]
        );
        transferredCounts[table] = updateRes.affectedRows || 0;
      }

      // 4. Record entry in patient_merges
      const [mergeRes] = await conn.query(
        `INSERT INTO patient_merges (primary_patient_id, merged_patient_id, reason, approved_by, merged_at)
         VALUES (?, ?, ?, ?, NOW())`,
        [primary_patient_id, merged_patient_id, reason.trim(), user.id]
      );

      // 5. Deactivate duplicate patient
      await conn.query(
        `UPDATE patients SET is_active = 0, address = CONCAT(COALESCE(address, ''), ' [MERGED INTO MRN: ', ?, ']') WHERE id = ?`,
        [p1[0].mrn, merged_patient_id]
      );

      return {
        mergeId: mergeRes.insertId,
        primaryPatient: p1[0],
        mergedPatient: p2[0],
        transferredCounts,
      };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PATIENT_MERGE',
      module: 'patients',
      recordId: result.mergeId,
      details: {
        primaryId: primary_patient_id,
        mergedId: merged_patient_id,
        reason,
        transferredCounts: result.transferredCounts
      }
    });

    return apiSuccess(result, 'Patient duplicate successfully merged into primary record', 201);
  } catch (err) {
    console.error('Patient merge error:', err);
    return apiError(err.message, err.status || 400);
  }
}
