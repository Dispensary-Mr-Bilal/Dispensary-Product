// Module 16: System Audit & Activity Logs API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { parsePaginationParams } from '@/lib/pagination';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('administration', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const moduleParam = searchParams.get('module');
  const actionParam = searchParams.get('action');
  const userIdParam = searchParams.get('userId');
  const search = (searchParams.get('search') || '').trim();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (moduleParam) {
      whereClause += ` AND module = ?`;
      params.push(moduleParam);
    }
    if (actionParam) {
      whereClause += ` AND action = ?`;
      params.push(actionParam);
    }
    if (userIdParam && /^\d+$/.test(userIdParam)) {
      whereClause += ` AND user_id = ?`;
      params.push(Number(userIdParam));
    }
    if (search) {
      whereClause += ` AND (user_name LIKE ? OR action LIKE ? OR module LIKE ? OR record_id LIKE ?)`;
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM audit_logs ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `SELECT * FROM audit_logs ${whereClause} ORDER BY id DESC`;
    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    } else {
      sql += ` LIMIT 100`;
    }

    const logs = await query(sql, dataParams);
    return apiSuccess(logs, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}
