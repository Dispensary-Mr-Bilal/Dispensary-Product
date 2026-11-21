// Module 10: Store Items & Issuance API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('procurement', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type'); // 'items' or 'issuances'

  try {
    if (type === 'issuances') {
      const issuances = await query(
        `SELECT si.*, u.full_name as issued_by_name
         FROM store_issuances si
         LEFT JOIN users u ON si.issued_by = u.id
         ORDER BY si.id DESC`
      );
      for (const iss of issuances) {
        iss.items = await query(`SELECT * FROM store_issue_items WHERE issuance_id = ?`, [iss.id]);
      }
      return apiSuccess(issuances);
    }

    const items = await query(`SELECT * FROM store_items WHERE is_active = 1 ORDER BY item_name ASC`);
    return apiSuccess(items);
  } catch (err) {
    return apiError(err.message, 500);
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
      const count = (countRows[0]?.count || 0) + 1;
      const itemCode = `STR-${String(count).padStart(3, '0')}`;

      const res = await query(
        `INSERT INTO store_items (item_code, item_name, category, current_qty, unit, min_reorder_level, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [itemCode, item_name, category, current_qty || 0, unit || 'Pcs', min_reorder_level || 20]
      );

      return apiSuccess({ id: res.insertId, itemCode }, 'Store item created', 201);
    }
  } catch (err) {
    return apiError(err.message, 400);
  }
}
