// Module 08: Billing & Invoices API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { generateInvoiceNumber } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('billing', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const patientId = searchParams.get('patientId');
  const type = searchParams.get('type');
  const search = searchParams.get('search') || '';

  try {
    let sql = `
      SELECT i.*,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.phone as patient_phone
      FROM invoices i
      JOIN patients p ON i.patient_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      sql += ` AND i.payment_status = ?`;
      params.push(status);
    }
    if (patientId) {
      sql += ` AND i.patient_id = ?`;
      params.push(patientId);
    }
    if (type) {
      sql += ` AND i.invoice_type = ?`;
      params.push(type);
    }
    if (search) {
      sql += ` AND (i.invoice_number LIKE ? OR p.first_name LIKE ? OR p.last_name LIKE ? OR p.mrn LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ` ORDER BY i.id DESC`;

    const invoices = await query(sql, params);
    return apiSuccess(invoices);
  } catch (err) {
    console.error('Fetch invoices error:', err);
    return apiError(err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('billing', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { patient_id, invoice_type, items, discount_amount, tax_amount, notes } = await request.json();

    if (!patient_id || !items || !Array.isArray(items) || items.length === 0) {
      return apiError('Patient ID and at least one billable item are required', 400);
    }

    let result;
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        result = await withTransaction(async (conn) => {
          let subtotal = 0;
          for (const item of items) {
            subtotal += parseFloat(item.unit_price) * parseInt(item.quantity, 10);
          }

          const discount = parseFloat(discount_amount || 0);
          const tax = parseFloat(tax_amount || 0);
          const grandTotal = Math.max(0, subtotal - discount + tax);

          const invoiceNumber = await generateInvoiceNumber(conn);

          const [invRes] = await conn.query(
            `INSERT INTO invoices (
              invoice_number, patient_id, invoice_type, reference_id,
              subtotal, discount_amount, tax_amount, grand_total, paid_amount, balance_amount,
              payment_status, cashier_id, notes
            ) VALUES (?, ?, ?, 'Direct POS', ?, ?, ?, ?, 0.00, ?, 'unpaid', ?, ?)`,
            [invoiceNumber, patient_id, invoice_type || 'procedure', subtotal, discount, tax, grandTotal, grandTotal, user.id, notes || null]
          );
          const invoiceId = invRes.insertId;

          for (const item of items) {
            const itemTotal = parseFloat(item.unit_price) * parseInt(item.quantity, 10);
            await conn.query(
              `INSERT INTO invoice_items (invoice_id, item_type, item_id, item_name, quantity, unit_price, total_price)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [invoiceId, item.item_type || 'procedure', item.item_id || null, item.item_name, item.quantity, item.unit_price, itemTotal]
            );
          }

          return { invoiceId, invoiceNumber, grandTotal };
        });
        break;
      } catch (e) {
        if (e.code === 'ER_DUP_ENTRY' && attempt < 7) {
          await new Promise((r) => setTimeout(r, 15 + Math.floor(Math.random() * 35)));
          continue;
        }
        throw e;
      }
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'INVOICE_CREATE',
      module: 'billing',
      recordId: result.invoiceId,
      details: result,
    });

    return apiSuccess(result, 'Invoice created successfully', 201);
  } catch (err) {
    console.error('Create invoice error:', err);
    return apiError(err.message, 400);
  }
}
