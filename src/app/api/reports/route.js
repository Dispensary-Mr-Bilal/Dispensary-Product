// Module 15: Reports & Analytics API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole } from '@/lib/permissions-config';
import { apiSuccess, apiError } from '@/lib/security';
import { resolveReadBranchContext } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('reports', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  let type = searchParams.get('type') || 'financial'; // 'financial', 'clinical', 'pharmacy', 'laboratory', 'hr'
  if (type === 'sales' || type === 'finance') type = 'financial';
  if (type === 'inventory') type = 'pharmacy';
  if (type === 'patients') type = 'clinical';
  const fromDate = searchParams.get('fromDate');
  const toDate = searchParams.get('toDate');

  const normRole = normalizeRole(user.role);

  // Section 28 Test 21: Accountant cannot retrieve laboratory result values through reports
  if ((type === 'laboratory' || type === 'clinical') && normRole === 'Accountant') {
    return apiError('Access forbidden: Accountants cannot retrieve clinical laboratory or diagnostic consultation reports', 403);
  }

  // Section 5 & 13: Clinical & Inventory staff restricted from general accounting ledgers
  if (type === 'financial' && ['Doctor', 'Nurse', 'LabTechnician', 'Pharmacist', 'Receptionist', 'InventoryManager'].includes(normRole)) {
    return apiError('Access forbidden: Clinical and operational staff cannot retrieve general accounting financial ledgers', 403);
  }

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    const branchFilterActive = !branchCtx.isAllBranches && Boolean(branchCtx.activeBranchId);
    const branchId = branchCtx.activeBranchId;

    if (type === 'financial') {
      let invWhere = 'WHERE 1=1';
      let expWhere = 'WHERE status = "approved"';
      const invParams = [];
      const expParams = [];

      if (branchFilterActive) {
        invWhere += ' AND branch_id = ?';
        expWhere += ' AND branch_id = ?';
        invParams.push(branchId);
        expParams.push(branchId);
      }

      if (fromDate) {
        invWhere += ' AND DATE(created_at) >= ?';
        expWhere += ' AND DATE(created_at) >= ?';
        invParams.push(fromDate);
        expParams.push(fromDate);
      }
      if (toDate) {
        invWhere += ' AND DATE(created_at) <= ?';
        expWhere += ' AND DATE(created_at) <= ?';
        invParams.push(toDate);
        expParams.push(toDate);
      }

      const [invTotals] = await query(`
        SELECT 
          COALESCE(SUM(grand_total), 0) as total_billed,
          COALESCE(SUM(paid_amount), 0) as total_collected,
          COALESCE(SUM(balance_amount), 0) as total_receivable,
          COALESCE(SUM(CASE WHEN benefit_type = 'employee_free_treatment' THEN benefit_amount ELSE 0 END), 0) as total_employee_benefit_waived,
          SUM(CASE WHEN benefit_type = 'employee_free_treatment' THEN 1 ELSE 0 END) as employee_benefit_count,
          COUNT(*) as invoice_count
        FROM invoices ${invWhere}
      `, invParams);

      const [expTotals] = await query(`
        SELECT COALESCE(SUM(amount), 0) as total_expenses, COUNT(*) as expense_count
        FROM expenses ${expWhere}
      `, expParams);

      const collectionsByMethod = await query(`
        SELECT payment_method, COALESCE(SUM(amount), 0) as total
        FROM payments
        ${fromDate || toDate ? 'WHERE 1=1' + (fromDate ? ' AND payment_date >= ?' : '') + (toDate ? ' AND payment_date <= ?' : '') : ''}
        GROUP BY payment_method
      `, [fromDate, toDate].filter(Boolean));

      const revenueByType = await query(`
        SELECT invoice_type, COALESCE(SUM(paid_amount), 0) as collected, COALESCE(SUM(grand_total), 0) as billed
        FROM invoices ${invWhere}
        GROUP BY invoice_type
      `, invParams);

      const expensesByCategory = await query(`
        SELECT expense_category, COALESCE(SUM(amount), 0) as total
        FROM expenses ${expWhere}
        GROUP BY expense_category
      `, expParams);

      const branchComparison = await query(`
        SELECT b.id, b.name, b.code, b.status,
               COUNT(DISTINCT i.id) AS invoice_count,
               COUNT(DISTINCT i.patient_id) AS unique_patients,
               COALESCE(SUM(i.grand_total), 0) AS total_billed,
               COALESCE(SUM(i.paid_amount), 0) AS total_collected,
               COALESCE(SUM(CASE WHEN i.benefit_type = 'employee_free_treatment' THEN i.benefit_amount ELSE 0 END), 0) AS free_benefit_waived
        FROM branches b
        LEFT JOIN invoices i ON i.branch_id = b.id
          ${fromDate ? 'AND DATE(i.created_at) >= ?' : ''}
          ${toDate ? 'AND DATE(i.created_at) <= ?' : ''}
        GROUP BY b.id
        ORDER BY b.id ASC
      `, [fromDate, toDate].filter(Boolean));

      return apiSuccess({
        branchScope: branchFilterActive ? branchId : 'ALL',
        totals: {
          totalBilled: parseFloat(invTotals?.total_billed || 0),
          totalCollected: parseFloat(invTotals?.total_collected || 0),
          totalReceivable: parseFloat(invTotals?.total_receivable || 0),
          totalEmployeeBenefitWaived: parseFloat(invTotals?.total_employee_benefit_waived || 0),
          employeeBenefitCount: Number(invTotals?.employee_benefit_count || 0),
          totalExpenses: parseFloat(expTotals?.total_expenses || 0),
          netIncome: parseFloat(invTotals?.total_collected || 0) - parseFloat(expTotals?.total_expenses || 0),
          invoiceCount: invTotals?.invoice_count || 0,
        },
        collectionsByMethod,
        revenueByType,
        expensesByCategory,
        branchComparison,
      });
    }

    if (type === 'clinical') {
      const visitsByDoctor = await query(`
        SELECT d.full_name as doctor_name, d.specialty, COUNT(c.id) as visit_count
        FROM doctors d
        LEFT JOIN consultations c ON d.id = c.doctor_id ${branchFilterActive ? 'AND c.branch_id = ?' : ''}
        ${branchFilterActive ? 'WHERE d.branch_id = ?' : ''}
        GROUP BY d.id
        ORDER BY visit_count DESC
      `, branchFilterActive ? [branchId, branchId] : []);

      const topDiagnoses = await query(`
        SELECT diagnosis, COUNT(*) as frequency
        FROM consultations
        WHERE diagnosis IS NOT NULL AND diagnosis != ''
        ${branchFilterActive ? 'AND branch_id = ?' : ''}
        GROUP BY diagnosis
        ORDER BY frequency DESC
        LIMIT 10
      `, branchFilterActive ? [branchId] : []);

      const queueWaitStats = await query(`
        SELECT 
          queue_date,
          COUNT(*) as total_patients,
          AVG(wait_time_minutes) as avg_wait_time,
          MAX(wait_time_minutes) as max_wait_time
        FROM queues
        WHERE status = 'completed'
        ${branchFilterActive ? 'AND branch_id = ?' : ''}
        GROUP BY queue_date
        ORDER BY queue_date DESC
        LIMIT 14
      `, branchFilterActive ? [branchId] : []);

      return apiSuccess({ visitsByDoctor, topDiagnoses, queueWaitStats });
    }

    if (type === 'pharmacy') {
      const stockValuation = await query(`
        SELECT 
          m.id, m.brand_name, m.generic_name, m.category,
          COALESCE(SUM(b.current_qty), 0) as current_stock,
          m.min_reorder_level,
          COALESCE(SUM(b.current_qty * b.selling_price), 0) as retail_value,
          COALESCE(SUM(b.current_qty * b.purchase_rate), 0) as cost_value
        FROM medicines m
        LEFT JOIN medicine_batches b ON m.id = b.medicine_id AND b.status = 'available' ${branchFilterActive ? 'AND b.branch_id = ?' : ''}
        GROUP BY m.id
        ORDER BY current_stock ASC
      `, branchFilterActive ? [branchId] : []);

      const recentMovements = await query(`
        SELECT sl.*, m.brand_name, b.batch_number, u.full_name as created_by_name
        FROM stock_ledger sl
        JOIN medicines m ON sl.medicine_id = m.id
        JOIN medicine_batches b ON sl.batch_id = b.id
        LEFT JOIN users u ON sl.created_by = u.id
        ${branchFilterActive ? 'WHERE sl.branch_id = ?' : ''}
        ORDER BY sl.id DESC
        LIMIT 30
      `, branchFilterActive ? [branchId] : []);

      return apiSuccess({ stockValuation, recentMovements });
    }

    if (type === 'laboratory') {
      const testVolumes = await query(`
        SELECT t.test_name, t.category, COUNT(loi.id) as total_tests_ordered,
               SUM(CASE WHEN loi.flag = 'abnormal' THEN 1 ELSE 0 END) as abnormal_count,
               SUM(CASE WHEN loi.flag = 'critical' THEN 1 ELSE 0 END) as critical_count
        FROM lab_test_catalog t
        LEFT JOIN lab_order_items loi ON t.id = loi.test_id
        LEFT JOIN lab_orders lo ON loi.lab_order_id = lo.id
        ${branchFilterActive ? 'WHERE lo.branch_id = ?' : ''}
        GROUP BY t.id
        ORDER BY total_tests_ordered DESC
      `, branchFilterActive ? [branchId] : []);

      return apiSuccess({ testVolumes });
    }

    return apiError('Invalid report type', 400);
  } catch (err) {
    console.error('Report error:', err);
    return apiError(err.message, err.status || 500);
  }
}
