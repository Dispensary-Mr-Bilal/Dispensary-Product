// Module 14: CRM, Feedback & Complaints API Route Handler (Workflow H)
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('crm', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') || 'all';
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    const hasBranch = !branchCtx.isAllBranches && Boolean(branchCtx.activeBranchId);
    const bid = branchCtx.activeBranchId;
    const result = {};

    if (type === 'feedbacks' || type === 'all') {
      result.feedbacks = await query(
        `SELECT f.*, p.mrn, p.phone as patient_phone
         FROM crm_feedbacks f
         JOIN patients p ON f.patient_id = p.id
         ${hasBranch ? 'WHERE f.branch_id = ?' : ''}
         ORDER BY f.id DESC LIMIT ? OFFSET ?`,
        hasBranch ? [bid, isPaginated ? limit : 50, isPaginated ? offset : 0] : [isPaginated ? limit : 50, isPaginated ? offset : 0]
      );
    }

    if (type === 'complaints' || type === 'all') {
      result.complaints = await query(
        `SELECT c.*, p.mrn, p.phone as patient_phone, u.full_name as assigned_to_name
         FROM crm_complaints c
         JOIN patients p ON c.patient_id = p.id
         LEFT JOIN users u ON c.assigned_to = u.id
         ${hasBranch ? 'WHERE c.branch_id = ?' : ''}
         ORDER BY c.id DESC LIMIT ? OFFSET ?`,
        hasBranch ? [bid, isPaginated ? limit : 50, isPaginated ? offset : 0] : [isPaginated ? limit : 50, isPaginated ? offset : 0]
      );
    }

    if (type === 'followups' || type === 'all') {
      result.followups = await query(
        `SELECT c.id, c.patient_id, c.follow_up_date, c.follow_up_instructions,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.phone as patient_phone,
                d.full_name as doctor_name, d.specialty
         FROM consultations c
         JOIN patients p ON c.patient_id = p.id
         JOIN doctors d ON c.doctor_id = d.id
         WHERE c.follow_up_date IS NOT NULL
         ${hasBranch ? 'AND c.branch_id = ?' : ''}
         ORDER BY c.follow_up_date ASC LIMIT ? OFFSET ?`,
        hasBranch ? [bid, isPaginated ? limit : 50, isPaginated ? offset : 0] : [isPaginated ? limit : 50, isPaginated ? offset : 0]
      );
    }

    if (type === 'communications' || type === 'all') {
      result.communications = await query(
        `SELECT cm.*, CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn
         FROM crm_communications cm
         JOIN patients p ON cm.patient_id = p.id
         ${hasBranch ? 'WHERE cm.branch_id = ?' : ''}
         ORDER BY cm.id DESC LIMIT ? OFFSET ?`,
        hasBranch ? [bid, isPaginated ? limit : 50, isPaginated ? offset : 0] : [isPaginated ? limit : 50, isPaginated ? offset : 0]
      );
    }

    return apiSuccess(result, 'Success', 200, isPaginated ? buildMeta(100) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('crm', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { action } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, body.branch_id);

    if (action === 'feedback') {
      const { patient_id, rating, category, comments } = body;
      const patRows = await query(`SELECT first_name, last_name FROM patients WHERE id = ?`, [patient_id]);
      const patName = patRows && patRows.length > 0 ? `${patRows[0].first_name} ${patRows[0].last_name}` : 'Patient';

      const res = await query(
        `INSERT INTO crm_feedbacks (patient_id, branch_id, patient_name, rating, category, comments, feedback_date)
         VALUES (?, ?, ?, ?, ?, ?, CURDATE())`,
        [patient_id, targetBranchId, patName, rating, category || 'general', comments || null]
      );
      return apiSuccess({ id: res.insertId }, 'Feedback recorded successfully', 201);
    }

    if (action === 'complaint') {
      const { patient_id, subject, description, priority } = body;
      const patRows = await query(`SELECT first_name, last_name FROM patients WHERE id = ?`, [patient_id]);
      const patName = patRows && patRows.length > 0 ? `${patRows[0].first_name} ${patRows[0].last_name}` : 'Patient';

      const d = new Date();
      const ticketNumber = `TKT-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;

      const res = await query(
        `INSERT INTO crm_complaints (ticket_number, patient_id, branch_id, patient_name, subject, description, priority, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`,
        [ticketNumber, patient_id, targetBranchId, patName, subject, description, priority || 'medium']
      );

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'CRM_COMPLAINT_LOGGED',
        module: 'crm',
        recordId: res.insertId,
        details: { ticketNumber, subject },
      });

      return apiSuccess({ id: res.insertId, ticketNumber }, 'Complaint ticket opened', 201);
    }

    if (action === 'send_communication') {
      const { patient_id, communication_type, message_template, recipient } = body;
      const res = await query(
        `INSERT INTO crm_communications (patient_id, branch_id, communication_type, message_template, recipient, status)
         VALUES (?, ?, ?, ?, ?, 'sent')`,
        [patient_id, targetBranchId, communication_type, message_template, recipient]
      );
      return apiSuccess({ id: res.insertId }, 'Communication notification queued and logged', 201);
    }

    return apiError('Invalid CRM action', 400);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('crm', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { ticket_id, status, resolution_notes, assigned_to } = await request.json();

    await query(
      `UPDATE crm_complaints SET
        status = ?, resolution_notes = ?, assigned_to = ?, resolved_at = ${status === 'resolved' ? 'NOW()' : 'resolved_at'}
       WHERE id = ?`,
      [status, resolution_notes || null, assigned_to || user.id, ticket_id]
    );

    return apiSuccess(null, 'Complaint ticket updated');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
