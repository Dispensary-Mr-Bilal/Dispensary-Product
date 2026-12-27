// Module 08: Cash Shifts Opening & Closing Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('billing', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const activeOnly = searchParams.get('active');

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let sql = `SELECT * FROM cash_shifts WHERE 1=1`;
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      sql += ` AND branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (activeOnly) {
      sql += ` AND cashier_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1`;
      params.push(user.id);
    } else {
      sql += ` ORDER BY id DESC LIMIT 30`;
    }

    const shifts = await query(sql, params);
    return apiSuccess(activeOnly ? (shifts[0] || null) : shifts);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('billing', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { opening_amount, notes, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);

    const existingOpen = await query(
      `SELECT id FROM cash_shifts WHERE cashier_id = ? AND status = 'open' LIMIT 1`,
      [user.id]
    );

    if (existingOpen && existingOpen.length > 0) {
      return apiError('You already have an open cash shift. Please close it before opening a new one.', 400);
    }

    const today = new Date().toISOString().split('T')[0];

    const result = await query(
      `INSERT INTO cash_shifts (cashier_id, branch_id, cashier_name, shift_date, opening_amount, status, notes)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`,
      [user.id, targetBranchId, user.fullName || user.username, today, parseFloat(opening_amount || 0), notes || null]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'CASH_SHIFT_OPEN',
      module: 'billing',
      recordId: result.insertId,
      details: { opening_amount },
    });

    return apiSuccess({ id: result.insertId }, 'Cash shift opened successfully', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('billing', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { closing_amount, notes } = await request.json();

    const shifts = await query(
      `SELECT * FROM cash_shifts WHERE cashier_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1`,
      [user.id]
    );

    if (!shifts || shifts.length === 0) {
      return apiError('No active open cash shift found for current user', 404);
    }

    const shift = shifts[0];

    // Calculate cash collections during this shift
    const [collections] = await query(
      `SELECT COALESCE(SUM(amount), 0) as total_cash
       FROM payments
       WHERE cashier_id = ? AND payment_method = 'cash' AND created_at >= ?`,
      [user.id, shift.opened_at]
    );

    const shiftCashCollected = parseFloat(collections?.total_cash || 0);
    const openingAmt = parseFloat(shift.opening_amount || 0);
    const systemExpected = openingAmt + shiftCashCollected;
    const actualClosing = parseFloat(closing_amount || 0);
    const discrepancy = actualClosing - systemExpected;

    await query(
      `UPDATE cash_shifts SET
        closing_amount = ?,
        system_expected_cash = ?,
        discrepancy = ?,
        status = 'closed',
        closed_at = NOW(),
        notes = ?
       WHERE id = ?`,
      [actualClosing, systemExpected, discrepancy, notes || shift.notes, shift.id]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'CASH_SHIFT_CLOSE',
      module: 'billing',
      recordId: shift.id,
      details: { openingAmt, shiftCashCollected, systemExpected, actualClosing, discrepancy },
    });

    return apiSuccess({
      shiftId: shift.id,
      openingAmount: openingAmt,
      cashCollected: shiftCashCollected,
      systemExpectedCash: systemExpected,
      closingAmount: actualClosing,
      discrepancy,
    }, 'Cash shift closed successfully');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
