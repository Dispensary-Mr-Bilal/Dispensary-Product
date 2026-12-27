// Module 09: Journal Entries & General Ledger API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { postJournalEntry, reverseJournalEntry } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('finance', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const accountId = searchParams.get('accountId');
  const fromDate = searchParams.get('fromDate');
  const toDate = searchParams.get('toDate');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND je.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (fromDate) {
      whereClause += ` AND je.entry_date >= ?`;
      params.push(fromDate);
    }
    if (toDate) {
      whereClause += ` AND je.entry_date <= ?`;
      params.push(toDate);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM journal_entries je ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT je.*, u.full_name as created_by_name
      FROM journal_entries je
      LEFT JOIN users u ON je.created_by = u.id
      ${whereClause}
      ORDER BY je.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    } else {
      sql += ` LIMIT 50`;
    }

    const entries = await query(sql, dataParams);

    for (const jrn of entries) {
      jrn.lines = await query(
        `SELECT jel.*, coa.account_code, coa.account_name, coa.account_type
         FROM journal_entry_lines jel
         JOIN chart_of_accounts coa ON jel.account_id = coa.id
         WHERE jel.journal_entry_id = ?`,
        [jrn.id]
      );
    }

    return apiSuccess(entries, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    console.error('Fetch journals error:', err);
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('finance', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { entry_date, narration, lines, reference_type, reference_id, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);

    if (!narration || !lines || !Array.isArray(lines) || lines.length < 2) {
      return apiError('Narration and at least two journal lines (debit & credit) are required', 400);
    }

    const result = await withTransaction(async (conn) => {
      return await postJournalEntry(conn, {
        entryDate: entry_date || new Date().toISOString().split('T')[0],
        referenceType: reference_type || 'manual_entry',
        referenceId: reference_id || 'MANUAL',
        branchId: targetBranchId,
        narration,
        lines,
        createdBy: user.id,
      });
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'JOURNAL_POSTED',
      module: 'finance',
      recordId: result.journalEntryId,
      details: result,
    });

    return apiSuccess(result, 'Balanced journal entry posted successfully', 201);
  } catch (err) {
    console.error('Journal entry error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('finance', 'approve');
  if (!authorized) return apiError('Approval permission required to reverse posted journals', 403);

  try {
    const { id, action, reason } = await request.json();
    if (action !== 'reverse' || !id) return apiError('Valid id and action=reverse required', 400);
    const res = await withTransaction(async (conn) => {
      return await reverseJournalEntry(conn, { journalEntryId: id, reason, reversedBy: user.id });
    });
    await logAudit({ userId: user.id, userName: user.username, action: 'JOURNAL_REVERSED', module: 'finance', recordId: id, details: res });
    return apiSuccess(res, 'Journal entry reversed cleanly');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE() {
  return apiError('Posted financial journals are immutable and cannot be deleted. Use authorized reversal instead.', 403);
}
