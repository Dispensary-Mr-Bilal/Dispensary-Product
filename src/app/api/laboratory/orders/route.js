// Module 07: Laboratory Orders API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { generateLabOrderNumber, generateInvoiceNumber, attachChildrenBatch } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { calculateBenefitInvoiceTotals, attachBenefitsToRows } from '@/lib/benefits';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('laboratory', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const patientId = searchParams.get('patientId');
  const date = searchParams.get('date');
  const search = (searchParams.get('search') || '').trim();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND lo.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }
    if (status) {
      whereClause += ` AND lo.status = ?`;
      params.push(status);
    }
    if (patientId) {
      whereClause += ` AND lo.patient_id = ?`;
      params.push(patientId);
    }
    if (date) {
      whereClause += ` AND lo.order_date = ?`;
      params.push(date);
    }
    if (search) {
      whereClause += ` AND (lo.order_number LIKE ? OR p.mrn LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR d.full_name LIKE ?)`;
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM lab_orders lo JOIN patients p ON lo.patient_id = p.id LEFT JOIN doctors d ON lo.doctor_id = d.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT lo.*,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.gender, p.dob, p.phone as patient_phone,
             d.full_name as doctor_name
      FROM lab_orders lo
      JOIN patients p ON lo.patient_id = p.id
      LEFT JOIN doctors d ON lo.doctor_id = d.id
      ${whereClause}
      ORDER BY lo.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const orders = await query(sql, dataParams);

    await attachChildrenBatch({
      parents: orders,
      childSql: `SELECT loi.*, t.test_name, t.test_code, t.category, t.sample_type, t.normal_range as default_normal_range, t.units as default_units, t.price
                 FROM lab_order_items loi
                 JOIN lab_test_catalog t ON loi.test_id = t.id
                 WHERE loi.lab_order_id IN (__IDS__)`,
      fkField: 'lab_order_id',
      targetProp: 'items',
    });

    const enrichedOrders = await attachBenefitsToRows(query, orders, 'patient_id');
    return apiSuccess(enrichedOrders, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    console.error('Fetch lab orders error:', err);
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('laboratory', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { patient_id, doctor_id, test_ids, priority } = body;
    const branchId = await resolveWriteBranchId(request, user, body.branch_id);

    if (!patient_id || !test_ids || !Array.isArray(test_ids) || test_ids.length === 0) {
      return apiError('Patient ID and at least one lab test are required', 400);
    }

    const today = new Date().toISOString().split('T')[0];

    const result = await withTransaction(async (conn) => {
      const orderNumber = await generateLabOrderNumber();

      const [tests] = await conn.query(
        `SELECT id, test_name, price, normal_range, units FROM lab_test_catalog WHERE id IN (${test_ids.map(() => '?').join(',')})`,
        test_ids
      );
      const totalAmount = tests.reduce((sum, t) => sum + parseFloat(t.price), 0);

      const [orderRes] = await conn.query(
        `INSERT INTO lab_orders (
          order_number, patient_id, doctor_id, branch_id, order_date, priority, status, total_amount, paid_amount, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, 'requested', ?, 0.00, ?)`,
        [orderNumber, patient_id, doctor_id || null, branchId, today, priority || 'routine', totalAmount, user.id]
      );
      const orderId = orderRes.insertId;

      for (const t of tests) {
        await conn.query(
          `INSERT INTO lab_order_items (lab_order_id, test_id, reference_range, unit, status)
           VALUES (?, ?, ?, ?, 'pending')`,
          [orderId, t.id, t.normal_range || '', t.units || '']
        );
      }

      // Generate Lab Invoice (with server-verified Employee/Family Benefit check)
      const invoiceNumber = await generateInvoiceNumber();
      const benefitPlan = await calculateBenefitInvoiceTotals(conn, {
        patientId: patient_id,
        subtotal: totalAmount,
        baseNote: 'Laboratory Diagnostic Investigation Order',
      });

      const [invResult] = await conn.query(
        `INSERT INTO invoices (
          invoice_number, patient_id, branch_id, invoice_type, reference_id,
          subtotal, discount_amount, benefit_type, benefit_employee_id, benefit_relationship, benefit_amount,
          tax_amount, grand_total, paid_amount, balance_amount,
          payment_status, notes
        ) VALUES (?, ?, ?, 'laboratory', ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 0.00, ?, ?, ?)`,
        [
          invoiceNumber,
          patient_id,
          branchId,
          orderNumber,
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
      const invoiceId = invResult.insertId;

      for (const t of tests) {
        await conn.query(
          `INSERT INTO invoice_items (invoice_id, item_type, item_id, item_name, quantity, unit_price, total_price)
           VALUES (?, 'lab_test', ?, ?, 1, ?, ?)`,
          [invoiceId, t.id, t.test_name, t.price, t.price]
        );
      }

      return {
        orderId,
        orderNumber,
        invoiceId,
        invoiceNumber,
        totalAmount: benefitPlan.subtotal,
        payableAmount: benefitPlan.grandTotal,
        isFreeTreatment: benefitPlan.isFreeTreatment,
        benefitAmount: benefitPlan.benefitAmount,
      };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'LAB_ORDER_CREATE',
      module: 'laboratory',
      recordId: result.orderId,
      details: result,
    });

    return apiSuccess(result, 'Laboratory order created and invoiced successfully', 201);
  } catch (err) {
    console.error('Create lab order error:', err);
    return apiError(err.message, err.status || 400);
  }
}
