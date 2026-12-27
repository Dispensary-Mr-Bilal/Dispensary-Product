// Module 08: Single Invoice Details & Receipts Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { getPatientBenefitEligibility, RELATIONSHIP_LABELS } from '@/lib/benefits';
import { getUserBranchScope, assertRecordBranchAccess } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request, { params }) {
  const { authorized, user } = await authorize('billing', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { id } = await params;
  const invoiceId = parseInt(id, 10);
  if (!invoiceId) return apiError('Invalid invoice ID', 400);

  try {
    const rows = await query(
      `SELECT i.*,
              CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.gender, p.dob, p.phone as patient_phone, p.address as patient_address,
              u.full_name as cashier_name,
              be.employee_code as benefit_employee_code,
              CONCAT(be.first_name, ' ', be.last_name) as benefit_employee_name
       FROM invoices i
       JOIN patients p ON i.patient_id = p.id
       LEFT JOIN users u ON i.cashier_id = u.id
       LEFT JOIN employees be ON i.benefit_employee_id = be.id
       WHERE i.id = ? LIMIT 1`,
      [invoiceId]
    );

    if (rows.length === 0) return apiError('Invoice not found', 404);

    const invoice = rows[0];
    assertRecordBranchAccess(await getUserBranchScope(user), invoice.branch_id);
    invoice.benefit_relationship_label = invoice.benefit_relationship
      ? (RELATIONSHIP_LABELS[invoice.benefit_relationship] || invoice.benefit_relationship)
      : null;
    invoice.current_benefit = await getPatientBenefitEligibility(query, invoice.patient_id);

    invoice.items = await query(
      `SELECT * FROM invoice_items WHERE invoice_id = ?`,
      [invoiceId]
    );

    invoice.payments = await query(
      `SELECT p.*, u.full_name as cashier_name
       FROM payments p
       LEFT JOIN users u ON p.cashier_id = u.id
       WHERE p.invoice_id = ?
       ORDER BY p.id ASC`,
      [invoiceId]
    );

    return apiSuccess(invoice);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}
