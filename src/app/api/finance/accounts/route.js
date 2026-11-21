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
    const accounts = await query(
      `SELECT * FROM chart_of_accounts WHERE is_active = 1 ORDER BY account_code ASC`
    );
    return apiSuccess(accounts);
  } catch (err) {
    return apiError(err.message, 500);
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
    return apiError(err.message, 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('finance', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { id, account_name, parent_id } = await request.json();
    if (!id || !account_name) {
      return apiError('Account ID and name are required', 400);
    }

    const [account] = await query(`SELECT * FROM chart_of_accounts WHERE id = ?`, [id]);
    if (!account) return apiError('Account not found', 404);

    await query(
      `UPDATE chart_of_accounts SET account_name = ?, parent_id = ? WHERE id = ?`,
      [account_name.trim(), parent_id || null, id]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ACCOUNT_UPDATED',
      module: 'finance',
      recordId: id,
      details: { account_name, parent_id },
    });

    return apiSuccess({ id, account_name }, 'Account updated successfully');
  } catch (err) {
    return apiError(err.message, 400);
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

    if (parseFloat(account.current_balance) !== 0) {
      return apiError('Cannot deactivate account with a non-zero balance', 400);
    }

    const [journalLines] = await query(`SELECT COUNT(*) as count FROM journal_items WHERE account_id = ?`, [id]);
    if (journalLines && journalLines[0]?.count > 0) {
      return apiError('Cannot deactivate account with historical journal transactions', 400);
    }

    await query(`UPDATE chart_of_accounts SET is_active = 0 WHERE id = ?`, [id]);

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ACCOUNT_DEACTIVATED',
      module: 'finance',
      recordId: id,
      details: { account_code: account.account_code },
    });

    return apiSuccess(null, 'Account deactivated successfully');
  } catch (err) {
    return apiError(err.message, 400);
  }
}
