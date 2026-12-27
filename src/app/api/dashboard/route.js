// Dispensary ERP Dashboard Analytics Route Handler - Real MySQL Data Only
import { query } from '@/lib/db';
import { apiSuccess, apiError } from '@/lib/security';
import { getSessionUser } from '@/lib/auth';
import { normalizeRole } from '@/lib/permissions-config';
import { resolveReadBranchContext } from '@/lib/branch';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      const response = apiError('Unauthorized', 401);
      response.cookies.set('dispensary_session', '', {
        path: '/',
        maxAge: 0,
        httpOnly: true,
        expires: new Date(0),
      });
      return response;
    }

    const today = new Date().toISOString().split('T')[0];
    const branchCtx = await resolveReadBranchContext(request, user);
    const hasBranchFilter = !branchCtx.isAllBranches && Boolean(branchCtx.activeBranchId);
    const branchId = branchCtx.activeBranchId;

    // 1. Core KPIs (unique global patients; branch-scoped appointments/queues/invoices/expenses when a branch is active)
    const [patientStats] = await query(`
      SELECT 
        COUNT(DISTINCT id) as total_patients,
        SUM(CASE WHEN DATE(created_at) = ? THEN 1 ELSE 0 END) as today_patients
      FROM patients
      WHERE is_active = 1
      ${hasBranchFilter ? 'AND registration_branch_id = ?' : ''}
    `, hasBranchFilter ? [today, branchId] : [today]);

    const [appointmentStats] = await query(`
      SELECT 
        COUNT(*) as total_appointments,
        SUM(CASE WHEN appointment_date = ? THEN 1 ELSE 0 END) as today_appointments,
        SUM(CASE WHEN appointment_date = ? AND status = 'completed' THEN 1 ELSE 0 END) as completed_appointments
      FROM appointments
      WHERE 1=1
      ${hasBranchFilter ? 'AND branch_id = ?' : ''}
    `, hasBranchFilter ? [today, today, branchId] : [today, today]);

    const [queueStats] = await query(`
      SELECT 
        COUNT(*) as today_queue_total,
        SUM(CASE WHEN status = 'waiting' THEN 1 ELSE 0 END) as waiting_patients,
        SUM(CASE WHEN status = 'with_doctor' THEN 1 ELSE 0 END) as with_doctor_patients,
        AVG(CASE WHEN status = 'completed' AND wait_time_minutes > 0 THEN wait_time_minutes ELSE NULL END) as avg_wait_time
      FROM queues 
      WHERE queue_date = ?
      ${hasBranchFilter ? 'AND branch_id = ?' : ''}
    `, hasBranchFilter ? [today, branchId] : [today]);

    const [financialStats] = await query(`
      SELECT 
        COALESCE(SUM(grand_total), 0) as total_billed,
        COALESCE(SUM(paid_amount), 0) as total_collected,
        COALESCE(SUM(balance_amount), 0) as total_receivable,
        COALESCE(SUM(CASE WHEN DATE(created_at) = ? THEN paid_amount ELSE 0 END), 0) as today_collected,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN paid_amount ELSE 0 END), 0) as weekly_collected,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN paid_amount ELSE 0 END), 0) as monthly_collected,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 1 YEAR) THEN paid_amount ELSE 0 END), 0) as yearly_collected
      FROM invoices
      WHERE 1=1
      ${hasBranchFilter ? 'AND branch_id = ?' : ''}
    `, hasBranchFilter ? [today, branchId] : [today]);

    const [expenseStats] = await query(`
      SELECT 
        COALESCE(SUM(amount), 0) as total_expenses,
        COALESCE(SUM(CASE WHEN DATE(created_at) = ? THEN amount ELSE 0 END), 0) as today_expenses,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN amount ELSE 0 END), 0) as weekly_expenses,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN amount ELSE 0 END), 0) as monthly_expenses,
        COALESCE(SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 1 YEAR) THEN amount ELSE 0 END), 0) as yearly_expenses
      FROM expenses
      WHERE status = 'approved'
      ${hasBranchFilter ? 'AND branch_id = ?' : ''}
    `, hasBranchFilter ? [today, branchId] : [today]);

    // 2. Pharmacy Low Stock & Expiry Alerts
    const lowStockAlerts = await query(`
      SELECT m.id, m.brand_name, m.generic_name, m.min_reorder_level, COALESCE(SUM(b.current_qty), 0) as total_stock
      FROM medicines m
      LEFT JOIN medicine_batches b ON m.id = b.medicine_id AND b.status = 'available'
      ${hasBranchFilter ? 'AND b.branch_id = ?' : ''}
      GROUP BY m.id, m.brand_name, m.generic_name, m.min_reorder_level
      HAVING total_stock <= m.min_reorder_level
      LIMIT 10
    `, hasBranchFilter ? [branchId] : []);

    const expiryAlerts = await query(`
      SELECT b.id, m.brand_name, b.batch_number, b.expiry_date, b.current_qty
      FROM medicine_batches b
      JOIN medicines m ON b.medicine_id = m.id
      WHERE b.current_qty > 0 AND b.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 90 DAY)
      ${hasBranchFilter ? 'AND b.branch_id = ?' : ''}
      ORDER BY b.expiry_date ASC
      LIMIT 10
    `, hasBranchFilter ? [branchId] : []);

    // 3. 12-Month Sales & Purchases Trend
    const salesPurchasesTrend = await query(`
      SELECT 
        months.month,
        months.ym,
        COALESCE(rev.sales, 0) as sales,
        COALESCE(po.purchases, 0) as purchase
      FROM (
        SELECT DATE_FORMAT(d.date_val, '%b') as month, DATE_FORMAT(d.date_val, '%Y-%m') as ym
        FROM (
          SELECT CURDATE() as date_val
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 1 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 2 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 3 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 4 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 7 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 8 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 9 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 10 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 11 MONTH)
        ) d
      ) months
      LEFT JOIN (
        SELECT DATE_FORMAT(created_at, '%Y-%m') as ym, COALESCE(SUM(paid_amount), 0) as sales
        FROM invoices
        GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ) rev ON months.ym = rev.ym
      LEFT JOIN (
        SELECT DATE_FORMAT(order_date, '%Y-%m') as ym, COALESCE(SUM(grand_total), 0) as purchases
        FROM purchase_orders
        GROUP BY DATE_FORMAT(order_date, '%Y-%m')
      ) po ON months.ym = po.ym
      ORDER BY months.ym ASC
    `);

    // 4. Yearly Overview for Toggle
    const yearlyOverview = await query(`
      SELECT 
        DATE_FORMAT(created_at, '%Y') as year,
        COALESCE(SUM(paid_amount), 0) as sales
      FROM invoices
      GROUP BY DATE_FORMAT(created_at, '%Y')
      ORDER BY year ASC
    `);

    // 5. Recent Activity from Real Invoices, Patients, and Stock
    const recentInvoices = await query(`
      SELECT i.id, i.invoice_number, i.grand_total, i.paid_amount, i.created_at,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name
      FROM invoices i
      JOIN patients p ON i.patient_id = p.id
      ORDER BY i.created_at DESC
      LIMIT 3
    `);

    const recentPatients = await query(`
      SELECT id, mrn, first_name, last_name, created_at
      FROM patients
      ORDER BY id DESC
      LIMIT 3
    `);

    const recentStock = await query(`
      SELECT sl.id, m.brand_name, sl.quantity_change, sl.created_at
      FROM stock_ledger sl
      JOIN medicines m ON sl.medicine_id = m.id
      ORDER BY sl.id DESC
      LIMIT 3
    `);

    // Assemble unified Recent Activity timeline
    const recentActivity = [];
    recentInvoices.forEach(inv => {
      recentActivity.push({
        type: 'sale',
        title: 'New sale recorded',
        subtitle: `${inv.invoice_number} • Patient: ${inv.patient_name}`,
        amount: `Rs. ${parseFloat(inv.paid_amount || inv.grand_total || 0).toLocaleString()}`,
        time: inv.created_at,
      });
    });
    recentPatients.forEach(p => {
      recentActivity.push({
        type: 'patient',
        title: 'New patient registered',
        subtitle: `${p.mrn} • ${p.first_name} ${p.last_name}`,
        amount: '—',
        time: p.created_at,
      });
    });
    recentStock.forEach(s => {
      recentActivity.push({
        type: 'stock',
        title: 'Stock updated',
        subtitle: `${s.brand_name}`,
        amount: s.quantity_change > 0 ? `+${s.quantity_change}` : `${s.quantity_change}`,
        time: s.created_at,
      });
    });
    recentActivity.sort((a, b) => new Date(b.time) - new Date(a.time));

    // 6. Upcoming Appointments with Patient & Doctor details
    const upcomingAppointments = await query(`
      SELECT 
        a.id,
        a.appointment_number,
        a.slot_time,
        a.status,
        a.reason,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        d.full_name as doctor_name,
        d.specialty
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      LEFT JOIN doctors d ON a.doctor_id = d.id
      ORDER BY a.appointment_date DESC, a.slot_time ASC
      LIMIT 5
    `);

    // 7. Today Queues
    const todayQueues = await query(`
      SELECT q.id, q.token_number, q.priority, q.status, q.wait_time_minutes,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn,
             d.full_name as doctor_name
      FROM queues q
      JOIN patients p ON q.patient_id = p.id
      JOIN doctors d ON q.doctor_id = d.id
      WHERE q.queue_date = ?
      ORDER BY q.id DESC
      LIMIT 8
    `, [today]);

    // Financial calculations — strictly real values from MySQL
    const totalCollected = parseFloat(financialStats?.total_collected || 0);
    const totalExpenses = parseFloat(expenseStats?.total_expenses || 0);
    const netIncome = totalCollected - totalExpenses;
    const profitMargin = totalCollected > 0 ? Math.round((netIncome / totalCollected) * 100) : 0;

    const calcPeriod = (collected, expenses) => {
      const c = parseFloat(collected || 0);
      const e = parseFloat(expenses || 0);
      const net = c - e;
      const margin = c > 0 ? Math.round((net / c) * 100) : 0;
      return { collected: c, expenses: e, netIncome: net, profitMargin: margin };
    };

    const profitBreakdown = {
      daily: calcPeriod(financialStats?.today_collected, expenseStats?.today_expenses),
      weekly: calcPeriod(financialStats?.weekly_collected, expenseStats?.weekly_expenses),
      monthly: calcPeriod(financialStats?.monthly_collected, expenseStats?.monthly_expenses),
      yearly: calcPeriod(financialStats?.yearly_collected, expenseStats?.yearly_expenses),
    };

    // Role-based data redaction (Section 9: unauthorized financial info not returned to restricted roles)
    const normRole = normalizeRole(user.role);
    const canViewFinance = ['SuperAdmin', 'Admin', 'Accountant', 'Auditor', 'MedicalDirector'].includes(normRole);

    const filteredActivity = canViewFinance ? recentActivity : recentActivity.filter(a => a.type !== 'sale');

    const branchComparison = branchCtx.canViewAll ? await query(`
      SELECT b.id, b.name, b.code, b.status,
             COUNT(DISTINCT q.id) AS today_visits,
             COUNT(DISTINCT i.id) AS invoice_count,
             COALESCE(SUM(i.paid_amount), 0) AS total_collected
      FROM branches b
      LEFT JOIN queues q ON q.branch_id = b.id AND q.queue_date = ?
      LEFT JOIN invoices i ON i.branch_id = b.id
      GROUP BY b.id
      ORDER BY b.id ASC
    `, [today]) : [];

    return apiSuccess({
      branchScope: hasBranchFilter ? branchId : 'ALL',
      branchComparison: canViewFinance ? branchComparison : [],
      kpis: {
        totalPatients: parseInt(patientStats?.total_patients || 0, 10),
        todayPatients: parseInt(patientStats?.today_patients || 0, 10),
        waitingPatients: parseInt(queueStats?.waiting_patients || 0, 10),
        avgWaitTime: Math.round(queueStats?.avg_wait_time || 0),
        todayCollected: canViewFinance ? parseFloat(financialStats?.today_collected || 0) : null,
        totalCollected: canViewFinance ? totalCollected : null,
        totalExpenses: canViewFinance ? totalExpenses : null,
        netIncome: canViewFinance ? netIncome : null,
        profitMargin: canViewFinance ? profitMargin : null,
      },
      profitBreakdown: canViewFinance ? profitBreakdown : null,
      salesPurchasesTrend: canViewFinance ? salesPurchasesTrend : [],
      yearlyOverview: canViewFinance ? yearlyOverview : [],
      recentActivity: filteredActivity.slice(0, 6),
      upcomingAppointments,
      todayQueues,
      lowStockAlerts,
      expiryAlerts,
    });
  } catch (err) {
    console.error('Dashboard analytics error:', err);
    return apiError('Failed to load dashboard analytics: ' + err.message, err.status || 500);
  }
}
