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
    const suppliers = await query(`SELECT * FROM suppliers WHERE is_active = 1 ORDER BY supplier_name ASC`);
    return apiSuccess(suppliers);
  } catch (err) {
    return apiError(err.message, 500);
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
    return apiError(err.message, 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('procurement', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, supplier_name, contact_person, phone, email, address, tax_number } = body;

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
    return apiError(err.message, 400);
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

    if (parseFloat(existing.balance) !== 0) {
      return apiError('Cannot deactivate supplier with an outstanding balance', 400);
    }

    await query(`UPDATE suppliers SET is_active = 0 WHERE id = ?`, [id]);

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SUPPLIER_DEACTIVATED',
      module: 'procurement',
      recordId: id,
      details: { supplier_code: existing.supplier_code },
    });

    return apiSuccess(null, 'Supplier deactivated successfully');
  } catch (err) {
    return apiError(err.message, 400);
  }
}
