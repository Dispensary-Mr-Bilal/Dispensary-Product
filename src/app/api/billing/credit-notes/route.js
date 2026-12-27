// Credit Notes & Bad Debt Write-Off API
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { postJournalEntry, mapItemTypeToRevenueAccount, round2 } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('billing', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden' : 'Unauthorized', user ? 403 : 401);
  try {
    const { searchParams } = new URL(request?.url || 'http://localhost');
    const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM credit_notes cn JOIN invoices i ON cn.invoice_id = i.id JOIN patients p ON cn.patient_id = p.id`
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT cn.*, i.invoice_number, CONCAT(p.first_name, ' ', p.last_name) AS patient_name
      FROM credit_notes cn
      JOIN invoices i ON cn.invoice_id = i.id
      JOIN patients p ON cn.patient_id = p.id
      ORDER BY cn.id DESC
    `;

    const params = [];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      params.push(limit, offset);
    } else {
      sql += ` LIMIT 100`;
    }

    const rows = await query(sql, params);
    return apiSuccess(rows, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    return apiError('Failed to fetch credit notes: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('billing', 'approve');
  if (!authorized) return apiError('Approval permission required for credit notes and write-offs', 403);

  try {
    const { action = 'credit_note', invoice_id, reason, items = [], amount } = await request.json();
    if (!invoice_id || !reason || reason.trim().length < 5) {
      return apiError('invoice_id and reason (min 5 chars) are required', 400);
    }
    const today = new Date().toISOString().split('T')[0];

    const res = await withTransaction(async (conn) => {
      const [invRows] = await conn.query(`SELECT * FROM invoices WHERE id = ? FOR UPDATE`, [invoice_id]);
      if (!invRows.length) throw new Error('Invoice not found');
      const inv = invRows[0];
      const curBal = round2(inv.balance_amount);

      if (action === 'bad_debt_writeoff') {
        const woAmt = round2(amount || curBal);
        if (woAmt <= 0 || woAmt > curBal + 0.01) throw new Error(`Write-off amount must be > 0 and <= balance Rs. ${curBal}`);
        const jRes = await postJournalEntry(conn, {
          entryDate: today,
          referenceType: 'bad_debt_writeoff',
          sourceModule: 'billing',
          sourceEvent: 'BAD_DEBT_WRITEOFF',
          referenceId: inv.invoice_number,
          idempotencyKey: `bdwo_${inv.id}_${Date.now()}`,
          narration: `Bad debt write-off for ${inv.invoice_number}: ${reason.trim()}`,
          createdBy: user.id,
          approvedBy: user.id,
          lines: [
            { accountCode: '5090', debit: woAmt, credit: 0, description: `Bad debt expense ${inv.invoice_number}` },
            { accountCode: '1030', debit: 0, credit: woAmt, description: `AR write-off ${inv.invoice_number}` },
          ],
        });
        const newBal = round2(Math.max(0, curBal - woAmt));
        await conn.query(
          `UPDATE invoices SET balance_amount = ?, notes = CONCAT(COALESCE(notes,''), ' [Bad Debt Write-off: ', ?, ']') WHERE id = ?`,
          [newBal, woAmt, inv.id]
        );
        return { type: 'bad_debt_writeoff', amount: woAmt, newBalance: newBal, journalEntry: jRes.entryNumber };
      }

      // Itemized Credit Note
      const cnSubtotal = items.length
        ? round2(items.reduce((s, it) => s + round2(Number(it.unit_price) * Number(it.quantity || 1)), 0))
        : round2(amount || 0);
      const cnTax = items.length
        ? round2(items.reduce((s, it) => s + round2(it.tax_amount || 0), 0))
        : 0;
      const cnTotal = round2(cnSubtotal + cnTax);
      if (cnTotal <= 0 || cnTotal > curBal + 0.01) {
        throw new Error(`Credit note total (Rs. ${cnTotal}) must be > 0 and <= outstanding balance (Rs. ${curBal})`);
      }

      const [cnt] = await conn.query(`SELECT COUNT(*) AS c FROM credit_notes`);
      const cnNum = `CN-${new Date().getFullYear()}${String((cnt[0]?.c || 0) + 1).padStart(4, '0')}`;

      const lines = [];
      if (items.length) {
        const revMap = new Map();
        for (const it of items) {
          const code = mapItemTypeToRevenueAccount(it.item_type, inv.invoice_type);
          const lt = round2(Number(it.unit_price) * Number(it.quantity || 1));
          revMap.set(code, round2((revMap.get(code) || 0) + lt));
        }
        for (const [code, amt] of revMap.entries()) {
          if (amt > 0) lines.push({ accountCode: code, debit: amt, credit: 0, description: `Credit note reversal ${cnNum}` });
        }
      } else {
        lines.push({ accountCode: mapItemTypeToRevenueAccount(inv.invoice_type), debit: cnSubtotal, credit: 0, description: `Credit note ${cnNum}` });
      }
      if (cnTax > 0) lines.push({ accountCode: '2030', debit: cnTax, credit: 0, description: `Tax reversal ${cnNum}` });
      lines.push({ accountCode: '1030', debit: 0, credit: cnTotal, description: `AR reduction ${cnNum}` });

      const jRes = await postJournalEntry(conn, {
        entryDate: today,
        referenceType: 'credit_note',
        sourceModule: 'billing',
        sourceEvent: 'CREDIT_NOTE_ISSUED',
        referenceId: cnNum,
        idempotencyKey: `cn_${cnNum}`,
        narration: `Credit note ${cnNum} on ${inv.invoice_number}: ${reason.trim()}`,
        createdBy: user.id,
        approvedBy: user.id,
        lines,
      });

      const [ins] = await conn.query(
        `INSERT INTO credit_notes (credit_note_number, invoice_id, patient_id, issue_date, subtotal, tax_amount, total_amount, reason, journal_entry_id, created_by, approved_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [cnNum, inv.id, inv.patient_id, today, cnSubtotal, cnTax, cnTotal, reason.trim(), jRes.journalEntryId, user.id, user.id]
      );
      for (const it of items) {
        const lt = round2(Number(it.unit_price) * Number(it.quantity || 1));
        await conn.query(
          `INSERT INTO credit_note_items (credit_note_id, item_type, description, quantity, unit_price, tax_amount, line_total) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [ins.insertId, it.item_type || inv.invoice_type, it.description || 'Item adjustment', it.quantity || 1, it.unit_price, it.tax_amount || 0, lt]
        );
      }

      const newBal = round2(Math.max(0, curBal - cnTotal));
      const newGrand = round2(Math.max(0, round2(inv.grand_total) - cnTotal));
      await conn.query(
        `UPDATE invoices SET grand_total = ?, balance_amount = ?, payment_status = ? WHERE id = ?`,
        [newGrand, newBal, newBal <= 0.01 ? 'paid' : inv.payment_status, inv.id]
      );

      return { id: ins.insertId, creditNoteNumber: cnNum, total: cnTotal, newBalance: newBal, journalEntry: jRes.entryNumber };
    });

    await logAudit({ userId: user.id, userName: user.username, action: 'CREDIT_NOTE_POSTED', module: 'billing', recordId: invoice_id, details: res });
    return apiSuccess(res, 'Credit note / write-off processed', 201);
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
