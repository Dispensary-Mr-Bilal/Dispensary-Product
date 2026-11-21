// Module 12: Fixed Assets & Maintenance API Route Handler (Workflow G)
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { AssetSchema } from '@/lib/validation';
import { postJournalEntry } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('assets', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const assets = await query(`SELECT * FROM assets ORDER BY id DESC`);
    for (const a of assets) {
      a.maintenances = await query(
        `SELECT * FROM asset_maintenances WHERE asset_id = ? ORDER BY maintenance_date DESC`,
        [a.id]
      );
    }
    return apiSuccess(assets);
  } catch (err) {
    return apiError(err.message, 500);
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

    const [countRows] = await query(`SELECT COUNT(*) as count FROM assets`);
    const count = (countRows?.count || 0) + 1;
    const assetCode = `AST-${String(count).padStart(3, '0')}`;

    const result = await query(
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
        validated.purchase_cost, // initial book value equals purchase cost
      ]
    );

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
    return apiError(err.message, 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('assets', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { id, action, depreciation_amount } = await request.json();

    if (action === 'depreciate') {
      const depAmt = parseFloat(depreciation_amount || 0);
      if (depAmt <= 0) return apiError('Valid depreciation amount required', 400);

      const [asset] = await query(`SELECT * FROM assets WHERE id = ?`, [id]);
      if (!asset) return apiError('Asset not found', 404);

      const newBookValue = Math.max(0, parseFloat(asset.current_book_value) - depAmt);
      await query(`UPDATE assets SET current_book_value = ? WHERE id = ?`, [newBookValue, id]);

      return apiSuccess({ newBookValue }, 'Depreciation applied');
    }

    if (action === 'dispose') {
      await query(`UPDATE assets SET status = 'disposed' WHERE id = ?`, [id]);
      return apiSuccess(null, 'Asset marked as disposed');
    }

    return apiError('Invalid asset action', 400);
  } catch (err) {
    return apiError(err.message, 400);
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

    await query(`UPDATE assets SET status = 'disposed' WHERE id = ?`, [id]);

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'ASSET_DEACTIVATED',
      module: 'assets',
      recordId: id,
      details: { asset_code: existing.asset_code },
    });

    return apiSuccess(null, 'Asset marked as disposed/deactivated');
  } catch (err) {
    return apiError(err.message, 400);
  }
}
