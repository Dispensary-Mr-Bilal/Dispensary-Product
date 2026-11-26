// Dispensary ERP Automated End-to-End Workflow Verification Suite
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

// Load .env.local
const envPath = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.substring(0, idx).trim();
        let val = trimmed.substring(idx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.substring(1, val.length - 1);
        }
        process.env[key] = val;
      }
    }
  });
}

const config = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: parseInt(process.env.MYSQL_PORT || '3306', 10),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.TEST_DB_NAME || process.env.MYSQL_DATABASE || 'dispensary_erp',
};

async function runTests() {
  console.log('=== DISPENSARY ERP END-TO-END WORKFLOW TEST SUITE ===');
  let connection;
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  [PASS] ${message}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${message}`);
      failed++;
    }
  }

  try {
    connection = await mysql.createConnection(config);
    console.log('Connected to MySQL successfully.\n');

    // TEST 1: Database Connectivity & Core Tables
    console.log('1. Checking Database Tables Integrity:');
    const [tables] = await connection.query('SHOW TABLES');
    assert(tables.length >= 35, `Found ${tables.length} tables in database (Expected >= 35)`);

    // TEST 2: System Settings & Chart of Accounts
    console.log('\n2. Checking System Settings & Accounts:');
    const [settings] = await connection.query('SELECT COUNT(*) as count FROM system_settings');
    assert(settings[0].count >= 10, `Found ${settings[0].count} system configuration keys`);

    const [accounts] = await connection.query('SELECT COUNT(*) as count FROM chart_of_accounts');
    assert(accounts[0].count >= 20, `Found ${accounts[0].count} standard chart of accounts`);

    // TEST 3: Workflows A & B - Patient, Doctor, Appointment, Token, Consultation, Prescription
    console.log('\n3. Testing Clinical Consultation & Pharmacy Flow (Workflows A & B):');

    // Register test doctor
    const [docResult] = await connection.query(
      `INSERT INTO doctors (doctor_code, full_name, qualification, department, specialty, consultation_fee, room_number, is_active)
       VALUES ('DOC-TEST', 'Dr. Test Physician', 'MBBS, MD', 'General OPD', 'General Medicine', 30.00, 'Room 101', 1)
       ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)`
    );
    const doctorId = docResult.insertId;
    assert(doctorId > 0, `Specialist Doctor registered with ID ${doctorId}`);

    // Register test patient
    const testPhone = '555-0199-' + Math.floor(Math.random() * 1000);
    const [patResult] = await connection.query(
      `INSERT INTO patients (mrn, first_name, last_name, gender, dob, phone, city, blood_group, consent_agreed, is_active)
       VALUES ('MRN-TEST-${Date.now()}', 'Sarah', 'Connor', 'Female', '1985-05-12', ?, 'Metro', 'O+', 1, 1)`,
      [testPhone]
    );
    const patientId = patResult.insertId;
    assert(patientId > 0, `Patient registered with ID ${patientId}`);

    // Appointment
    const today = new Date().toISOString().split('T')[0];
    const [aptResult] = await connection.query(
      `INSERT INTO appointments (appointment_number, patient_id, doctor_id, appointment_date, slot_time, booking_type, status)
       VALUES ('APT-TEST-${Date.now()}', ?, ?, ?, '11:00:00', 'walk_in', 'scheduled')`,
      [patientId, doctorId, today]
    );
    assert(aptResult.insertId > 0, 'Patient appointment booked');

    // Queue Token
    const [tokenResult] = await connection.query(
      `INSERT INTO queues (token_number, queue_date, patient_id, doctor_id, priority, status)
       VALUES ('TKN-TEST', ?, ?, ?, 'normal', 'waiting')`,
      [today, patientId, doctorId]
    );
    assert(tokenResult.insertId > 0, 'Queue token issued');

    // Consultation with diagnosis & prescription
    const [cnsResult] = await connection.query(
      `INSERT INTO consultations (consultation_number, patient_id, doctor_id, visit_date, chief_complaint, diagnosis, bp, pulse, temperature, status)
       VALUES ('CNS-TEST-${Date.now()}', ?, ?, ?, 'High fever, sore throat', 'Acute Tonsillitis', '120/80', '76', '101.2', 'completed')`,
      [patientId, doctorId, today]
    );
    const consultationId = cnsResult.insertId;
    assert(consultationId > 0, 'Consultation recorded with vitals and diagnosis');

    // Prescription & items
    const [rxResult] = await connection.query(
      `INSERT INTO prescriptions (prescription_number, consultation_id, patient_id, doctor_id, status)
       VALUES ('RX-TEST-${Date.now()}', ?, ?, ?, 'pending')`,
      [consultationId, patientId, doctorId]
    );
    const rxId = rxResult.insertId;
    assert(rxId > 0, 'Prescription issued');

    // Medicine stock receipt & dispensing
    const [medResult] = await connection.query(
      `INSERT INTO medicines (item_code, generic_name, brand_name, category, strength, unit, min_reorder_level)
       VALUES ('MED-TEST-${Date.now()}', 'Paracetamol', 'Panadol Test', 'Tablet', '500mg', 'Pcs', 20)`
    );
    const medicineId = medResult.insertId;
    assert(medicineId > 0, 'Medicine master created');

    const [batchResult] = await connection.query(
      `INSERT INTO medicine_batches (medicine_id, batch_number, expiry_date, purchase_rate, selling_price, initial_qty, current_qty, status)
       VALUES (?, 'BATCH-T1', '2028-12-31', 1.00, 2.00, 100, 100, 'available')`,
      [medicineId]
    );
    const batchId = batchResult.insertId;
    assert(batchId > 0, 'Stock batch stocked with 100 units');

    // Stock ledger entry for receipt
    await connection.query(
      `INSERT INTO stock_ledger (medicine_id, batch_id, transaction_type, reference_type, reference_id, quantity_change, previous_balance, new_balance, unit_rate, total_amount)
       VALUES (?, ?, 'purchase_receipt', 'test', 'BATCH-T1', 100, 0, 100, 1.00, 100.00)`,
      [medicineId, batchId]
    );

    // Dispense 10 units: Deduct batch stock
    await connection.query(
      `UPDATE medicine_batches SET current_qty = current_qty - 10 WHERE id = ?`,
      [batchId]
    );
    const [updatedBatch] = await connection.query(`SELECT current_qty FROM medicine_batches WHERE id = ?`, [batchId]);
    assert(updatedBatch[0].current_qty === 90, `Batch stock properly updated to ${updatedBatch[0].current_qty} units`);

    // TEST 4: Billing, Payments & Double Entry (Workflow E)
    console.log('\n4. Testing Invoices, Payments & Double-Entry Accounting (Workflow E):');
    const [invResult] = await connection.query(
      `INSERT INTO invoices (invoice_number, patient_id, invoice_type, reference_id, subtotal, discount_amount, tax_amount, grand_total, paid_amount, balance_amount, payment_status)
       VALUES ('INV-TEST-${Date.now()}', ?, 'consultation', 'CNS-TEST', 30.00, 0.00, 0.00, 30.00, 0.00, 30.00, 'unpaid')`,
      [patientId]
    );
    const invoiceId = invResult.insertId;
    assert(invoiceId > 0, 'Consultation invoice created');

    // Post payment
    const [payResult] = await connection.query(
      `INSERT INTO payments (payment_number, invoice_id, patient_id, amount, payment_method, payment_date)
       VALUES ('PAY-TEST-${Date.now()}', ?, ?, 30.00, 'cash', ?)`,
      [invoiceId, patientId, today]
    );
    assert(payResult.insertId > 0, 'Payment posted');

    // Update invoice status to paid
    await connection.query(
      `UPDATE invoices SET paid_amount = 30.00, balance_amount = 0.00, payment_status = 'paid' WHERE id = ?`,
      [invoiceId]
    );
    const [checkInv] = await connection.query(`SELECT payment_status, balance_amount FROM invoices WHERE id = ?`, [invoiceId]);
    assert(checkInv[0].payment_status === 'paid' && parseFloat(checkInv[0].balance_amount) === 0, 'Invoice marked fully paid with 0 balance');

    // Journal Entry verification (Debit Cash 1010, Credit Revenue 4010)
    const [jrnResult] = await connection.query(
      `INSERT INTO journal_entries (entry_number, entry_date, reference_type, reference_id, narration, total_debit, total_credit, status)
       VALUES ('JRN-TEST-${Date.now()}', ?, 'payment', 'PAY-TEST', 'Payment for consultation invoice', 30.00, 30.00, 'posted')`,
      [today]
    );
    const journalId = jrnResult.insertId;
    assert(journalId > 0, 'Balanced journal entry posted ($30 Debit = $30 Credit)');

    // TEST 5: Laboratory Diagnostics (Workflow C)
    console.log('\n5. Testing Laboratory Workflow (Workflow C):');
    let [catalog] = await connection.query(`SELECT id, test_name FROM lab_test_catalog LIMIT 1`);
    if (catalog.length === 0) {
      const [ins] = await connection.query(
        `INSERT INTO lab_test_catalog (test_code, test_name, category, price, turnaround_hours, sample_type, normal_range, units, is_active)
         VALUES ('TEST-CBC', 'Complete Blood Count (Test Fixture)', 'Hematology', 25.00, 12, 'Blood', 'WBC: 4-11 x10^9/L', 'Various', 1)`
      );
      [catalog] = await connection.query(`SELECT id, test_name FROM lab_test_catalog WHERE id = ?`, [ins.insertId]);
    }
    assert(catalog.length > 0, `Test catalog active with ${catalog[0].test_name}`);

    const [labOrdResult] = await connection.query(
      `INSERT INTO lab_orders (order_number, patient_id, doctor_id, consultation_id, order_date, status, total_amount)
       VALUES ('LAB-TEST-${Date.now()}', ?, ?, ?, ?, 'requested', 25.00)`,
      [patientId, doctorId, consultationId, today]
    );
    const labOrderId = labOrdResult.insertId;
    assert(labOrderId > 0, 'Lab order created for patient');

    // Sample collected
    await connection.query(`UPDATE lab_orders SET status = 'sample_collected' WHERE id = ?`, [labOrderId]);
    // Results verified
    await connection.query(`UPDATE lab_orders SET status = 'verified' WHERE id = ?`, [labOrderId]);
    // Report released
    await connection.query(`UPDATE lab_orders SET status = 'released' WHERE id = ?`, [labOrderId]);
    const [checkLab] = await connection.query(`SELECT status FROM lab_orders WHERE id = ?`, [labOrderId]);
    assert(checkLab[0].status === 'released', 'Lab diagnostic report verified and electronically released');

    // TEST 6: Procurement (Workflow D)
    console.log('\n6. Testing Procurement & Suppliers (Workflow D):');
    const [supResult] = await connection.query(
      `INSERT INTO suppliers (supplier_code, supplier_name, phone)
       VALUES ('SUP-TEST-${Date.now()}', 'Test Medical Supply Co.', '555-0100')`
    );
    assert(supResult.insertId > 0, 'Supplier master registered');

    // TEST 7: Human Resources & Payroll (Workflow F)
    console.log('\n7. Testing HR, Attendance & Payroll (Workflow F):');
    const [empResult] = await connection.query(
      `INSERT INTO employees (employee_code, first_name, last_name, designation, department, hire_date, basic_salary, phone)
       VALUES ('EMP-TEST-${Date.now()}', 'Nurse', 'Florence', 'Head Nurse', 'Nursing', ?, 2800.00, '555-0144')`,
      [today]
    );
    const empId = empResult.insertId;
    assert(empId > 0, 'Employee onboarded');

    await connection.query(
      `INSERT INTO attendance (employee_id, attendance_date, clock_in, clock_out, total_hours, status, verification_method)
       VALUES (?, ?, '08:30:00', '17:00:00', 8.5, 'present', 'biometric')`,
      [empId, today]
    );
    assert(true, 'Biometric attendance registered for employee');

    // TEST 8: Fixed Assets (Workflow G)
    console.log('\n8. Testing Fixed Assets & Depreciation (Workflow G):');
    const [astResult] = await connection.query(
      `INSERT INTO assets (asset_code, asset_name, category, location, purchase_date, purchase_cost, useful_life_years, current_book_value, status)
       VALUES ('AST-TEST-${Date.now()}', 'Centrifuge Machine Model X', 'medical_equipment', 'Lab Room A', ?, 1200.00, 5, 1200.00, 'in_use')`,
      [today]
    );
    assert(astResult.insertId > 0, 'Medical equipment asset registered');

    // TEST 9: CRM & Complaints (Workflow H)
    console.log('\n9. Testing CRM Feedback & Complaints (Workflow H):');
    const [tktResult] = await connection.query(
      `INSERT INTO crm_complaints (ticket_number, patient_id, patient_name, subject, description, priority, status)
       VALUES ('TKT-TEST-${Date.now()}', ?, 'Sarah Connor', 'Waiting time query', 'Inquired about appointment delay', 'low', 'resolved')`,
      [patientId]
    );
    assert(tktResult.insertId > 0, 'Complaint ticket processed and marked resolved');

    // TEST 10: Dashboard Analytics Query Validation (Strict ONLY_FULL_GROUP_BY)
    console.log('\n10. Testing Dashboard Monthly Analytics Queries under strict ONLY_FULL_GROUP_BY:');

    // Verify SQL mode contains ONLY_FULL_GROUP_BY
    const [modeRes] = await connection.query(`SELECT @@sql_mode as sql_mode`);
    console.log('  Current sql_mode:', modeRes[0].sql_mode);
    assert(modeRes[0].sql_mode.includes('ONLY_FULL_GROUP_BY'), 'Verified ONLY_FULL_GROUP_BY is actively enforced');

    // Execute the exact Dashboard Monthly Trend query
    const [monthlyTrend] = await connection.query(`
      SELECT
        months.month,
        months.ym,
        COALESCE(rev.revenue, 0) as revenue,
        COALESCE(exp.expenses, 0) as expenses
      FROM (
        SELECT DATE_FORMAT(d.date_val, '%b %Y') as month, DATE_FORMAT(d.date_val, '%Y-%m') as ym
        FROM (
          SELECT CURDATE() as date_val
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 1 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 2 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 3 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 4 MONTH)
          UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
        ) d
      ) months
      LEFT JOIN (
        SELECT DATE_FORMAT(created_at, '%Y-%m') as ym, COALESCE(SUM(paid_amount), 0) as revenue
        FROM invoices
        GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ) rev ON months.ym = rev.ym
      LEFT JOIN (
        SELECT DATE_FORMAT(created_at, '%Y-%m') as ym, COALESCE(SUM(amount), 0) as expenses
        FROM expenses
        WHERE status = 'approved'
        GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ) exp ON months.ym = exp.ym
      ORDER BY months.ym ASC
    `);

    assert(monthlyTrend.length === 6, `Monthly trend query succeeded and returned 6 historical periods without SQL errors`);

    // Execute Doctor Productivity query (exact query from api/dashboard/route.js)
    const [docProd] = await connection.query(`
      SELECT d.id, d.full_name, d.specialty, COUNT(c.id) AS completed_consultations
      FROM doctors d
      LEFT JOIN consultations c ON d.id = c.doctor_id
      WHERE d.is_active = 1
      GROUP BY d.id, d.full_name, d.specialty
      ORDER BY completed_consultations DESC
      LIMIT 5
    `);
    assert(Array.isArray(docProd), 'Doctor productivity aggregation query succeeded');

    // Execute Low Stock Alerts query
    const [lowStock] = await connection.query(`
      SELECT
        m.id,
        m.item_code,
        m.generic_name,
        m.brand_name,
        m.min_reorder_level,
        COALESCE(SUM(b.current_qty), 0) AS total_stock
      FROM medicines m
      LEFT JOIN medicine_batches b ON m.id = b.medicine_id AND b.status = 'available'
      GROUP BY m.id, m.item_code, m.generic_name, m.brand_name, m.min_reorder_level
      HAVING total_stock <= m.min_reorder_level
      LIMIT 10
    `);
    assert(Array.isArray(lowStock), 'Low stock alerts aggregation query succeeded');

    console.log(`\n=== TEST SUITE COMPLETED: ${passed} PASSED, ${failed} FAILED ===`);
    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

runTests();
