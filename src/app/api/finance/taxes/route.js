// Configurable Tax Codes API (Inactive by default; zero invented rates)
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const { authorized, user } = await authorize('finance', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);
  try {
    return apiSuccess(await query(`SELECT * FROM tax_codes ORDER BY id DESC`));
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('finance', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);
  try {
    const { tax_code, tax_name, tax_type = 'exempt', rate_percent = 0, is_inclusive = false, effective_from, effective_to = null, account_code = '2030' } = await request.json();
    if (!tax_code || !tax_name || !effective_from) {
      return apiError('tax_code, tax_name, and effective_from are required', 400);
    }
    const ins = await query(
      `INSERT INTO tax_codes (tax_code, tax_name, tax_type, rate_percent, is_inclusive, effective_from, effective_to, account_code, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [tax_code.trim().toUpperCase(), tax_name.trim(), tax_type, Number(rate_percent || 0), is_inclusive ? 1 : 0, effective_from, effective_to, account_code]
    );
    await logAudit({ userId: user.id, userName: user.username, action: 'TAX_CODE_CREATED', module: 'finance', recordId: ins.insertId, details: { tax_code, rate_percent } });
    return apiSuccess({ id: ins.insertId, is_active: 0 }, 'Tax code created (inactive until approved)', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('finance', 'approve');
  if (!authorized) return apiError('Approval permission required to activate/deactivate tax codes', 403);
  try {
    const { id, is_active } = await request.json();
    if (!id) return apiError('Tax code id is required', 400);
    await query(`UPDATE tax_codes SET is_active = ? WHERE id = ?`, [is_active ? 1 : 0, id]);
    await logAudit({ userId: user.id, userName: user.username, action: is_active ? 'TAX_CODE_ACTIVATED' : 'TAX_CODE_DEACTIVATED', module: 'finance', recordId: id });
    return apiSuccess({ id, is_active: is_active ? 1 : 0 }, 'Tax code status updated');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
