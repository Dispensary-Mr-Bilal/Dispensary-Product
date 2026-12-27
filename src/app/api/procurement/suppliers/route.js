// Module 10: Suppliers Master API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { SupplierSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('procurement', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === '1';
    const suppliers = await query(`SELECT * FROM suppliers WHERE ${includeInactive ? '1=1' : 'is_active = 1'} ORDER BY supplier_name ASC`);
    return apiSuccess(suppliers);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('procurement', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = SupplierSchema.parse(body);

    const [countRows] = await query(`SELECT COUNT(*) as count FROM suppliers`);
    const count = (countRows?.count || 0) + 1;
    const supplierCode = `SUP-${String(count).padStart(3, '0')}`;

    const result = await query(
      `INSERT INTO suppliers (
        supplier_code, supplier_name, contact_person, phone, email, address, tax_number, balance
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0.00)`,
      [
        supplierCode,
        validated.supplier_name,
        validated.contact_person || null,
        validated.phone,
        validated.email || null,
        validated.address || null,
        validated.tax_number || null,
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SUPPLIER_CREATE',
      module: 'procurement',
      recordId: result.insertId,
      details: { supplierCode, name: validated.supplier_name },
    });

    return apiSuccess({ id: result.insertId, supplierCode }, 'Supplier registered successfully', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('procurement', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, supplier_name, contact_person, phone, email, address, tax_number, is_active } = body;

    if (!id) return apiError('Supplier ID is required', 400);

    const [existing] = await query(`SELECT * FROM suppliers WHERE id = ?`, [id]);
    if (!existing) return apiError('Supplier not found', 404);

    const updates = [];
    const params = [];

    if (supplier_name !== undefined) { updates.push('supplier_name = ?'); params.push(supplier_name.trim()); }
    if (contact_person !== undefined) { updates.push('contact_person = ?'); params.push(contact_person ? contact_person.trim() : null); }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(phone ? phone.trim() : null); }
    if (email !== undefined) { updates.push('email = ?'); params.push(email ? email.trim() : null); }
    if (address !== undefined) { updates.push('address = ?'); params.push(address ? address.trim() : null); }
    if (tax_number !== undefined) { updates.push('tax_number = ?'); params.push(tax_number ? tax_number.trim() : null); }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE suppliers SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SUPPLIER_UPDATED',
      module: 'procurement',
      recordId: id,
      details: { updatedFields: updates },
    });

    return apiSuccess({ id }, 'Supplier updated successfully');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('procurement', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Supplier ID is required', 400);

    const [existing] = await query(`SELECT * FROM suppliers WHERE id = ?`, [id]);
    if (!existing) return apiError('Supplier not found', 404);

    const conflicts = [];
    if (parseFloat(existing.balance || 0) !== 0) {
      conflicts.push(`Outstanding balance (${existing.balance})`);
    }

    const poRes = await query(`SELECT COUNT(*) as cnt FROM purchase_orders WHERE supplier_id = ?`, [id]);
    const poCnt = Number(poRes[0]?.cnt || 0);
    if (poCnt > 0) conflicts.push(`Purchase Orders (${poCnt})`);

    const grnRes = await query(`SELECT COUNT(*) as cnt FROM goods_receipt_notes WHERE supplier_id = ?`, [id]);
    const grnCnt = Number(grnRes[0]?.cnt || 0);
    if (grnCnt > 0) conflicts.push(`Goods Receipt Notes (${grnCnt})`);

    const payRes = await query(`SELECT COUNT(*) as cnt FROM supplier_payments WHERE supplier_id = ?`, [id]);
    const payCnt = Number(payRes[0]?.cnt || 0);
    if (payCnt > 0) conflicts.push(`Supplier Payments (${payCnt})`);

    if (conflicts.length > 0) {
      return apiError(
        `Cannot permanently delete supplier "${existing.supplier_name}" (${existing.supplier_code}). ` +
        `Linked records or outstanding balance exist: ${conflicts.join(', ')}. ` +
        `Please deactivate this supplier instead to retain accounting and procurement history.`,
        409
      );
    }

    const delRes = await query(`DELETE FROM suppliers WHERE id = ?`, [id]);
    if (delRes.affectedRows === 0) {
      return apiError('Supplier record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SUPPLIER_DELETE_PERMANENT',
      module: 'procurement',
      recordId: id,
      details: { supplier_code: existing.supplier_code, supplier_name: existing.supplier_name },
    });

    return apiSuccess({ id, supplier_code: existing.supplier_code }, `Supplier "${existing.supplier_name}" permanently deleted successfully.`);
  } catch (err) {
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete supplier due to existing procurement or accounting references. Deactivate instead.', 409);
    }
    return apiError(err.message, err.status || 500);
  }
}
