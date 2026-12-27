// Module 11: Payroll & Accounting Posting API Route Handler (Workflow F)
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { postJournalEntry } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('hr', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const month = searchParams.get('month');
  const year = searchParams.get('year') || new Date().getFullYear();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE p.year = ?';
    const params = [year];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND COALESCE(p.branch_id, e.branch_id) = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (month) {
      whereClause += ` AND p.month = ?`;
      params.push(month);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM payrolls p JOIN employees e ON p.employee_id = e.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT p.*, e.employee_code, e.first_name, e.last_name, e.designation, e.department,
             u.full_name as approved_by_name
      FROM payrolls p
      JOIN employees e ON p.employee_id = e.id
      LEFT JOIN users u ON p.approved_by = u.id
      ${whereClause}
      ORDER BY p.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const records = await query(sql, dataParams);
    return apiSuccess(records, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('hr', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { month, year, records, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);

    if (!month || !year) {
      return apiError('Month and year are required', 400);
    }

    // Auto-generate draft payroll for all active employees if records not specified
    let employeeList = records;
    if (!employeeList || !Array.isArray(employeeList) || employeeList.length === 0) {
      const emps = await query(`SELECT id, basic_salary FROM employees WHERE status = 'active'`);
      employeeList = emps.map(e => ({
        employee_id: e.id,
        basic_salary: parseFloat(e.basic_salary),
        allowances: 0,
        deductions: 0,
      }));
    }

    for (const rec of employeeList) {
      const basic = parseFloat(rec.basic_salary || 0);
      const allow = parseFloat(rec.allowances || 0);
      const deduct = parseFloat(rec.deductions || 0);
      const net = Math.max(0, basic + allow - deduct);

      const payrollNumber = `PR-${year}${String(month).padStart(2, '0')}-${String(rec.employee_id).padStart(3, '0')}`;

      await query(
        `INSERT INTO payrolls (
          payroll_number, employee_id, branch_id, month, year, basic_salary, allowances, deductions, net_salary, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')
        ON DUPLICATE KEY UPDATE 
          branch_id = VALUES(branch_id), basic_salary = VALUES(basic_salary), allowances = VALUES(allowances), deductions = VALUES(deductions),
          net_salary = VALUES(net_salary)`,
        [payrollNumber, rec.employee_id, targetBranchId, month, year, basic, allow, deduct, net]
      );
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PAYROLL_GENERATED',
      module: 'hr',
      details: { month, year, totalRecords: employeeList.length },
    });

    return apiSuccess(null, `Payroll generated for period ${month}/${year}`);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('hr', 'approve');
  if (!authorized) return apiError('Approval permission required for payroll processing', 403);

  try {
    const { month, year, action } = await request.json(); // action = 'approve' or 'pay'

    if (!month || !year) return apiError('Month and year required', 400);

    const today = new Date().toISOString().split('T')[0];

    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        `SELECT SUM(net_salary) as total_payout, SUM(deductions) as total_deductions, SUM(basic_salary + allowances) as total_gross, COUNT(*) as count 
         FROM payrolls WHERE month = ? AND year = ?`,
        [month, year]
      );
      const totalPayout = parseFloat(rows[0]?.total_payout || 0);
      const totalDeductions = parseFloat(rows[0]?.total_deductions || 0);
      const totalGross = parseFloat(rows[0]?.total_gross || totalPayout);
      const refId = `PR-${year}${String(month).padStart(2, '0')}`;

      if (action === 'pay') {
        const [paidCheck] = await conn.query(
          `SELECT COUNT(*) AS cnt, MAX(accrual_journal_id) AS accJrn FROM payrolls WHERE month = ? AND year = ? AND status = 'paid'`,
          [month, year]
        );
        if ((paidCheck[0]?.cnt || 0) > 0) {
          throw new Error(`Payroll for ${month}/${year} has already been paid`);
        }
        const [accCheck] = await conn.query(
          `SELECT MAX(accrual_journal_id) AS accJrn FROM payrolls WHERE month = ? AND year = ?`,
          [month, year]
        );
        const alreadyAccrued = Boolean(accCheck[0]?.accJrn);

        // If accrued at approval: Debit 2020 (Accrued Payroll), Credit 1020 (Bank).
        // Legacy unaccrued fallback: Debit 5020, Credit 1020.
        const journalRes = await postJournalEntry(conn, {
          entryDate: today,
          referenceType: 'payroll_payment',
          sourceModule: 'hr',
          sourceEvent: 'PAYROLL_PAID',
          referenceId: refId,
          idempotencyKey: `payroll_pay_${refId}`,
          narration: `Payroll disbursement for period ${month}/${year} (${rows[0]?.count} employees)`,
          createdBy: user.id,
          lines: [
            {
              accountCode: alreadyAccrued ? '2020' : '5020',
              debit: totalPayout,
              credit: 0,
              description: alreadyAccrued ? `Settle accrued salaries ${month}/${year}` : `Staff salaries expense ${month}/${year}`,
            },
            {
              accountCode: '1020',
              debit: 0,
              credit: totalPayout,
              description: `Bank disbursement for payroll ${month}/${year}`,
            },
          ],
        });

        await conn.query(
          `UPDATE payrolls SET status = 'paid', approved_by = COALESCE(approved_by, ?), paid_at = NOW(), payment_journal_id = ? WHERE month = ? AND year = ?`,
          [user.id, journalRes.journalEntryId, month, year]
        );

        return { totalPayout, journalEntry: journalRes.entryNumber };
      } else {
        // Approval posts Payroll Accrual: Debit 5020 (Gross), Credit 2020 (Net Payable), Credit 2050 (Deductions)
        const lines = [
          { accountCode: '5020', debit: totalGross, credit: 0, description: `Accrued salary expense ${month}/${year}` },
          { accountCode: '2020', debit: 0, credit: totalPayout, description: `Accrued net salaries payable ${month}/${year}` },
        ];
        if (totalDeductions > 0) {
          lines.push({ accountCode: '2050', debit: 0, credit: totalDeductions, description: `Payroll withholdings payable ${month}/${year}` });
        }
        const journalRes = totalGross > 0 ? await postJournalEntry(conn, {
          entryDate: today,
          referenceType: 'payroll_accrual',
          sourceModule: 'hr',
          sourceEvent: 'PAYROLL_APPROVED',
          referenceId: refId,
          idempotencyKey: `payroll_accrual_${refId}`,
          narration: `Payroll accrual for period ${month}/${year} (${rows[0]?.count} employees)`,
          createdBy: user.id,
          approvedBy: user.id,
          lines,
        }) : null;

        await conn.query(
          `UPDATE payrolls SET status = 'approved', approved_by = ?, accrual_journal_id = ? WHERE month = ? AND year = ?`,
          [user.id, journalRes?.journalEntryId || null, month, year]
        );
        return { totalPayout, totalDeductions, journalEntry: journalRes?.entryNumber || null };
      }
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: action === 'pay' ? 'PAYROLL_DISBURSED' : 'PAYROLL_APPROVED',
      module: 'hr',
      details: { month, year, ...result },
    });

    return apiSuccess(result, `Payroll successfully ${action === 'pay' ? 'paid and posted to accounting' : 'approved'}`);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
