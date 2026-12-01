// Dispensary ERP Utilities & ID Generators
import { query } from './db';
import { formatCurrency, formatPKR, DEFAULT_CURRENCY } from './currency';
export { formatCurrency, formatPKR, DEFAULT_CURRENCY };

/**
 * Format standard date
 */
export function formatDate(dateString) {
  if (!dateString) return '-';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return String(dateString);
  return d.toISOString().split('T')[0];
}

/**
 * Generate unique sequential MRN (Medical Record Number)
 * Format: MRN-YYYY-XXXX
 */
export async function generateMRN() {
  const year = new Date().getFullYear();
  const rows = await query(
    `SELECT COUNT(*) as count FROM patients WHERE mrn LIKE ?`,
    [`MRN-${year}-%`]
  );
  const count = (rows[0]?.count || 0) + 1;
  return `MRN-${year}-${String(count).padStart(4, '0')}`;
}

/**
 * Generate sequential token for today
 * Format: TKN-XXX
 */
export async function generateTokenNumber(doctor_id, queueDate = null) {
  const date = queueDate || new Date().toISOString().split('T')[0];
  const rows = await query(
    `SELECT COUNT(*) as count FROM queues WHERE queue_date = ? AND doctor_id = ?`,
    [date, doctor_id]
  );
  const nextNum = (rows[0]?.count || 0) + 1;
  return `TKN-${String(nextNum).padStart(3, '0')}`;
}

/**
 * Generate unique Invoice Number
 * Format: INV-YYYYMM-XXXX
 */
export async function generateInvoiceNumber(conn = null) {
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const sql = `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(invoice_number, '-', -1) AS UNSIGNED)), 0) as maxNum FROM invoices WHERE invoice_number LIKE ?`;
  let maxNum = 0;
  if (conn) {
    const [rows] = await conn.query(sql, [`INV-${ym}-%`]);
    maxNum = Number(rows[0]?.maxNum || 0);
  } else {
    const rows = await query(sql, [`INV-${ym}-%`]);
    maxNum = Number(rows[0]?.maxNum || 0);
  }
  return `INV-${ym}-${String(maxNum + 1).padStart(4, '0')}`;
}

/**
 * Generate unique Prescription Number
 * Format: RX-YYYYMM-XXXX
 */
export async function generatePrescriptionNumber() {
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rows = await query(
    `SELECT COUNT(*) as count FROM prescriptions WHERE prescription_number LIKE ?`,
    [`RX-${ym}-%`]
  );
  const count = (rows[0]?.count || 0) + 1;
  return `RX-${ym}-${String(count).padStart(4, '0')}`;
}

/**
 * Generate Lab Order Number
 * Format: LAB-YYYYMM-XXXX
 */
export async function generateLabOrderNumber() {
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rows = await query(
    `SELECT COUNT(*) as count FROM lab_orders WHERE order_number LIKE ?`,
    [`LAB-${ym}-%`]
  );
  const count = (rows[0]?.count || 0) + 1;
  return `LAB-${ym}-${String(count).padStart(4, '0')}`;
}

/**
 * Generate Payment Number
 * Format: PAY-YYYYMM-XXXX
 */
export async function generatePaymentNumber() {
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rows = await query(
    `SELECT COUNT(*) as count FROM payments WHERE payment_number LIKE ?`,
    [`PAY-${ym}-%`]
  );
  const count = (rows[0]?.count || 0) + 1;
  return `PAY-${ym}-${String(count).padStart(4, '0')}`;
}

/**
 * Generate Purchase Order Number
 * Format: PO-YYYYMM-XXXX
 */
export async function generatePONumber() {
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rows = await query(
    `SELECT COUNT(*) as count FROM purchase_orders WHERE po_number LIKE ?`,
    [`PO-${ym}-%`]
  );
  const count = (rows[0]?.count || 0) + 1;
  return `PO-${ym}-${String(count).padStart(4, '0')}`;
}

/**
 * Generate Goods Receipt Note Number
 * Format: GRN-YYYYMM-XXXX
 */
export async function generateGRNNumber() {
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rows = await query(
    `SELECT COUNT(*) as count FROM goods_receipt_notes WHERE grn_number LIKE ?`,
    [`GRN-${ym}-%`]
  );
  const count = (rows[0]?.count || 0) + 1;
  return `GRN-${ym}-${String(count).padStart(4, '0')}`;
}

/**
 * Generate Journal Entry Number
 * Format: JRN-YYYYMM-XXXX
 */
export async function generateJournalNumber() {
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rows = await query(
    `SELECT COUNT(*) as count FROM journal_entries WHERE entry_number LIKE ?`,
    [`JRN-${ym}-%`]
  );
  const count = (rows[0]?.count || 0) + 1;
  return `JRN-${ym}-${String(count).padStart(4, '0')}`;
}

/**
 * Post balanced double-entry journal entry inside a transaction
 * lines: [{ accountCode: '1010', debit: 100, credit: 0, description: '...' }, ...]
 */
export { postJournalEntry, reverseJournalEntry, allocateProportional, round2, postInvoiceAccrualJournal } from './accounting';

/**
 * Batch-load child rows for a list of parent records in one SQL query (eliminates N+1 loops).
 * `childSql` must contain a `WHERE ... IN (?)` placeholder (`__IDS__`) that will be replaced safely.
 */
export async function attachChildrenBatch({
  parents,
  childSql,
  fkField,
  targetProp = 'items',
  idField = 'id',
}) {
  if (!Array.isArray(parents) || parents.length === 0) return parents;
  const parentIds = [...new Set(parents.map((p) => p?.[idField]).filter((v) => v !== null && v !== undefined))];
  if (parentIds.length === 0) {
    for (const parent of parents) parent[targetProp] = [];
    return parents;
  }

  const placeholders = parentIds.map(() => '?').join(', ');
  const resolvedSql = childSql.replace('__IDS__', placeholders);
  const childRows = await query(resolvedSql, parentIds);

  const grouped = new Map();
  for (const row of childRows) {
    const key = row[fkField];
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(row);
  }

  for (const parent of parents) {
    parent[targetProp] = grouped.get(parent[idField]) || [];
  }
  return parents;
}
