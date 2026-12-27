// Module 12: Fixed Assets & Maintenance API Route Handler (Workflow G)
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { AssetSchema } from '@/lib/validation';
import { postJournalEntry } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('assets', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const category = searchParams.get('category');
  const status = searchParams.get('status');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (category) {
      whereClause += ` AND category = ?`;
      params.push(category);
    }
    if (status) {
      whereClause += ` AND status = ?`;
      params.push(status);
    }
    if (search) {
      whereClause += ` AND (asset_code LIKE ? OR asset_name LIKE ? OR location LIKE ? OR custodian LIKE ?)`;
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM assets ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `SELECT * FROM assets ${whereClause} ORDER BY id DESC`;
    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const assets = await query(sql, dataParams);
    for (const a of assets) {
      a.maintenances = await query(
        `SELECT * FROM asset_maintenances WHERE asset_id = ? ORDER BY maintenance_date DESC`,
        [a.id]
      );
    }
    return apiSuccess(assets, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('assets', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();

    if (body.action === 'maintenance') {
      // Record Maintenance / Calibration
      const { asset_id, maintenance_type, maintenance_date, performed_by, cost, description, next_due_date } = body;
      const res = await query(
        `INSERT INTO asset_maintenances (
          asset_id, maintenance_type, maintenance_date, performed_by, cost, description, next_due_date, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'completed')`,
        [asset_id, maintenance_type || 'routine', maintenance_date || new Date().toISOString().split('T')[0], performed_by, cost || 0, description || null, next_due_date || null]
      );
      return apiSuccess({ id: res.insertId }, 'Maintenance logged successfully', 201);
    }

    const validated = AssetSchema.parse(body);
    const targetBranchId = await resolveWriteBranchId(request, user, body.branch_id);

    const [countRows] = await query(`SELECT COUNT(*) as count FROM assets`);
    const count = (countRows?.count || 0) + 1;
    const assetCode = `AST-${String(count).padStart(3, '0')}`;

    const result = await withTransaction(async (conn) => {
      let res;
      try {
        [res] = await conn.query(
          `INSERT INTO assets (
            asset_code, branch_id, asset_name, category, location, custodian, serial_number,
            purchase_date, in_service_date, purchase_cost, useful_life_years, useful_life_months, salvage_value, current_book_value, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_use')`,
          [
            assetCode,
            targetBranchId,
            validated.asset_name,
            validated.category,
            validated.location,
            validated.custodian || null,
            validated.serial_number || null,
            validated.purchase_date,
            body.in_service_date || validated.purchase_date,
            validated.purchase_cost,
            validated.useful_life_years,
            (validated.useful_life_years || 5) * 12,
            validated.salvage_value,
            validated.purchase_cost,
          ]
        );
      } catch (colErr) {
        if (colErr.code !== 'ER_BAD_FIELD_ERROR') throw colErr;
        [res] = await conn.query(
          `INSERT INTO assets (
            asset_code, asset_name, category, location, custodian, serial_number,
            purchase_date, purchase_cost, useful_life_years, salvage_value, current_book_value, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_use')`,
          [
            assetCode,
            validated.asset_name,
            validated.category,
            validated.location,
            validated.custodian || null,
            validated.serial_number || null,
            validated.purchase_date,
            validated.purchase_cost,
            validated.useful_life_years,
            validated.salvage_value,
            validated.purchase_cost,
          ]
        );
      }
      const assetAcc = String(validated.category || '').toLowerCase().includes('furniture') ? '1520' : '1510';
      const settleAcc = body.settlement_account === '2010' ? '2010' : (body.settlement_account === '1010' ? '1010' : '1020');
      if (Number(validated.purchase_cost) > 0) {
        await postJournalEntry(conn, {
          entryDate: validated.purchase_date || new Date().toISOString().split('T')[0],
          referenceType: 'asset_acquisition',
          sourceModule: 'assets',
          sourceEvent: 'ASSET_CAPITALIZED',
          referenceId: assetCode,
          idempotencyKey: `asset_acq_${res.insertId}`,
          narration: `Capitalization of fixed asset ${assetCode} (${validated.asset_name})`,
          createdBy: user.id,
          lines: [
            { accountCode: assetAcc, debit: validated.purchase_cost, credit: 0, description: `Asset ${assetCode} capitalized` },
            { accountCode: settleAcc, debit: 0, credit: validated.purchase_cost, description: `Settlement for ${assetCode}` },
          ],
        });
      }
      return res;
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ASSET_REGISTER',
      module: 'assets',
      recordId: result.insertId,
      details: { assetCode, name: validated.asset_name },
    });

    return apiSuccess({ id: result.insertId, assetCode }, 'Fixed asset registered successfully', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('assets', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { id, action, depreciation_amount, period_id } = await request.json();

    if (action === 'depreciate') {
      const depAmt = parseFloat(depreciation_amount || 0);
      if (depAmt <= 0) return apiError('Valid depreciation amount required', 400);

      const depRes = await withTransaction(async (conn) => {
        const [assetRows] = await conn.query(`SELECT * FROM assets WHERE id = ? FOR UPDATE`, [id]);
        if (!assetRows.length) throw new Error('Asset not found');
        const asset = assetRows[0];
        const minBook = parseFloat(asset.salvage_value || 0);
        const curBook = parseFloat(asset.current_book_value);
        if (curBook - depAmt < minBook - 0.01) {
          throw new Error(`Depreciation (${depAmt}) would reduce book value below salvage value (${minBook})`);
        }
        const newBookValue = Math.max(minBook, curBook - depAmt);
        const newAccum = parseFloat(asset.accumulated_depreciation || 0) + depAmt;

        if (period_id) {
          const [dup] = await conn.query(`SELECT id FROM asset_depreciation_runs WHERE asset_id = ? AND period_id = ? LIMIT 1`, [id, period_id]);
          if (dup.length) throw new Error(`Depreciation already posted for asset ${asset.asset_code} in period #${period_id}`);
        }

        const jRes = await postJournalEntry(conn, {
          entryDate: new Date().toISOString().split('T')[0],
          referenceType: 'depreciation',
          sourceModule: 'assets',
          sourceEvent: 'ASSET_DEPRECIATED',
          referenceId: asset.asset_code,
          idempotencyKey: period_id ? `dep_${id}_${period_id}` : null,
          narration: `Depreciation for ${asset.asset_code} (${asset.asset_name})`,
          createdBy: user.id,
          lines: [
            { accountCode: '5050', debit: depAmt, credit: 0, description: `Depreciation expense on ${asset.asset_code}` },
            { accountCode: '1590', debit: 0, credit: depAmt, description: `Accumulated depreciation on ${asset.asset_code}` },
          ],
        });

        await conn.query(
          `UPDATE assets SET current_book_value = ?, accumulated_depreciation = ? WHERE id = ?`,
          [newBookValue, newAccum, id]
        );
        if (period_id) {
          await conn.query(
            `INSERT INTO asset_depreciation_runs (asset_id, period_id, depreciation_amount, journal_entry_id, created_by) VALUES (?, ?, ?, ?, ?)`,
            [id, period_id, depAmt, jRes.journalEntryId, user.id]
          );
        }
        return { newBookValue, newAccum, journalEntry: jRes.entryNumber };
      });

      return apiSuccess(depRes, 'Depreciation applied and posted to GL');
    }

    if (action === 'dispose') {
      const dispRes = await withTransaction(async (conn) => {
        const [assetRows] = await conn.query(`SELECT * FROM assets WHERE id = ? FOR UPDATE`, [id]);
        if (!assetRows.length) throw new Error('Asset not found');
        const asset = assetRows[0];
        if (asset.status === 'disposed') throw new Error('Asset is already disposed');
        const cost = parseFloat(asset.purchase_cost || 0);
        const accum = parseFloat(asset.accumulated_depreciation || 0);
        const nbv = Math.max(0, cost - accum);
        const assetAcc = String(asset.category || '').toLowerCase().includes('furniture') ? '1520' : '1510';
        const lines = [{ accountCode: assetAcc, debit: 0, credit: cost, description: `Derecognize ${asset.asset_code} cost` }];
        if (accum > 0) lines.push({ accountCode: '1590', debit: accum, credit: 0, description: `Derecognize ${asset.asset_code} accum. depr.` });
        if (nbv > 0) lines.push({ accountCode: '5070', debit: nbv, credit: 0, description: `Disposal loss/write-off on ${asset.asset_code}` });
        const jRes = cost > 0 ? await postJournalEntry(conn, {
          entryDate: new Date().toISOString().split('T')[0],
          referenceType: 'asset_disposal',
          sourceModule: 'assets',
          sourceEvent: 'ASSET_DISPOSED',
          referenceId: asset.asset_code,
          idempotencyKey: `asset_disp_${id}`,
          narration: `Asset disposal derecognition for ${asset.asset_code}`,
          createdBy: user.id,
          lines,
        }) : null;
        await conn.query(`UPDATE assets SET status = 'disposed', current_book_value = 0 WHERE id = ?`, [id]);
        return { journalEntry: jRes?.entryNumber || null };
      });
      return apiSuccess(dispRes, 'Asset disposed and derecognized');
    }

    return apiError('Invalid asset action', 400);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('assets', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Asset ID is required', 400);

    const [existing] = await query(`SELECT * FROM assets WHERE id = ?`, [id]);
    if (!existing) return apiError('Asset not found', 404);

    const conflicts = [];
    const depRes = await query(`SELECT COUNT(*) as cnt FROM asset_depreciation_runs WHERE asset_id = ?`, [id]);
    const depCnt = Number(depRes[0]?.cnt || 0);
    if (depCnt > 0) conflicts.push(`Depreciation Runs (${depCnt})`);

    const maintRes = await query(`SELECT COUNT(*) as cnt FROM asset_maintenances WHERE asset_id = ?`, [id]);
    const maintCnt = Number(maintRes[0]?.cnt || 0);
    if (maintCnt > 0) conflicts.push(`Maintenance Records (${maintCnt})`);

    const jRes = await query(
      `SELECT COUNT(*) as cnt FROM journal_entries WHERE reference_id = ? AND reference_type LIKE '%asset%'`,
      [existing.asset_code]
    );
    const jCnt = Number(jRes[0]?.cnt || 0);
    if (jCnt > 0) conflicts.push(`General Ledger Journals (${jCnt})`);

    if (conflicts.length > 0) {
      return apiError(
        `Cannot permanently delete asset "${existing.asset_name}" (${existing.asset_code}). ` +
        `Linked accounting or maintenance records exist: ${conflicts.join(', ')}. ` +
        `Please use the authorized Dispose Asset action instead to derecognize capitalized assets.`,
        409
      );
    }

    const delRes = await query(`DELETE FROM assets WHERE id = ?`, [id]);
    if (delRes.affectedRows === 0) {
      return apiError('Asset record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ASSET_DELETE_PERMANENT',
      module: 'assets',
      recordId: id,
      details: { asset_code: existing.asset_code, asset_name: existing.asset_name },
    });

    return apiSuccess({ id, asset_code: existing.asset_code }, `Asset "${existing.asset_name}" permanently deleted successfully.`);
  } catch (err) {
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete asset due to existing relational database references. Dispose or deactivate it instead.', 409);
    }
    return apiError(err.message, err.status || 500);
  }
}
