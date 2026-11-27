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
export async function postJournalEntry(conn, {
  entryDate = new Date().toISOString().split('T')[0],
  referenceType,
  referenceId,
  narration,
  lines,
  createdBy = null
}) {
  let totalDebit = 0;
  let totalCredit = 0;

  for (const line of lines) {
    totalDebit += parseFloat(line.debit || 0);
    totalCredit += parseFloat(line.credit || 0);
  }

  // Ensure double entry balances to 2 decimal places
  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(`Double entry unbalanced: Debit=${totalDebit.toFixed(2)}, Credit=${totalCredit.toFixed(2)}`);
  }

  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  let entryNumber;
  let journalEntryId;
  for (let attempt = 0; attempt < 5; attempt++) {
    const [jrnMaxRows] = await conn.query(
      `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(entry_number, '-', -1) AS UNSIGNED)), 0) as maxNum FROM journal_entries WHERE entry_number LIKE ?`,
      [`JRN-${ym}-%`]
    );
    const nextNum = Number(jrnMaxRows[0]?.maxNum || 0) + 1 + attempt;
    entryNumber = `JRN-${ym}-${String(nextNum).padStart(4, '0')}`;
    try {
      const [jrnResult] = await conn.query(
        `INSERT INTO journal_entries (entry_number, entry_date, reference_type, reference_id, narration, total_debit, total_credit, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'posted', ?)`,
        [entryNumber, entryDate, referenceType, referenceId, narration, totalDebit, totalCredit, createdBy]
      );
      journalEntryId = jrnResult.insertId;
      break;
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY' && attempt < 4) {
        await new Promise((r) => setTimeout(r, 15 + Math.floor(Math.random() * 25)));
        continue;
      }
      throw e;
    }
  }

  for (const line of lines) {
    const [accRows] = await conn.query(
      `SELECT id, account_type FROM chart_of_accounts WHERE account_code = ? LIMIT 1`,
      [line.accountCode]
    );
    if (!accRows || accRows.length === 0) {
      throw new Error(`Account code '${line.accountCode}' not found in Chart of Accounts`);
    }
    const acc = accRows[0];
    const debit = parseFloat(line.debit || 0);
    const credit = parseFloat(line.credit || 0);

    await conn.query(
      `INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, description)
       VALUES (?, ?, ?, ?, ?)`,
      [journalEntryId, acc.id, debit, credit, line.description || narration]
    );

    // Update account running balance: Asset/Expense increase with Debit, decrease with Credit.
    // Liability/Equity/Revenue increase with Credit, decrease with Debit.
    let balanceChange = 0;
    if (['Asset', 'Expense'].includes(acc.account_type)) {
      balanceChange = debit - credit;
    } else {
      balanceChange = credit - debit;
    }

    await conn.query(
      `UPDATE chart_of_accounts SET current_balance = current_balance + ? WHERE id = ?`,
      [balanceChange, acc.id]
    );
  }

  return { entryNumber, journalEntryId, totalDebit, totalCredit };
}
