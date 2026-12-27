// Module 09: Clinic Expenses API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { ExpenseSchema } from '@/lib/validation';
import { postJournalEntry } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('finance', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const category = searchParams.get('category');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND e.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }
    if (category) {
      whereClause += ` AND e.expense_category = ?`;
      params.push(category);
    }
    if (search) {
      whereClause += ` AND (e.expense_number LIKE ? OR e.payee LIKE ? OR e.description LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM expenses e ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT e.*, coa.account_name, coa.account_code, u.full_name as created_by_name
      FROM expenses e
      JOIN chart_of_accounts coa ON e.account_id = coa.id
      LEFT JOIN users u ON e.created_by = u.id
      ${whereClause}
      ORDER BY e.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const expenses = await query(sql, dataParams);
    return apiSuccess(expenses, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('finance', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = ExpenseSchema.parse(body);
    const branchId = await resolveWriteBranchId(request, user, body.branch_id);

    const today = new Date().toISOString().split('T')[0];

    const result = await withTransaction(async (conn) => {
      const d = new Date();
      const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
      const [countRows] = await conn.query(
        `SELECT COUNT(*) as count FROM expenses WHERE expense_number LIKE ?`,
        [`EXP-${ym}-%`]
      );
      const count = (countRows[0]?.count || 0) + 1;
      const expenseNumber = `EXP-${ym}-${String(count).padStart(4, '0')}`;

      const [expRes] = await conn.query(
        `INSERT INTO expenses (
          expense_number, expense_category, payee, amount, payment_method, account_id, branch_id, description, status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?)`,
        [
          expenseNumber,
          validated.expense_category,
          validated.payee,
          validated.amount,
          validated.payment_method,
          validated.account_id,
          branchId,
          validated.description || null,
          user.id,
        ]
      );
      const expenseId = expRes.insertId;

      // Fetch account code for the selected expense account
      const [accRows] = await conn.query(`SELECT account_code, account_name FROM chart_of_accounts WHERE id = ?`, [validated.account_id]);
      const expenseAccCode = accRows[0]?.account_code || '5070';
      const creditAccCode = validated.payment_method === 'cash' ? '1010' : '1020';

      // Post Balanced Journal Entry (Debit Expense, Credit Cash/Bank)
      const journalRes = await postJournalEntry(conn, {
        entryDate: today,
        referenceType: 'expense',
        referenceId: expenseNumber,
        branchId,
        narration: `Expense payout to ${validated.payee} for ${validated.expense_category}`,
        createdBy: user.id,
        lines: [
          {
            accountCode: expenseAccCode,
            debit: validated.amount,
            credit: 0,
            description: `${validated.expense_category} - Paid to ${validated.payee}`,
          },
          {
            accountCode: creditAccCode,
            debit: 0,
            credit: validated.amount,
            description: `Payment via ${validated.payment_method} for Expense ${expenseNumber}`,
          },
        ],
      });

      return { expenseId, expenseNumber, journalEntry: journalRes.entryNumber };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'EXPENSE_CREATE',
      module: 'finance',
      recordId: result.expenseId,
      details: result,
    });

    return apiSuccess(result, 'Expense recorded and journal posted successfully', 201);
  } catch (err) {
    console.error('Create expense error:', err);
    return apiError(err.message, err.status || 400);
  }
}
