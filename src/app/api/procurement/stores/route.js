// Module 10: Store Items & Issuance API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { attachChildrenBatch } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('procurement', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type'); // 'items' or 'issuances'
  const search = (searchParams.get('search') || '').trim();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    if (type === 'issuances') {
      let whereClause = 'WHERE 1=1';
      const params = [];
      if (search) {
        whereClause += ' AND (si.issue_number LIKE ? OR si.department LIKE ? OR si.requested_by LIKE ?)';
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }

      let total = null;
      if (isPaginated) {
        const [countRows] = await query(
          `SELECT COUNT(*) as total FROM store_issuances si ${whereClause}`,
          params
        );
        total = countRows?.total || 0;
      }

      let sql = `
        SELECT si.*, u.full_name as issued_by_name
        FROM store_issuances si
        LEFT JOIN users u ON si.issued_by = u.id
        ${whereClause}
        ORDER BY si.id DESC
      `;

      const dataParams = [...params];
      if (isPaginated) {
        sql += ` LIMIT ? OFFSET ?`;
        dataParams.push(limit, offset);
      }

      const issuances = await query(sql, dataParams);
      await attachChildrenBatch({
        parents: issuances,
        childSql: `SELECT * FROM store_issue_items WHERE issuance_id IN (__IDS__)`,
        fkField: 'issuance_id',
        targetProp: 'items',
      });
      return apiSuccess(issuances, 'Success', 200, isPaginated ? buildMeta(total) : null);
    }

    let whereClause = 'WHERE is_active = 1';
    const params = [];
    if (search) {
      whereClause += ' AND (item_code LIKE ? OR item_name LIKE ? OR category LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM store_items ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `SELECT * FROM store_items ${whereClause} ORDER BY item_name ASC`;
    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const items = await query(sql, dataParams);
    return apiSuccess(items, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('procurement', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();

    if (body.action === 'issue') {
      // Issue store items to a department
      const { department, requested_by, items, notes } = body;
      if (!department || !requested_by || !items || !Array.isArray(items) || items.length === 0) {
        return apiError('Department, requester, and items are required for issuance', 400);
      }

      const today = new Date().toISOString().split('T')[0];

      const result = await withTransaction(async (conn) => {
        const d = new Date();
        const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
        const [countRows] = await conn.query(
          `SELECT COUNT(*) as count FROM store_issuances WHERE issue_number LIKE ?`,
          [`ISS-${ym}-%`]
        );
        const count = (countRows[0]?.count || 0) + 1;
        const issueNumber = `ISS-${ym}-${String(count).padStart(4, '0')}`;

        const [issRes] = await conn.query(
          `INSERT INTO store_issuances (issue_number, department, requested_by, issued_by, issue_date, notes)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [issueNumber, department, requested_by, user.id, today, notes || null]
        );
        const issuanceId = issRes.insertId;

        for (const it of items) {
          // Deduct quantity from store items
          await conn.query(
            `UPDATE store_items SET current_qty = current_qty - ? WHERE id = ?`,
            [it.quantity, it.store_item_id]
          );

          await conn.query(
            `INSERT INTO store_issue_items (issuance_id, store_item_id, item_name, quantity_issued)
             VALUES (?, ?, ?, ?)`,
            [issuanceId, it.store_item_id, it.item_name, it.quantity]
          );
        }

        return { issuanceId, issueNumber };
      });

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'STORE_ISSUE',
        module: 'procurement',
        recordId: result.issuanceId,
        details: { department, issueNumber: result.issueNumber },
      });

      return apiSuccess(result, 'Consumables issued to department', 201);
    } else {
      // Create new store item master
      const { item_name, category, current_qty, unit, min_reorder_level } = body;

      const [countRows] = await query(`SELECT COUNT(*) as count FROM store_items`);
      const count = Number(countRows?.count || 0) + 1;
      const itemCode = `STR-${String(count).padStart(3, '0')}`;

      const res = await query(
        `INSERT INTO store_items (item_code, item_name, category, current_qty, unit, min_reorder_level, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [itemCode, item_name, category, current_qty || 0, unit || 'Pcs', min_reorder_level || 20]
      );

      return apiSuccess({ id: res.insertId, itemCode }, 'Store item created', 201);
    }
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
