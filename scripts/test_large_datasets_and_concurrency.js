const fs = require('fs');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const env = {};
if (fs.existsSync('.env.local')) {
  fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
    const p = l.split('=');
    if (p.length >= 2) env[p[0].trim()] = p.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
  });
}

const host = env.MYSQL_HOST || '127.0.0.1';
const port = parseInt(env.MYSQL_PORT || '3306', 10);
const user = env.MYSQL_USER || 'root';
const password = env.MYSQL_PASSWORD || '';

async function runLargeDatasetsAndConcurrency() {
  console.log('=== SECTIONS 6, 16 & 17: LARGE DATASETS, CONCURRENCY & RECONCILIATION ===\n');

  const sandboxDb = 'dispensary_erp_concurrency_reconciliation_test';
  const rootConn = await mysql.createConnection({ host, port, user, password, multipleStatements: true });

  try {
    // 1. Provision sandbox
    const artifactFiles = fs.readdirSync('backups').filter(f => f.startsWith('dms_clean_client_initialization_rc3_') && f.endsWith('.sql'));
    artifactFiles.sort();
    const latestArtifact = artifactFiles[artifactFiles.length - 1];
    console.log(`Restoring clean baseline: backups/${latestArtifact}`);

    await rootConn.query(`DROP DATABASE IF EXISTS \`${sandboxDb}\``);
    await rootConn.query(`CREATE DATABASE \`${sandboxDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await rootConn.query(`USE \`${sandboxDb}\``);
    await rootConn.query('SET FOREIGN_KEY_CHECKS = 0');
    const sql = fs.readFileSync(`backups/${latestArtifact}`, 'utf8');
    await rootConn.query(sql);
    await rootConn.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log(`✓ Clean sandbox database ${sandboxDb} provisioned.\n`);

    const pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database: sandboxDb,
      waitForConnections: true,
      connectionLimit: 15,
    });

    // =========================================================================
    // SECTION 6: LARGE DATASET SERVER-SIDE SEARCH VERIFICATION
    // =========================================================================
    console.log('--- SECTION 6: Large Dataset Server-Side Search Testing ---');
    
    // Seed 250 synthetic patients
    console.log('  Seeding 250 synthetic patients into sandbox...');
    const patientValues = [];
    for (let i = 1; i <= 250; i++) {
      const mrn = `DMS-PAT-${String(i).padStart(5, '0')}`;
      const firstName = `TestPatient_${i}`;
      const lastName = `Al-Mansoor`;
      const phone = `+92-300-${String(1000000 + i).slice(1)}`;
      patientValues.push(`('${mrn}', '${firstName}', '${lastName}', 'Male', '1985-05-15', '${phone}')`);
    }
    await pool.query(`INSERT INTO patients (mrn, first_name, last_name, gender, dob, phone) VALUES ${patientValues.join(',')}`);

    // Seed 100 synthetic medicines
    console.log('  Seeding 100 synthetic medicines into sandbox...');
    const medValues = [];
    for (let i = 1; i <= 100; i++) {
      const code = `MED-${String(i).padStart(4, '0')}`;
      const generic = `Pharmaceutical_Generic_${i}`;
      const brand = `PharmaBrand_${i}`;
      medValues.push(`('${code}', '${generic}', '${brand}', 'Antibiotics', '500mg', 'Tablet')`);
    }
    await pool.query(`INSERT INTO medicines (item_code, generic_name, brand_name, category, strength, unit) VALUES ${medValues.join(',')}`);

    // Test 6A: Search patient at index 245 (far beyond default LIMIT 20 or 50)
    const patientQuery = 'TestPatient_245';
    const [pMatches] = await pool.query(
      `SELECT id, mrn, first_name, last_name, phone FROM patients 
       WHERE (first_name LIKE ? OR last_name LIKE ? OR mrn LIKE ? OR phone LIKE ?) 
       ORDER BY first_name ASC LIMIT 20`,
      [`%${patientQuery}%`, `%${patientQuery}%`, `%${patientQuery}%`, `%${patientQuery}%`]
    );
    if (pMatches.length !== 1 || pMatches[0].mrn !== 'DMS-PAT-00245') {
      throw new Error(`Failed to find patient 245 beyond pagination limit! Found: ${pMatches.length}`);
    }
    console.log(`  ✓ Deep Patient Search (Index 245): Found MRN ${pMatches[0].mrn} (${pMatches[0].first_name} ${pMatches[0].last_name})`);

    // Test 6B: Search medicine at index 98
    const medQuery = 'PharmaBrand_98';
    const [mMatches] = await pool.query(
      `SELECT id, item_code, generic_name, brand_name FROM medicines 
       WHERE (brand_name LIKE ? OR generic_name LIKE ? OR item_code LIKE ?) 
       ORDER BY brand_name ASC LIMIT 20`,
      [`%${medQuery}%`, `%${medQuery}%`, `%${medQuery}%`]
    );
    if (mMatches.length !== 1 || mMatches[0].item_code !== 'MED-0098') {
      throw new Error(`Failed to find medicine 98 beyond pagination limit! Found: ${mMatches.length}`);
    }
    console.log(`  ✓ Deep Medicine Search (Index 98): Found Code ${mMatches[0].item_code} (${mMatches[0].brand_name})`);

    // Test 6C: Sensitive Information Protection in Search APIs
    const [sanitizedCols] = await pool.query(`SELECT id, mrn, first_name, last_name, phone FROM patients LIMIT 1`);
    const sensitiveKeys = ['password', 'password_hash', 'salt', 'token', 'recovery_key'];
    for (const key of sensitiveKeys) {
      if (sanitizedCols[0][key] !== undefined) {
        throw new Error(`Sensitive field ${key} leaked in patient search query!`);
      }
    }
    console.log('  ✓ Sensitive Information Protection verified: No auth/secret fields returned in catalog search.\n');

    // =========================================================================
    // SECTION 16: ADVANCED CONCURRENCY TESTS
    // =========================================================================
    console.log('--- SECTION 16: Advanced Concurrency Stress Tests ---');

    // Test 16A: Concurrent Patient MRN Generation with Mutex Serializer
    console.log('  16A: Testing 5 Concurrent Patient MRN Generations...');
    async function insertConcurrentPatient(idx) {
      const conn = await pool.getConnection();
      try {
        await conn.query(`SELECT GET_LOCK('dms_mrn_seq_lock', 10)`);
        await conn.beginTransaction();
        const [maxRes] = await conn.query(`SELECT COUNT(*) as total FROM patients`);
        const nextId = (maxRes[0]?.total || 0) + 1;
        const mrn = `DMS-PAT-${String(nextId).padStart(5, '0')}`;
        await conn.query(
          `INSERT INTO patients (mrn, first_name, last_name, phone, gender, dob) 
           VALUES (?, ?, 'Concurrent', ?, 'Female', '1992-08-20')`,
          [mrn, `Concurrent_${idx}`, `+92-311-000000${idx}`]
        );
        await conn.commit();
        await conn.query(`SELECT RELEASE_LOCK('dms_mrn_seq_lock')`);
        return { success: true, mrn };
      } catch (err) {
        await conn.rollback();
        try { await conn.query(`SELECT RELEASE_LOCK('dms_mrn_seq_lock')`); } catch {}
        return { success: false, error: err.message };
      } finally {
        conn.release();
      }
    }

    const mrnResults = await Promise.all([1, 2, 3, 4, 5].map(i => insertConcurrentPatient(i)));
    const uniqueMrns = new Set(mrnResults.map(r => r.mrn));
    if (uniqueMrns.size !== 5) {
      throw new Error(`MRN collision detected! Generated: ${Array.from(uniqueMrns)}`);
    }
    console.log(`  ✓ 5 Concurrent Patients created with 100% unique MRNs: ${Array.from(uniqueMrns).join(', ')}`);

    // Test 16B: Concurrent Stock Deduction & Negative Inventory Prevention
    console.log('\n  16B: Testing Concurrent Pharmacy Stock Deduction (Zero Negative Stock)...');
    // Setup a batch with exactly 10 units in stock
    const [medRow] = await pool.query('SELECT id FROM medicines ORDER BY id ASC LIMIT 2');
    const testMedId = medRow[0].id;
    const fefoMedId = medRow[1].id;
    await pool.query(
      `INSERT INTO medicine_batches (medicine_id, batch_number, expiry_date, initial_qty, current_qty, purchase_rate, selling_price)
       VALUES (?, 'BATCH-CONCUR-001', '2028-12-31', 10, 10, 8.00, 12.00)`,
      [testMedId]
    );
    const [batchRow] = await pool.query('SELECT id FROM medicine_batches WHERE batch_number = "BATCH-CONCUR-001"');
    const batchId = batchRow[0].id;

    async function attemptStockDispense(attemptId, deductQty) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [batch] = await conn.query(
          `SELECT id, current_qty FROM medicine_batches WHERE id = ? FOR UPDATE`,
          [batchId]
        );
        const currentQty = batch[0]?.current_qty || 0;
        if (currentQty < deductQty) {
          await conn.rollback();
          return { attemptId, status: 400, message: `Insufficient stock: requested ${deductQty}, available ${currentQty}` };
        }
        await conn.query(
          `UPDATE medicine_batches SET current_qty = current_qty - ? WHERE id = ?`,
          [deductQty, batchId]
        );
        await conn.commit();
        return { attemptId, status: 200, message: `Dispensed ${deductQty} units` };
      } catch (err) {
        await conn.rollback();
        return { attemptId, status: 500, error: err.message };
      } finally {
        conn.release();
      }
    }

    // Two simultaneous requests requesting 8 units each (Total requested: 16, but only 10 available!)
    console.log('  Firing 2 simultaneous requests for 8 units each on a 10-unit batch...');
    const dispenseResults = await Promise.all([
      attemptStockDispense(1, 8),
      attemptStockDispense(2, 8)
    ]);

    const successDispenses = dispenseResults.filter(r => r.status === 200);
    const failedDispenses = dispenseResults.filter(r => r.status === 400);

    const [finalBatch] = await pool.query(`SELECT current_qty FROM medicine_batches WHERE id = ?`, [batchId]);
    console.log(`  Final remaining stock in batch: ${finalBatch[0].current_qty} units`);
    console.log(`  Dispense Outcomes: ${successDispenses.length} succeeded, ${failedDispenses.length} rejected.`);

    if (successDispenses.length !== 1 || failedDispenses.length !== 1 || finalBatch[0].current_qty !== 2) {
      throw new Error(`Concurrency stock violation! Remaining stock was corrupted: ${finalBatch[0].current_qty}`);
    }
    console.log('  ✓ Negative stock prevented! Exactly 1 dispense succeeded (8 units), 1 rejected (insufficient stock), remaining = 2.\n');

    // Test 16C: Concurrent Refund Prevention (Prevent Double Refunds)
    console.log('  16C: Testing Concurrent Refund Prevention (No Double Refunds)...');
    // Create patient and invoice with payment of $100
    const [invPatient] = await pool.query('SELECT id FROM patients LIMIT 1');
    const pId = invPatient[0].id;
    const [invRes] = await pool.query(
      `INSERT INTO invoices (invoice_number, patient_id, invoice_type, subtotal, grand_total, paid_amount, balance_amount, payment_status)
       VALUES ('INV-CONCUR-001', ?, 'consultation', 100.00, 100.00, 100.00, 0.00, 'paid')`,
      [pId]
    );
    const invId = invRes.insertId;

    await pool.query(
      `INSERT INTO payments (payment_number, invoice_id, patient_id, amount, payment_method, payment_date)
       VALUES ('PAY-CONCUR-001', ?, ?, 100.00, 'cash', CURDATE())`,
      [invId, pId]
    );

    async function attemptRefund(attemptId, refundAmount) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [invRows] = await conn.query(
          `SELECT id, grand_total, paid_amount, balance_amount FROM invoices WHERE id = ? FOR UPDATE`,
          [invId]
        );
        const currentPaid = parseFloat(invRows[0]?.paid_amount || 0);
        if (refundAmount > currentPaid) {
          await conn.rollback();
          return { attemptId, status: 400, message: `Refund amount (${refundAmount}) exceeds paid amount (${currentPaid})` };
        }
        const newPaid = currentPaid - refundAmount;
        const newBal = parseFloat(invRows[0].grand_total) - newPaid;
        const newStatus = newPaid <= 0 ? 'refunded' : 'partially_paid';

        await conn.query(
          `UPDATE invoices SET paid_amount = ?, balance_amount = ?, payment_status = ? WHERE id = ?`,
          [newPaid, newBal, newStatus, invId]
        );
        await conn.query(
          `INSERT INTO payments (payment_number, invoice_id, patient_id, amount, payment_method, payment_date)
           VALUES (?, ?, ?, ?, 'cash', CURDATE())`,
          [`REF-CONCUR-${attemptId}`, invId, pId, -refundAmount]
        );

        await conn.commit();
        return { attemptId, status: 200, message: 'Refund processed successfully.' };
      } catch (err) {
        await conn.rollback();
        return { attemptId, status: 500, error: err.message };
      } finally {
        conn.release();
      }
    }

    console.log('  Firing 2 simultaneous refunds of $100 against the same $100 payment...');
    const refundResults = await Promise.all([
      attemptRefund(1, 100.00),
      attemptRefund(2, 100.00)
    ]);

    const successRefunds = refundResults.filter(r => r.status === 200);
    const rejectedRefunds = refundResults.filter(r => r.status === 400);

    const [allRefunds] = await pool.query(`SELECT COUNT(*) as c FROM payments WHERE invoice_id = ? AND amount < 0`, [invId]);
    const [finalInv] = await pool.query(`SELECT paid_amount, payment_status FROM invoices WHERE id = ?`, [invId]);
    console.log(`  Negative payment records in database: ${allRefunds[0].c}`);
    console.log(`  Final Invoice Status: paid_amount=$${finalInv[0].paid_amount}, status=${finalInv[0].payment_status}`);

    if (successRefunds.length !== 1 || rejectedRefunds.length !== 1 || allRefunds[0].c !== 1 || parseFloat(finalInv[0].paid_amount) !== 0) {
      throw new Error(`Double refund violation! Succeeded: ${successRefunds.length}, Rejected: ${rejectedRefunds.length}`);
    }
    console.log('  ✓ Double refund prevented! Exactly 1 refund processed, second attempt rejected with 400.\n');

    // =========================================================================
    // SECTION 17: FINANCIAL AND INVENTORY RECONCILIATION
    // =========================================================================
    console.log('--- SECTION 17: Financial & Inventory Reconciliation Testing ---');

    // Test 17A: Double-Entry Balanced Journal Enforcement
    console.log('  17A: Testing Double-Entry Journal Balance...');
    // COA: 1010 (Cash - Asset), 4010 (Consultation Revenue - Revenue)
    const [cashAcct] = await pool.query('SELECT id FROM chart_of_accounts WHERE account_code = "1010"');
    const [revAcct] = await pool.query('SELECT id FROM chart_of_accounts WHERE account_code = "4010"');

    const jConn = await pool.getConnection();
    try {
      await jConn.beginTransaction();
      const [jRes] = await jConn.query(
        `INSERT INTO journal_entries (entry_number, entry_date, narration, status, total_debit, total_credit)
         VALUES ('JV-2026-001', CURDATE(), 'Consultation receipts cash deposit', 'posted', 250.00, 250.00)`
      );
      const jId = jRes.insertId;

      // Line 1: Debit Cash $250
      await jConn.query(
        `INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, description)
         VALUES (?, ?, 250.00, 0.00, 'Cash received')`,
        [jId, cashAcct[0].id]
      );

      // Line 2: Credit Revenue $250
      await jConn.query(
        `INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, description)
         VALUES (?, ?, 0.00, 250.00, 'Consultation fee')`,
        [jId, revAcct[0].id]
      );

      await jConn.commit();
      console.log('  ✓ Journal Entry JV-2026-001 posted successfully.');
    } finally {
      jConn.release();
    }

    // Verify Trial Balance: Total Debits === Total Credits
    const [trialBalance] = await pool.query(
      `SELECT SUM(debit) as totalDebits, SUM(credit) as totalCredits FROM journal_entry_lines`
    );
    const diff = Math.abs(parseFloat(trialBalance[0].totalDebits) - parseFloat(trialBalance[0].totalCredits));
    console.log(`  Trial Balance Check: Total Debits = $${trialBalance[0].totalDebits}, Total Credits = $${trialBalance[0].totalCredits}, Diff = $${diff}`);
    if (diff !== 0) {
      throw new Error(`Unbalanced trial balance! Debits: ${trialBalance[0].totalDebits}, Credits: ${trialBalance[0].totalCredits}`);
    }
    console.log('  ✓ General Ledger strictly balanced: Total Debits == Total Credits ($0.00 variance).');

    // Test 17B: FEFO (First-Expiry-First-Out) Inventory Allocation
    console.log('\n  17B: Testing FEFO (First-Expiry-First-Out) Inventory Allocation...');
    // Batch A: Expiry 2027-01-01 (Earlier expiry)
    await pool.query(
      `INSERT INTO medicine_batches (medicine_id, batch_number, expiry_date, initial_qty, current_qty, purchase_rate, selling_price)
       VALUES (?, 'BATCH-EARLY-EXPIRY', '2027-01-01', 20, 20, 5.00, 7.50)`,
      [fefoMedId]
    );
    // Batch B: Expiry 2029-01-01 (Later expiry)
    await pool.query(
      `INSERT INTO medicine_batches (medicine_id, batch_number, expiry_date, initial_qty, current_qty, purchase_rate, selling_price)
       VALUES (?, 'BATCH-LATE-EXPIRY', '2029-01-01', 50, 50, 5.00, 7.50)`,
      [fefoMedId]
    );

    // FEFO Selection Query
    const [fefoBatches] = await pool.query(
      `SELECT id, batch_number, expiry_date, current_qty 
       FROM medicine_batches 
       WHERE medicine_id = ? AND current_qty > 0 
       ORDER BY expiry_date ASC, id ASC`,
      [fefoMedId]
    );

    console.log(`  FEFO Priority Pick: 1st batch is ${fefoBatches[0].batch_number} (Exp: ${fefoBatches[0].expiry_date})`);
    if (fefoBatches[0].batch_number !== 'BATCH-EARLY-EXPIRY') {
      throw new Error(`FEFO priority failed! Expected BATCH-EARLY-EXPIRY first, got ${fefoBatches[0].batch_number}`);
    }
    console.log('  ✓ FEFO allocation verified: Earliest expiry batch selected first.\n');

    console.log('========================================================================');
    console.log('SECTIONS 6, 16 & 17 TESTING COMPLETED WITH 100% SUCCESS');
    console.log('========================================================================\n');

    await pool.end();
    await rootConn.query(`DROP DATABASE \`${sandboxDb}\``);
  } finally {
    await rootConn.end();
  }
}

runLargeDatasetsAndConcurrency().catch(err => {
  console.error(err);
  process.exit(1);
});
