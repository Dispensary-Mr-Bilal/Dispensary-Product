// Module 16: System Audit & Activity Logs API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('administration', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const moduleParam = searchParams.get('module');
  const actionParam = searchParams.get('action');

  try {
    let sql = `SELECT * FROM audit_logs WHERE 1=1`;
    const params = [];

    if (moduleParam) {
      sql += ` AND module = ?`;
      params.push(moduleParam);
    }
    if (actionParam) {
      sql += ` AND action = ?`;
      params.push(actionParam);
    }

    sql += ` ORDER BY id DESC LIMIT 100`;

    const logs = await query(sql, params);
    return apiSuccess(logs);
  } catch (err) {
    return apiError(err.message, 500);
  }
}
