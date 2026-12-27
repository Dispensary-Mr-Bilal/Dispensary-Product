// Module 13: Clinical Service Requests & Nursing Operations Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { generateInvoiceNumber } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { calculateBenefitInvoiceTotals } from '@/lib/benefits';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('operations', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const search = (searchParams.get('search') || '').trim();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND sr.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (status) {
      whereClause += ` AND sr.status = ?`;
      params.push(status);
    }
    if (search) {
      whereClause += ` AND (p.mrn LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR s.service_name LIKE ? OR sr.department LIKE ?)`;
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM service_requests sr JOIN services s ON sr.service_id = s.id JOIN patients p ON sr.patient_id = p.id LEFT JOIN doctors d ON sr.doctor_id = d.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT sr.*, s.service_name, s.charge,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.phone as patient_phone,
             d.full_name as doctor_name
      FROM service_requests sr
      JOIN services s ON sr.service_id = s.id
      JOIN patients p ON sr.patient_id = p.id
      LEFT JOIN doctors d ON sr.doctor_id = d.id
      ${whereClause}
      ORDER BY sr.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const requests = await query(sql, dataParams);
    return apiSuccess(requests, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('operations', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { patient_id, service_id, doctor_id, department, notes, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);

    if (!patient_id || !service_id) {
      return apiError('Patient and service are required', 400);
    }

    const result = await withTransaction(async (conn) => {
      const [serviceRows] = await conn.query(`SELECT service_name, department, charge FROM services WHERE id = ?`, [service_id]);
      if (serviceRows.length === 0) throw new Error('Service not found');
      const srv = serviceRows[0];

      const d = new Date();
      const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
      const [countRows] = await conn.query(
        `SELECT COUNT(*) as count FROM service_requests WHERE request_number LIKE ?`,
        [`REQ-${ym}-%`]
      );
      const count = (countRows[0]?.count || 0) + 1;
      const requestNumber = `REQ-${ym}-${String(count).padStart(4, '0')}`;

      const [reqRes] = await conn.query(
        `INSERT INTO service_requests (request_number, patient_id, service_id, doctor_id, branch_id, department, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, 'requested', ?)`,
        [requestNumber, patient_id, service_id, doctor_id || null, targetBranchId, department || srv.department, notes || null]
      );
      const requestId = reqRes.insertId;

      // Automatically generate invoice for service procedure (with server-verified benefit check)
      const charge = parseFloat(srv.charge || 0);
      const invoiceNumber = await generateInvoiceNumber();
      const benefitPlan = await calculateBenefitInvoiceTotals(conn, {
        patientId: patient_id,
        subtotal: charge,
        baseNote: `Clinical procedure: ${srv.service_name}`,
      });

      const [invRes] = await conn.query(
        `INSERT INTO invoices (
          invoice_number, patient_id, branch_id, invoice_type, reference_id,
          subtotal, discount_amount, benefit_type, benefit_employee_id, benefit_relationship, benefit_amount,
          tax_amount, grand_total, paid_amount, balance_amount, payment_status, notes
        ) VALUES (?, ?, ?, 'procedure', ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 0.00, ?, ?, ?)`,
        [
          invoiceNumber,
          patient_id,
          targetBranchId,
          requestNumber,
          benefitPlan.subtotal,
          benefitPlan.discountAmount,
          benefitPlan.benefitType,
          benefitPlan.benefitEmployeeId,
          benefitPlan.benefitRelationship,
          benefitPlan.benefitAmount,
          benefitPlan.grandTotal,
          benefitPlan.balanceAmount,
          benefitPlan.paymentStatus,
          benefitPlan.notes,
        ]
      );
      const invoiceId = invRes.insertId;

      await conn.query(
        `INSERT INTO invoice_items (invoice_id, item_type, item_id, item_name, quantity, unit_price, total_price)
         VALUES (?, 'procedure', ?, ?, 1, ?, ?)`,
        [invoiceId, service_id, srv.service_name, charge, charge]
      );

      return { requestId, requestNumber, invoiceId, invoiceNumber, charge, payableAmount: benefitPlan.grandTotal, isFreeTreatment: benefitPlan.isFreeTreatment };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SERVICE_REQUEST_CREATED',
      module: 'operations',
      recordId: result.requestId,
      details: result,
    });

    return apiSuccess(result, 'Procedure requested and invoiced successfully', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('operations', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { id, status } = await request.json();
    await query(`UPDATE service_requests SET status = ? WHERE id = ?`, [status, id]);
    return apiSuccess(null, `Procedure marked as ${status}`);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
