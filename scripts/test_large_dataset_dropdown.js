const fs = require('fs');
const mysql = require('mysql2/promise');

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

async function testLargeDatasetDropdown() {
  console.log('=== VERIFYING SEARCHABLE DROPDOWNS ON LARGE DATASETS ===\n');

  // Test 1: Component Filtering Algorithm Verification on 1,000 synthetic records
  console.log('--- Test 1: SearchableSelect Filtering Algorithm Performance on 1,000 Records ---');
  const syntheticOptions = [];
  const firstNames = ['Muhammad', 'Fatima', 'Ali', 'Ayesha', 'Ahmed', 'Zainab', 'Usman', 'Mariam', 'Bilal', 'Sara'];
  const lastNames = ['Khan', 'Ahmed', 'Malik', 'Chaudhry', 'Shah', 'Qureshi', 'Siddiqui', 'Raza', 'Butt', 'Javed'];
  const departments = ['Cardiology', 'Pediatrics', 'General Medicine', 'Neurology', 'Orthopedics', 'Dermatology'];

  for (let i = 1; i <= 1000; i++) {
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[i % lastNames.length];
    const dept = departments[i % departments.length];
    const code = `PAT-${String(i).padStart(4, '0')}`;
    syntheticOptions.push({
      value: String(i),
      label: `${fn} ${ln} (#${i})`,
      code: code,
      subtext: `${dept} | MRN: MRN-${10000 + i}`,
      disabled: false,
    });
  }

  console.log(`Generated ${syntheticOptions.length} synthetic records in memory.`);

  // Filtering function matching SearchableSelect.js exactly
  function filterSearchableSelect(options, searchTerm) {
    if (!searchTerm.trim()) return options;
    const q = searchTerm.toLowerCase().trim();
    const tokens = q.split(/\s+/).filter(Boolean);
    return options.filter((opt) => {
      const labelText = (opt.label || '').toLowerCase();
      const codeText = (opt.code || '').toLowerCase();
      const subText = (opt.subtext || '').toLowerCase();
      const valText = (opt.value || '').toLowerCase();
      const combined = `${labelText} ${codeText} ${subText} ${valText}`;
      return tokens.every((tok) => combined.includes(tok));
    });
  }

  // Verification 1A: Search item at position 999 (far beyond any 20 or 50 pagination limit)
  const t0 = process.hrtime.bigint();
  const searchResult999 = filterSearchableSelect(syntheticOptions, 'PAT-0999');
  const t1 = process.hrtime.bigint();
  const durationMs1 = Number(t1 - t0) / 1e6;

  console.log(`  Query "PAT-0999" returned ${searchResult999.length} match in ${durationMs1.toFixed(3)}ms`);
  if (searchResult999.length !== 1 || searchResult999[0].code !== 'PAT-0999') {
    throw new Error('Failed to find PAT-0999 at the tail of 1000 records!');
  }
  console.log(`  [PASS] Found item at tail (index 998): ${searchResult999[0].label} (${searchResult999[0].subtext})`);

  // Verification 1B: Search tokenized multi-field query matching deep records
  const targetRecord = syntheticOptions[54]; // #55
  const multiQuery = `${targetRecord.label.split(' ')[0]} ${targetRecord.code} MRN-${10000 + 55}`;
  const searchResultMulti = filterSearchableSelect(syntheticOptions, multiQuery);
  console.log(`  Query "${multiQuery}" returned ${searchResultMulti.length} match.`);
  if (searchResultMulti.length !== 1 || searchResultMulti[0].code !== targetRecord.code) {
    throw new Error('Failed multi-token search across deep records!');
  }
  console.log(`  [PASS] Multi-token deep search verified: ${searchResultMulti[0].label} - ${searchResultMulti[0].code}`);

  // Test 2: Database Sandbox API Query Verification on Large Dataset
  console.log('\n--- Test 2: Database-Backed Search Query on 500 Seeded Fixture Records ---');
  const sandboxDb = 'dispensary_erp_large_dataset_test';
  const conn = await mysql.createConnection({ host, port, user, password, multipleStatements: true });

  try {
    await conn.query(`DROP DATABASE IF EXISTS \`${sandboxDb}\``);
    await conn.query(`CREATE DATABASE \`${sandboxDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${sandboxDb}\``);

    // Create minimal schema for test
    await conn.query(`
      CREATE TABLE patients (
        id INT AUTO_INCREMENT PRIMARY KEY,
        mrn VARCHAR(50) NOT NULL UNIQUE,
        full_name VARCHAR(150) NOT NULL,
        phone VARCHAR(50),
        gender ENUM('male', 'female', 'other') DEFAULT 'male',
        date_of_birth DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Bulk insert 500 patients
    const insertValues = [];
    for (let i = 1; i <= 500; i++) {
      const fn = firstNames[i % firstNames.length];
      const ln = lastNames[i % lastNames.length];
      const mrn = `DMS-PAT-${String(i).padStart(5, '0')}`;
      const fullName = `${fn} ${ln} Patient_${i}`;
      const phone = `+92-300-${String(1000000 + i).slice(1)}`;
      insertValues.push(`('${mrn}', '${fullName}', '${phone}', 'male', '1990-01-01')`);
    }

    await conn.query(`INSERT INTO patients (mrn, full_name, phone, gender, date_of_birth) VALUES ${insertValues.join(',')}`);
    const [cnt] = await conn.query('SELECT COUNT(*) as total FROM patients');
    console.log(`✓ Seeded ${cnt[0].total} synthetic patient records in sandbox database ${sandboxDb}.`);

    // Test API query filtering simulating /api/patients?search=
    const searchTerm = 'Patient_487';
    const [queryRows] = await conn.query(
      `SELECT id, mrn, full_name, phone FROM patients 
       WHERE full_name LIKE ? OR mrn LIKE ? OR phone LIKE ? 
       ORDER BY full_name ASC LIMIT 50`,
      [`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`]
    );

    console.log(`  Searched for "${searchTerm}" -> Found ${queryRows.length} matches:`);
    console.log(`  Match: ID=${queryRows[0].id}, MRN=${queryRows[0].mrn}, Name=${queryRows[0].full_name}`);

    if (queryRows.length !== 1 || queryRows[0].mrn !== 'DMS-PAT-00487') {
      throw new Error(`Expected exactly 1 match with MRN DMS-PAT-00487, got ${queryRows.length}`);
    }
    console.log('  [PASS] Database search accurately returned record #487 far exceeding pagination boundaries.');

    await conn.query(`DROP DATABASE \`${sandboxDb}\``);
  } finally {
    await conn.end();
  }

  console.log('\n[SUCCESS] Large dataset dropdown search and database filtering verified with 100% precision.');
}

testLargeDatasetDropdown().catch(err => {
  console.error(err);
  process.exit(1);
});
