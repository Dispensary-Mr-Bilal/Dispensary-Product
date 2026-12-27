// Module 04: Queue Token Action & State Transition Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { getUserBranchScope, assertRecordBranchAccess } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function PATCH(request, { params }) {
  const { authorized, user } = await authorize('reception', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const queueId = parseInt(id, 10);
  if (!queueId) return apiError('Invalid queue ID', 400);

  try {
    const { action, transferDoctorId } = await request.json();

    const [queue] = await query(`SELECT * FROM queues WHERE id = ? LIMIT 1`, [queueId]);
    if (!queue) return apiError('Queue token not found', 404);
    assertRecordBranchAccess(await getUserBranchScope(user), queue.branch_id);

    const now = new Date();

    if (action === 'call') {
      await query(
        `UPDATE queues SET status = 'calling', called_at = NOW() WHERE id = ?`,
        [queueId]
      );
    } else if (action === 'with_doctor') {
      await query(
        `UPDATE queues SET status = 'with_doctor' WHERE id = ?`,
        [queueId]
      );
    } else if (action === 'hold') {
      await query(`UPDATE queues SET status = 'hold' WHERE id = ?`, [queueId]);
    } else if (action === 'recall') {
      await query(`UPDATE queues SET status = 'calling' WHERE id = ?`, [queueId]);
    } else if (action === 'skip') {
      await query(`UPDATE queues SET status = 'skipped' WHERE id = ?`, [queueId]);
    } else if (action === 'complete') {
      // Calculate wait time in minutes from created_at to now
      const createdAt = new Date(queue.created_at);
      const waitMinutes = Math.max(0, Math.round((now - createdAt) / (1000 * 60)));

      await query(
        `UPDATE queues SET status = 'completed', completed_at = NOW(), wait_time_minutes = ? WHERE id = ?`,
        [waitMinutes, queueId]
      );

      // If associated with an appointment, mark appointment as completed
      if (queue.appointment_id) {
        await query(`UPDATE appointments SET status = 'completed' WHERE id = ?`, [queue.appointment_id]);
      }
    } else if (action === 'transfer' && transferDoctorId) {
      await query(
        `UPDATE queues SET doctor_id = ?, status = 'waiting' WHERE id = ?`,
        [transferDoctorId, queueId]
      );
    } else {
      return apiError('Invalid queue action', 400);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: `QUEUE_${action.toUpperCase()}`,
      module: 'reception',
      recordId: queueId,
      details: { tokenNumber: queue.token_number, action },
    });

    return apiSuccess(null, `Queue token marked as ${action}`);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
