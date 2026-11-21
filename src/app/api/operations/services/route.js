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
    const services = await query(`SELECT * FROM services WHERE is_active = 1 ORDER BY department ASC, service_name ASC`);
    return apiSuccess(services);
  } catch (err) {
    return apiError(err.message, 500);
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
    return apiError(err.message, 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('operations', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, service_name, department, charge, description } = body;

    if (!id) return apiError('Service ID is required', 400);

    const [existing] = await query(`SELECT * FROM services WHERE id = ?`, [id]);
    if (!existing) return apiError('Service not found', 404);

    const updates = [];
    const params = [];

    if (service_name !== undefined) { updates.push('service_name = ?'); params.push(service_name.trim()); }
    if (department !== undefined) { updates.push('department = ?'); params.push(department.trim()); }
    if (charge !== undefined) { updates.push('charge = ?'); params.push(parseFloat(charge)); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description ? description.trim() : null); }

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
    return apiError(err.message, 400);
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

    await query(`UPDATE services SET is_active = 0 WHERE id = ?`, [id]);

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SERVICE_DEACTIVATED',
      module: 'operations',
      recordId: id,
      details: { service_code: existing.service_code },
    });

    return apiSuccess(null, 'Service deactivated successfully');
  } catch (err) {
    return apiError(err.message, 400);
  }
}
