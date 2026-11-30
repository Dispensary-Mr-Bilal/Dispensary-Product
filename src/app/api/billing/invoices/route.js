// Module 08: Billing & Invoices API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { generateInvoiceNumber } from '@/lib/utilities';
import { postInvoiceAccrualJournal, round2 } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('billing', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const patientId = searchParams.get('patientId');
  const type = searchParams.get('type');
  const search = (searchParams.get('search') || '').trim();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (status) {
      whereClause += ` AND i.payment_status = ?`;
      params.push(status);
    }
    if (patientId) {
      whereClause += ` AND i.patient_id = ?`;
      params.push(patientId);
    }
    if (type) {
      whereClause += ` AND i.invoice_type = ?`;
      params.push(type);
    }
    if (search) {
      whereClause += ` AND (i.invoice_number LIKE ? OR p.first_name LIKE ? OR p.last_name LIKE ? OR p.mrn LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM invoices i JOIN patients p ON i.patient_id = p.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT i.*,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.phone as patient_phone
      FROM invoices i
      JOIN patients p ON i.patient_id = p.id
      ${whereClause}
      ORDER BY i.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const invoices = await query(sql, dataParams);
    return apiSuccess(invoices, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    console.error('Fetch invoices error:', err);
    return apiError(err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('billing', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { patient_id, invoice_type, items, discount_amount, tax_amount, tax_code_id, due_date, is_finalized = true, notes } = await request.json();

    if (!patient_id || !items || !Array.isArray(items) || items.length === 0) {
      return apiError('Patient ID and at least one billable item are required', 400);
    }

    let result;
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        result = await withTransaction(async (conn) => {
          let subtotal = 0;
          for (const item of items) {
            subtotal = round2(subtotal + round2(parseFloat(item.unit_price) * parseInt(item.quantity, 10)));
          }

          const discount = round2(parseFloat(discount_amount || 0));
          const netBeforeTax = round2(Math.max(0, subtotal - discount));
          let tax = round2(parseFloat(tax_amount || 0));
          let grandTotal = round2(netBeforeTax + tax);

          if (tax_code_id) {
            const [tcRows] = await conn.query(
              `SELECT * FROM tax_codes WHERE id = ? AND is_active = 1 AND effective_from <= CURDATE() AND (effective_to IS NULL OR effective_to >= CURDATE()) LIMIT 1`,
              [tax_code_id]
            );
            if (!tcRows || tcRows.length === 0) {
              throw new Error('Selected tax code is inactive, unapproved, or outside effective dates');
            }
            const tc = tcRows[0];
            const rate = Number(tc.rate_percent || 0);
            if (tc.tax_type === 'exempt' || rate === 0) {
              tax = 0;
              grandTotal = netBeforeTax;
            } else if (tc.is_inclusive) {
              tax = round2((netBeforeTax * rate) / (100 + rate));
              grandTotal = netBeforeTax;
            } else {
              tax = round2((netBeforeTax * rate) / 100);
              grandTotal = round2(netBeforeTax + tax);
            }
          } else if (tax > 0) {
            throw new Error('Nonzero tax requires an active, approved tax code');
          }

          const invoiceNumber = await generateInvoiceNumber(conn);

          let invoiceId;
          try {
            const [invRes] = await conn.query(
              `INSERT INTO invoices (
                invoice_number, patient_id, invoice_type, reference_id,
                subtotal, discount_amount, tax_amount, tax_code_id, grand_total, paid_amount, balance_amount,
                payment_status, due_date, is_finalized, cashier_id, notes
              ) VALUES (?, ?, ?, 'Direct POS', ?, ?, ?, ?, ?, 0.00, ?, 'unpaid', ?, ?, ?, ?)`,
              [invoiceNumber, patient_id, invoice_type || 'procedure', subtotal, discount, tax, tax_code_id || null, grandTotal, grandTotal, due_date || null, is_finalized ? 1 : 0, user.id, notes || null]
            );
            invoiceId = invRes.insertId;
          } catch (colErr) {
            if (colErr.code !== 'ER_BAD_FIELD_ERROR') throw colErr;
            const [invRes] = await conn.query(
              `INSERT INTO invoices (
                invoice_number, patient_id, invoice_type, reference_id,
                subtotal, discount_amount, tax_amount, grand_total, paid_amount, balance_amount,
                payment_status, cashier_id, notes
              ) VALUES (?, ?, ?, 'Direct POS', ?, ?, ?, ?, 0.00, ?, 'unpaid', ?, ?)`,
              [invoiceNumber, patient_id, invoice_type || 'procedure', subtotal, discount, tax, grandTotal, grandTotal, user.id, notes || null]
            );
            invoiceId = invRes.insertId;
          }

          for (const item of items) {
            const itemTotal = round2(parseFloat(item.unit_price) * parseInt(item.quantity, 10));
            await conn.query(
              `INSERT INTO invoice_items (invoice_id, item_type, item_id, item_name, quantity, unit_price, total_price)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [invoiceId, item.item_type || invoice_type || 'procedure', item.item_id || null, item.item_name, item.quantity, item.unit_price, itemTotal]
            );
          }

          let accrualJournal = null;
          if (is_finalized && grandTotal > 0) {
            accrualJournal = await postInvoiceAccrualJournal(conn, {
              invoiceId,
              invoiceNumber,
              invoiceType: invoice_type || 'procedure',
              items,
              discountAmount: discount,
              taxAmount: tax,
              grandTotal,
              createdBy: user.id,
            });
          }

          return { invoiceId, invoiceNumber, subtotal, taxAmount: tax, grandTotal, journalEntry: accrualJournal?.entryNumber || null };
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
