// Centralized Enterprise Double-Entry Accounting Engine
import { query } from './db';

export function round2(val) {
  return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
}

/**
 * Deterministic proportional allocation in 2-decimal PKR (paisas),
 * guaranteeing sum(allocated) === round2(totalAmount).
 */
export function allocateProportional(totalAmount, weights) {
  const targetCents = Math.round(round2(totalAmount) * 100);
  const sumWeights = weights.reduce((s, w) => s + Math.max(0, Number(w || 0)), 0);
  if (!weights.length || sumWeights <= 0 || targetCents === 0) {
    return weights.map(() => 0);
  }
  const raw = weights.map((w) => (targetCents * Math.max(0, Number(w || 0))) / sumWeights);
  const floored = raw.map((x) => Math.floor(x));
  let remainder = targetCents - floored.reduce((s, c) => s + c, 0);
  const order = raw
    .map((x, idx) => ({ idx, frac: x - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < order.length && remainder > 0; i++) {
    floored[order[i].idx] += 1;
    remainder -= 1;
  }
  return floored.map((c) => c / 100);
}

/**
 * Map invoice / item type to canonical revenue account code.
 */
export function mapItemTypeToRevenueAccount(itemType, fallbackInvoiceType = 'consultation') {
  const t = String(itemType || fallbackInvoiceType || 'consultation').toLowerCase();
  if (t === 'pharmacy' || t === 'medicine') return '4020';
  if (t === 'laboratory' || t === 'lab' || t === 'lab_test') return '4030';
  if (t === 'procedure') return '4040';
  if (t === 'ipd' || t === 'room_charge' || t === 'bed_charge' || t === 'nursing') return '4050';
  if (t === 'theater' || t === 'surgery' || t === 'ot') return '4060';
  return '4010';
}

export function mapPaymentMethodToAssetAccount(method) {
  const m = String(method || 'cash').toLowerCase();
  return ['bank', 'bank_transfer', 'online', 'card', 'cheque'].includes(m) ? '1020' : '1010';
}

/**
 * Validate financial period is open (enforces mandatory period on 73-table RC11+ DBs;
 * allows 0-period only for explicit opening_balance initialization or legacy 53/59-table DBs).
 */
export async function assertOpenFinancialPeriod(conn, entryDate, { allowZeroPeriod = false } = {}) {
  try {
    const [cntRows] = await conn.query(`SELECT COUNT(*) AS cnt FROM financial_periods`);
    const totalPeriods = Number(cntRows?.[0]?.cnt || 0);
    if (totalPeriods === 0) {
      if (allowZeroPeriod) return null;
      throw new Error('No financial periods configured. Create an open financial period before posting transactions.');
    }
    const [rows] = await conn.query(
      `SELECT id, period_name, status FROM financial_periods WHERE ? BETWEEN start_date AND end_date LIMIT 1`,
      [entryDate]
    );
    if (!rows || rows.length === 0) {
      throw new Error(`No financial period covers transaction date '${entryDate}'; posting rejected`);
    }
    if (rows[0].status !== 'open') {
      throw new Error(`Financial period '${rows[0].period_name}' is ${rows[0].status}; posting rejected`);
    }
    return rows[0].id;
  } catch (e) {
    if (e?.code === 'ER_NO_SUCH_TABLE') {
      // Gracefully allow if financial_periods table not present on legacy 53/59-table DBs
      return null;
    }
    throw e;
  }
}

/**
 * Centralized postJournalEntry() with idempotency, period locking, exact 2-decimal balance,
 * source tracking, and atomic COA running balance updates.
 */
export async function postJournalEntry(conn, {
  entryDate = new Date().toISOString().split('T')[0],
  referenceType,
  referenceId,
  sourceModule = null,
  sourceEvent = null,
  idempotencyKey = null,
  narration,
  lines,
  createdBy = null,
  approvedBy = null,
  branchId = null,
  status = 'posted',
}) {
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new Error('At least two journal lines are required');
  }

  let totalDebit = 0;
  let totalCredit = 0;
  const cleanLines = lines.map((l) => {
    const d = round2(l.debit);
    const c = round2(l.credit);
    if (d < 0 || c < 0) throw new Error('Negative debit/credit values are not permitted');
    if (d === 0 && c === 0) throw new Error('Zero-value journal line is not permitted');
    totalDebit = round2(totalDebit + d);
    totalCredit = round2(totalCredit + c);
    return { ...l, debit: d, credit: c };
  });

  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(`Double entry unbalanced: Debit=${totalDebit.toFixed(2)}, Credit=${totalCredit.toFixed(2)}`);
  }

  // Idempotency check if key provided
  if (idempotencyKey) {
    try {
      const [existing] = await conn.query(
        `SELECT id, entry_number FROM journal_entries WHERE idempotency_key = ? LIMIT 1`,
        [idempotencyKey]
      );
      if (existing && existing.length > 0) {
        return {
          journalEntryId: existing[0].id,
          entryNumber: existing[0].entry_number,
          totalDebit,
          totalCredit,
          idempotentHit: true,
        };
      }
    } catch {}
  }

  const periodId = await assertOpenFinancialPeriod(conn, entryDate, {
    allowZeroPeriod: referenceType === 'opening_balance',
  });

  const d = new Date(entryDate || Date.now());
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  let entryNumber;
  let journalEntryId;

  let useLegacyCols = false;
  for (let attempt = 0; attempt < 8; attempt++) {
    const [jrnMaxRows] = await conn.query(
      `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(entry_number, '-', -1) AS UNSIGNED)), 0) as maxNum FROM journal_entries WHERE entry_number LIKE ?`,
      [`JRN-${ym}-%`]
    );
    const nextNum = Number(jrnMaxRows[0]?.maxNum || 0) + 1 + attempt;
    entryNumber = `JRN-${ym}-${String(nextNum).padStart(4, '0')}`;
    try {
      if (!useLegacyCols) {
        const [jrnResult] = await conn.query(
          `INSERT INTO journal_entries (entry_number, entry_date, period_id, reference_type, source_module, source_event, reference_id, idempotency_key, narration, total_debit, total_credit, status, created_by, branch_id, approved_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [entryNumber, entryDate, periodId, referenceType, sourceModule, sourceEvent, referenceId, idempotencyKey, narration, totalDebit, totalCredit, status, createdBy, branchId, approvedBy]
        );
        journalEntryId = jrnResult.insertId;
      } else {
        const [jrnResult] = await conn.query(
          `INSERT INTO journal_entries (entry_number, entry_date, reference_type, reference_id, narration, total_debit, total_credit, status, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [entryNumber, entryDate, referenceType, referenceId, narration, totalDebit, totalCredit, status === 'reversed' ? 'posted' : status, createdBy]
        );
        journalEntryId = jrnResult.insertId;
      }
      break;
    } catch (e) {
      if (e.code === 'ER_BAD_FIELD_ERROR' && !useLegacyCols) {
        useLegacyCols = true;
        attempt--;
        continue;
      }
      if (e.code === 'ER_DUP_ENTRY' && idempotencyKey && String(e.message).includes('uq_journal_idempotency')) {
        const [ex] = await conn.query(`SELECT id, entry_number FROM journal_entries WHERE idempotency_key = ? LIMIT 1`, [idempotencyKey]);
        if (ex && ex.length > 0) {
          return { journalEntryId: ex[0].id, entryNumber: ex[0].entry_number, totalDebit, totalCredit, idempotentHit: true };
        }
      }
      if (e.code === 'ER_DUP_ENTRY' && attempt < 7) {
        await new Promise((r) => setTimeout(r, 15 + Math.floor(Math.random() * 25)));
        continue;
      }
      throw e;
    }
  }

  // Deterministic account-code order prevents InnoDB row-lock deadlocks under concurrent journal postings
  const orderedLines = [...cleanLines].sort((a, b) => String(a.accountCode).localeCompare(String(b.accountCode)));
  for (const line of orderedLines) {
    const [accRows] = await conn.query(
      `SELECT id, account_type, is_active FROM chart_of_accounts WHERE account_code = ? LIMIT 1`,
      [line.accountCode]
    );
    if (!accRows || accRows.length === 0) {
      throw new Error(`Account code '${line.accountCode}' not found in Chart of Accounts`);
    }
    if (accRows[0].is_active === 0) {
      throw new Error(`Account code '${line.accountCode}' is inactive`);
    }
    const acc = accRows[0];

    await conn.query(
      `INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, description)
       VALUES (?, ?, ?, ?, ?)`,
      [journalEntryId, acc.id, line.debit, line.credit, line.description || narration]
    );

    if (status === 'posted') {
      const balanceChange = ['Asset', 'Expense'].includes(acc.account_type)
        ? round2(line.debit - line.credit)
        : round2(line.credit - line.debit);
      await conn.query(
        `UPDATE chart_of_accounts SET current_balance = current_balance + ? WHERE id = ?`,
        [balanceChange, acc.id]
      );
    }
  }

  return { journalEntryId, entryNumber, totalDebit, totalCredit, idempotentHit: false };
}

/**
 * Authorized atomic reversal of a posted journal entry (never deletes posted journals).
 */
export async function reverseJournalEntry(conn, { journalEntryId, reason, reversedBy, entryDate = new Date().toISOString().split('T')[0] }) {
  const [origRows] = await conn.query(`SELECT * FROM journal_entries WHERE id = ? FOR UPDATE`, [journalEntryId]);
  if (!origRows || origRows.length === 0) throw new Error('Journal entry not found');
  const orig = origRows[0];
  if (orig.status === 'reversed') throw new Error(`Journal ${orig.entry_number} is already reversed`);

  const [lines] = await conn.query(
    `SELECT jel.*, coa.account_code FROM journal_entry_lines jel JOIN chart_of_accounts coa ON jel.account_id = coa.id WHERE jel.journal_entry_id = ?`,
    [journalEntryId]
  );
  if (!lines || lines.length < 2) throw new Error('Original journal lines missing');

  const revRes = await postJournalEntry(conn, {
    entryDate,
    referenceType: 'reversal',
    sourceModule: orig.source_module || 'finance',
    sourceEvent: 'REVERSAL',
    referenceId: orig.entry_number,
    idempotencyKey: `rev_${journalEntryId}`,
    narration: `Reversal of ${orig.entry_number}: ${reason || 'Authorized reversal'}`,
    createdBy: reversedBy,
    approvedBy: reversedBy,
    lines: lines.map((l) => ({
      accountCode: l.account_code,
      debit: Number(l.credit),
      credit: Number(l.debit),
      description: `Reversal: ${l.description || orig.entry_number}`,
    })),
  });

  await conn.query(
    `UPDATE journal_entries SET status = 'reversed', reversed_entry_id = ? WHERE id = ?`,
    [revRes.journalEntryId, journalEntryId]
  );
  return revRes;
}

/**
 * Post accrual revenue journal for a finalized invoice using line-item revenue allocation & optional tax.
 */
export async function postInvoiceAccrualJournal(conn, {
  invoiceId,
  invoiceNumber,
  invoiceType,
  items,
  discountAmount = 0,
  taxAmount = 0,
  grandTotal,
  createdBy,
  entryDate = new Date().toISOString().split('T')[0],
}) {
  const lineTotals = items.map((it) => round2(Number(it.unit_price) * Number(it.quantity)));
  const subtotal = round2(lineTotals.reduce((s, v) => s + v, 0));
  const netRevenueTotal = round2(Math.max(0, round2(grandTotal) - round2(taxAmount)));
  const allocatedNets = allocateProportional(netRevenueTotal, lineTotals.length ? lineTotals : [1]);

  const revBuckets = new Map();
  const [coaRows] = await conn.query(
    `SELECT account_code FROM chart_of_accounts WHERE account_code IN ('4050', '4060') AND is_active = 1`
  );
  const activeExtRev = new Set((coaRows || []).map((r) => r.account_code));
  items.forEach((it, idx) => {
    let code = mapItemTypeToRevenueAccount(it.item_type, invoiceType);
    if ((code === '4050' || code === '4060') && !activeExtRev.has(code)) {
      code = '4010';
    }
    revBuckets.set(code, round2((revBuckets.get(code) || 0) + allocatedNets[idx]));
  });

  const lines = [
    {
      accountCode: '1030',
      debit: round2(grandTotal),
      credit: 0,
      description: `Accounts Receivable for ${invoiceNumber}`,
    },
  ];
  for (const [accCode, amt] of revBuckets.entries()) {
    if (amt > 0) {
      lines.push({
        accountCode: accCode,
        debit: 0,
        credit: amt,
        description: `Accrued revenue (${accCode}) for ${invoiceNumber}`,
      });
    }
  }
  if (round2(taxAmount) > 0) {
    lines.push({
      accountCode: '2030',
      debit: 0,
      credit: round2(taxAmount),
      description: `Output Tax Payable on ${invoiceNumber}`,
    });
  }

  if (round2(grandTotal) <= 0) return null;

  const jRes = await postJournalEntry(conn, {
    entryDate,
    referenceType: 'invoice_accrual',
    sourceModule: 'billing',
    sourceEvent: 'INVOICE_FINALIZED',
    referenceId: invoiceNumber,
    idempotencyKey: `inv_accrual_${invoiceId}`,
    narration: `Accrual revenue recognition for ${invoiceNumber} (${invoiceType})`,
    createdBy,
    lines,
  });

  try {
    await conn.query(`UPDATE invoices SET accrual_journal_id = ? WHERE id = ?`, [jRes.journalEntryId, invoiceId]);
  } catch {}
  return jRes;
}
