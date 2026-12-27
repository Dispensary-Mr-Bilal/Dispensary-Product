// Module 13: Clinic Services Catalog API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('operations', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === '1';
    const services = await query(`SELECT * FROM services WHERE ${includeInactive ? '1=1' : 'is_active = 1'} ORDER BY department ASC, service_name ASC`);
    return apiSuccess(services);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('operations', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { service_code, service_name, department, charge, description } = await request.json();

    const res = await query(
      `INSERT INTO services (service_code, service_name, department, charge, description, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [service_code, service_name, department, charge, description || null]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SERVICE_CREATED',
      module: 'operations',
      recordId: res.insertId,
      details: { service_code, service_name },
    });

    return apiSuccess({ id: res.insertId }, 'Service added to catalogue', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('operations', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, service_name, department, charge, description, is_active } = body;

    if (!id) return apiError('Service ID is required', 400);

    const [existing] = await query(`SELECT * FROM services WHERE id = ?`, [id]);
    if (!existing) return apiError('Service not found', 404);

    const updates = [];
    const params = [];

    if (service_name !== undefined) { updates.push('service_name = ?'); params.push(service_name.trim()); }
    if (department !== undefined) { updates.push('department = ?'); params.push(department.trim()); }
    if (charge !== undefined) { updates.push('charge = ?'); params.push(parseFloat(charge)); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description ? description.trim() : null); }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE services SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SERVICE_UPDATED',
      module: 'operations',
      recordId: id,
      details: { updatedFields: updates },
    });

    return apiSuccess({ id }, 'Service updated successfully');
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('operations', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return apiError('Service ID is required', 400);

    const [existing] = await query(`SELECT * FROM services WHERE id = ?`, [id]);
    if (!existing) return apiError('Service not found', 404);

    const conflicts = [];
    const [invItems] = await query(
      `SELECT COUNT(*) as c FROM invoice_items WHERE (item_type = 'service' AND item_id = ?) OR item_name = ?`,
      [id, existing.service_name]
    );
    if (invItems && Number(invItems.c) > 0) conflicts.push(`Billed Invoices (${invItems.c})`);

    const [svcReqs] = await query(
      `SELECT COUNT(*) as c FROM service_requests WHERE service_id = ?`,
      [id]
    );
    if (svcReqs && Number(svcReqs.c) > 0) conflicts.push(`Clinical Service Requests (${svcReqs.c})`);

    if (conflicts.length > 0) {
      return apiError(
        `Cannot permanently delete clinical service "${existing.service_name}" (${existing.service_code}). ` +
        `Linked billing or clinical history exists: ${conflicts.join(', ')}. Please deactivate this service instead.`,
        409
      );
    }

    const delRes = await query(`DELETE FROM services WHERE id = ?`, [id]);
    if (delRes.affectedRows === 0) {
      return apiError('Service record could not be deleted', 404);
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SERVICE_DELETE_PERMANENT',
      module: 'operations',
      recordId: id,
      details: { service_code: existing.service_code, service_name: existing.service_name },
    });

    return apiSuccess({ id, service_code: existing.service_code }, `Service "${existing.service_name}" permanently deleted successfully.`);
  } catch (err) {
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete service due to linked billing or clinical records. Deactivate it instead.', 409);
    }
    return apiError(err.message, err.status || 500);
  }
}
