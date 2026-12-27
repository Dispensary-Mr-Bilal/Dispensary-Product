// Central Historical Branch Reconciliation API (SuperAdmin / Central Admin only)
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { isCentralUser } from '@/lib/branch';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Strict allowlist of tables & branch column names (prevents SQL injection)
const RECONCILABLE_TABLES = {
  patients: { column: 'registration_branch_id', label: 'Patients (Registration Branch)' },
  doctors: { column: 'branch_id', label: 'Doctors' },
  employees: { column: 'branch_id', label: 'Employees' },
  appointments: { column: 'branch_id', label: 'Appointments' },
  queues: { column: 'branch_id', label: 'Reception Queues' },
  consultations: { column: 'branch_id', label: 'Consultations' },
  prescriptions: { column: 'branch_id', label: 'Prescriptions' },
  medicine_batches: { column: 'branch_id', label: 'Pharmacy Stock Batches' },
  stock_ledger: { column: 'branch_id', label: 'Pharmacy Stock Ledger' },
  lab_orders: { column: 'branch_id', label: 'Laboratory Orders' },
  invoices: { column: 'branch_id', label: 'Billing Invoices' },
  payments: { column: 'branch_id', label: 'Payments & Refunds' },
  cash_shifts: { column: 'branch_id', label: 'Cash Shifts' },
  expenses: { column: 'branch_id', label: 'Expenses' },
  journal_entries: { column: 'branch_id', label: 'Journal Entries' },
  purchase_orders: { column: 'branch_id', label: 'Purchase Orders' },
  goods_receipt_notes: { column: 'branch_id', label: 'Goods Receipt Notes' },
  supplier_payments: { column: 'branch_id', label: 'Supplier Payments' },
  patient_admissions: { column: 'branch_id', label: 'IPD Admissions' },
  service_requests: { column: 'branch_id', label: 'Clinical Service Requests' },
  attendance: { column: 'branch_id', label: 'HR Attendance' },
  payrolls: { column: 'branch_id', label: 'HR Payrolls' },
  leaves: { column: 'branch_id', label: 'HR Leaves' },
  assets: { column: 'branch_id', label: 'Fixed Assets' },
  crm_feedbacks: { column: 'branch_id', label: 'CRM Feedbacks' },
  crm_complaints: { column: 'branch_id', label: 'CRM Complaints' },
  crm_communications: { column: 'branch_id', label: 'CRM Communications' },
};

export async function GET() {
  const { authorized, user } = await authorize('administration', 'view');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }
  if (!isCentralUser(user)) {
    return apiError('Access forbidden: historical branch reconciliation requires central administration privileges.', 403);
  }

  try {
    const branches = await query(`SELECT id, name, code, status FROM branches ORDER BY id ASC`);
    const summary = [];

    for (const [table, meta] of Object.entries(RECONCILABLE_TABLES)) {
      try {
        const [cntRow] = await query(
          `SELECT COUNT(*) AS unassigned_count FROM \`${table}\` WHERE \`${meta.column}\` IS NULL`
        );
        const unassignedCount = Number(cntRow?.unassigned_count || 0);
        if (unassignedCount > 0) {
          summary.push({
            table,
            label: meta.label,
            column: meta.column,
            unassignedCount,
          });
        }
      } catch (err) {
        if (err?.code !== 'ER_BAD_FIELD_ERROR' && err?.code !== 'ER_NO_SUCH_TABLE') throw err;
      }
    }

    return apiSuccess({ branches, summary, totalUnassignedTables: summary.length });
  } catch (err) {
    return apiError('Failed to inspect unassigned branch records: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('administration', 'edit');
  if (!authorized) {
    return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);
  }
  if (!isCentralUser(user)) {
    return apiError('Access forbidden: historical branch reconciliation requires central administration privileges.', 403);
  }

  try {
    const { table, targetBranchId, recordIds } = await request.json();
    const meta = RECONCILABLE_TABLES[table];
    if (!meta) {
      return apiError('Invalid or non-reconcilable table specified.', 400);
    }

    const branchId = parseInt(targetBranchId, 10);
    if (!branchId) return apiError('Valid targetBranchId is required.', 400);

    const [branch] = await query(`SELECT id, name, status FROM branches WHERE id = ? LIMIT 1`, [branchId]);
    if (!branch) return apiError('Target branch not found.', 404);
    if (branch.status !== 'active') return apiError(`Target branch '${branch.name}' is inactive.`, 400);

    const updatedCount = await withTransaction(async (conn) => {
      if (Array.isArray(recordIds) && recordIds.length > 0) {
        const cleanIds = recordIds.map((id) => parseInt(id, 10)).filter((id) => Number.isInteger(id) && id > 0);
        if (cleanIds.length === 0) return 0;
        const placeholders = cleanIds.map(() => '?').join(',');
        const [res] = await conn.query(
          `UPDATE \`${table}\` SET \`${meta.column}\` = ? WHERE \`${meta.column}\` IS NULL AND id IN (${placeholders})`,
          [branchId, ...cleanIds]
        );
        return res.affectedRows || 0;
      }

      const [res] = await conn.query(
        `UPDATE \`${table}\` SET \`${meta.column}\` = ? WHERE \`${meta.column}\` IS NULL`,
        [branchId]
      );
      return res.affectedRows || 0;
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'BRANCH_HISTORICAL_RECONCILE',
      module: 'administration',
      details: { table, column: meta.column, targetBranchId: branchId, branchName: branch.name, updatedCount },
    });

    return apiSuccess({ table, targetBranchId: branchId, updatedCount }, `Assigned ${updatedCount} unassigned ${meta.label} record(s) to ${branch.name}`);
  } catch (err) {
    return apiError('Failed to reconcile historical branch records: ' + err.message, err.status || 500);
  }
}
