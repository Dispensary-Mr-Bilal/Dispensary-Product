// Module 07: Single Lab Order & Workflow Action Route Handler (Workflow C)
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { getUserBranchScope, assertRecordBranchAccess } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request, { params }) {
  const { authorized, user } = await authorize('laboratory', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const orderId = parseInt(id, 10);
  if (!orderId) return apiError('Invalid order ID', 400);

  try {
    const rows = await query(
      `SELECT lo.*,
              CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.gender, p.dob, p.phone as patient_phone,
              d.full_name as doctor_name
       FROM lab_orders lo
       JOIN patients p ON lo.patient_id = p.id
       LEFT JOIN doctors d ON lo.doctor_id = d.id
       WHERE lo.id = ? LIMIT 1`,
      [orderId]
    );

    if (rows.length === 0) return apiError('Lab order not found', 404);

    const order = rows[0];
    assertRecordBranchAccess(await getUserBranchScope(user), order.branch_id);
    order.items = await query(
      `SELECT loi.*, t.test_name, t.test_code, t.category, t.sample_type
       FROM lab_order_items loi
       JOIN lab_test_catalog t ON loi.test_id = t.id
       WHERE loi.lab_order_id = ?`,
      [orderId]
    );

    return apiSuccess(order);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function PATCH(request, { params }) {
  const { id } = await params;
  const orderId = parseInt(id, 10);
  if (!orderId) return apiError('Invalid order ID', 400);

  try {
    const body = await request.json();
    const { action } = body;

    const [order] = await query(`SELECT * FROM lab_orders WHERE id = ? LIMIT 1`, [orderId]);
    if (!order) return apiError('Lab order not found', 404);

    if (action === 'collect_sample') {
      const { authorized, user } = await authorize('laboratory', 'edit');
      if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
      assertRecordBranchAccess(await getUserBranchScope(user), order.branch_id);

      const d = new Date();
      const sampleId = `SMP-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}-${String(orderId).padStart(4, '0')}`;

      await query(
        `UPDATE lab_order_items SET sample_id = ? WHERE lab_order_id = ?`,
        [sampleId, orderId]
      );
      await query(
        `UPDATE lab_orders SET status = 'sample_collected' WHERE id = ?`,
        [orderId]
      );

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'LAB_SAMPLE_COLLECTED',
        module: 'laboratory',
        recordId: orderId,
        details: { sampleId },
      });

      return apiSuccess({ sampleId }, 'Sample collected and barcode assigned');
    }

    if (action === 'enter_results') {
      const { authorized, user } = await authorize('laboratory', 'edit');
      if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
      assertRecordBranchAccess(await getUserBranchScope(user), order.branch_id);

      // Section 8 & 10: Verified or released results are immutable and cannot be overwritten
      if (order.status === 'verified' || order.status === 'released') {
        return apiError('Forbidden: Verified or released diagnostic laboratory results are immutable and cannot be modified', 403);
      }

      const { results } = body; // [{ itemId, result_value, flag, reference_range, unit, notes }]
      if (!results || !Array.isArray(results)) {
        return apiError('Results array required', 400);
      }

      for (const r of results) {
        await query(
          `UPDATE lab_order_items SET 
            result_value = ?, flag = ?, reference_range = COALESCE(?, reference_range), unit = COALESCE(?, unit), notes = ?, status = 'completed'
           WHERE id = ? AND lab_order_id = ?`,
          [r.result_value, r.flag || 'normal', r.reference_range || null, r.unit || null, r.notes || null, r.itemId, orderId]
        );
      }

      await query(`UPDATE lab_orders SET status = 'in_process' WHERE id = ?`, [orderId]);

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'LAB_RESULTS_ENTERED',
        module: 'laboratory',
        recordId: orderId,
      });

      return apiSuccess(null, 'Test results recorded successfully');
    }

    if (action === 'verify') {
      const { authorized, user } = await authorize('laboratory', 'verify');
      if (!authorized) return apiError('Verification authority required: Only an authorized LabVerifier/Pathologist can verify lab results', 403);
      assertRecordBranchAccess(await getUserBranchScope(user), order.branch_id);

      await query(
        `UPDATE lab_order_items SET verified_by = ?, verified_at = NOW() WHERE lab_order_id = ?`,
        [user.id, orderId]
      );
      await query(`UPDATE lab_orders SET status = 'verified' WHERE id = ?`, [orderId]);

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'LAB_VERIFIED',
        module: 'laboratory',
        recordId: orderId,
      });

      return apiSuccess(null, 'Lab order results verified');
    }

    if (action === 'release') {
      const { authorized, user } = await authorize('laboratory', 'release');
      if (!authorized) return apiError('Release authority required: Only an authorized LabVerifier/Pathologist can release diagnostic reports', 403);
      assertRecordBranchAccess(await getUserBranchScope(user), order.branch_id);

      await query(
        `UPDATE lab_order_items SET released_by = ?, released_at = NOW() WHERE lab_order_id = ?`,
        [user.id, orderId]
      );
      await query(`UPDATE lab_orders SET status = 'released' WHERE id = ?`, [orderId]);

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'LAB_REPORT_RELEASED',
        module: 'laboratory',
        recordId: orderId,
      });

      return apiSuccess(null, 'Lab diagnostic report released and ready for print/download');
    }

    if (action === 'reject') {
      const { authorized, user } = await authorize('laboratory', 'edit');
      if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
      assertRecordBranchAccess(await getUserBranchScope(user), order.branch_id);

      const { rejection_reason } = body;
      await query(
        `UPDATE lab_orders SET status = 'rejected', rejection_reason = ? WHERE id = ?`,
        [rejection_reason || 'Sample hemolyzed / insufficient', orderId]
      );

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'LAB_ORDER_REJECTED',
        module: 'laboratory',
        recordId: orderId,
        details: { rejection_reason },
      });

      return apiSuccess(null, 'Lab order rejected');
    }

    return apiError('Invalid lab action', 400);
  } catch (err) {
    console.error('Lab order action error:', err);
    return apiError(err.message, err.status || 400);
  }
}
