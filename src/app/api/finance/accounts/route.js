// Module 09: Chart of Accounts API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('finance', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === '1';
    const accounts = await query(
      `SELECT * FROM chart_of_accounts WHERE ${includeInactive ? '1=1' : 'is_active = 1'} ORDER BY account_code ASC`
    );
    return apiSuccess(accounts);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('finance', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { account_code, account_name, account_type, parent_id } = await request.json();

    if (!account_code || !account_name || !account_type) {
      return apiError('Account code, name, and type are required', 400);
    }

    const result = await query(
      `INSERT INTO chart_of_accounts (account_code, account_name, account_type, parent_id, current_balance)
       VALUES (?, ?, ?, ?, 0.00)`,
      [account_code, account_name, account_type, parent_id || null]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ACCOUNT_CREATE',
      module: 'finance',
      recordId: result.insertId,
      details: { account_code, account_name, account_type },
    });

    return apiSuccess({ id: result.insertId }, 'Account created successfully', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('finance', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { id, account_name, parent_id, is_active } = await request.json();
    if (!id) {
      return apiError('Account ID is required', 400);
    }

    const [account] = await query(`SELECT * FROM chart_of_accounts WHERE id = ?`, [id]);
    if (!account) return apiError('Account not found', 404);

    const updates = [];
    const params = [];
    if (account_name !== undefined) {
      if (!String(account_name).trim()) return apiError('Account name cannot be empty', 400);
      updates.push('account_name = ?');
      params.push(String(account_name).trim());
    }
    if (parent_id !== undefined) {
      updates.push('parent_id = ?');
      params.push(parent_id || null);
    }
    if (is_active !== undefined) {
      updates.push('is_active = ?');
      params.push(is_active ? 1 : 0);
    }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE chart_of_accounts SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ACCOUNT_UPDATED',
      module: 'finance',
      recordId: id,
      details: { account_name, parent_id, is_active },
    });

    return apiSuccess({ id, account_name: account_name ?? account.account_name }, 'Account updated successfully');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('finance', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Account ID is required', 400);

    const [account] = await query(`SELECT * FROM chart_of_accounts WHERE id = ?`, [id]);
    if (!account) return apiError('Account not found', 404);

    const conflicts = [];
    if (parseFloat(account.current_balance || 0) !== 0) {
      conflicts.push(`Non-zero current balance (${account.current_balance})`);
    }

    const [journalLines] = await query(`SELECT COUNT(*) as count FROM journal_entry_lines WHERE account_id = ?`, [id]);
    if (journalLines && Number(journalLines.count) > 0) {
      conflicts.push(`Posted Journal Lines (${journalLines.count})`);
    }

    const [childAccounts] = await query(`SELECT COUNT(*) as count FROM chart_of_accounts WHERE parent_id = ?`, [id]);
    if (childAccounts && Number(childAccounts.count) > 0) {
      conflicts.push(`Child Sub-Accounts (${childAccounts.count})`);
    }

    const [expenseRefs] = await query(`SELECT COUNT(*) as count FROM expenses WHERE account_id = ?`, [id]);
    if (expenseRefs && Number(expenseRefs.count) > 0) {
      conflicts.push(`Expenses (${expenseRefs.count})`);
    }

    const [openingRefs] = await query(`SELECT COUNT(*) as count FROM opening_balances WHERE account_code = ?`, [account.account_code]);
    if (openingRefs && Number(openingRefs.count) > 0) {
      conflicts.push(`Opening Balances (${openingRefs.count})`);
    }

    const [reconRefs] = await query(`SELECT COUNT(*) as count FROM bank_reconciliations WHERE account_code = ?`, [account.account_code]);
    if (reconRefs && Number(reconRefs.count) > 0) {
      conflicts.push(`Bank Reconciliations (${reconRefs.count})`);
    }

    const [transferRefs] = await query(
      `SELECT COUNT(*) as count FROM fund_transfers WHERE from_account_code = ? OR to_account_code = ?`,
      [account.account_code, account.account_code]
    );
    if (transferRefs && Number(transferRefs.count) > 0) {
      conflicts.push(`Fund Transfers (${transferRefs.count})`);
    }

    if (conflicts.length > 0) {
      return apiError(
        `Cannot permanently delete ledger account "${account.account_name}" (${account.account_code}). ` +
        `Financial ledger dependencies exist: ${conflicts.join(', ')}. ` +
        `To preserve double-entry accounting integrity, please deactivate the account instead.`,
        409
      );
    }

    const delRes = await query(`DELETE FROM chart_of_accounts WHERE id = ?`, [id]);
    if (delRes.affectedRows === 0) {
      return apiError('Chart of accounts record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ACCOUNT_DELETE_PERMANENT',
      module: 'finance',
      recordId: id,
      details: { account_code: account.account_code, account_name: account.account_name },
    });

    return apiSuccess({ id, account_code: account.account_code }, `Ledger account "${account.account_name}" permanently deleted successfully.`);
  } catch (err) {
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete ledger account due to linked accounting records. Deactivate the account instead.', 409);
    }
    return apiError(err.message, err.status || 500);
  }
}
