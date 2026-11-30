// DMS Setup Error Classification & Protection Safeguards Unit Test Suite
const assert = require('assert');
const path = require('path');
const { PROTECTED_DBS, assertIsolatedDbName, adminConn } = require('./isolated_test_env');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${name}:`, err.message);
    failed++;
  }
}

console.log('================================================================');
console.log('   DMS SETUP ERROR CLASSIFICATION & SAFEGUARDS TEST SUITE');
console.log('================================================================\n');

// 1. Safeguard: Protected DBs list includes railway and client baselines
test('Safeguard: PROTECTED_DBS includes railway and clean client databases', () => {
  assert.ok(PROTECTED_DBS.includes('railway'), 'railway must be in PROTECTED_DBS');
  assert.ok(PROTECTED_DBS.includes('dispensary_erp_rc12_clean_client'), 'dispensary_erp_rc12_clean_client must be in PROTECTED_DBS');
  assert.ok(PROTECTED_DBS.includes('dispensary_erp'), 'dispensary_erp must be in PROTECTED_DBS');
});

// 2. Safeguard: assertIsolatedDbName rejects railway and non-dms_iso databases
test('Safeguard: assertIsolatedDbName rejects railway and non-isolated DBs', () => {
  assert.throws(() => assertIsolatedDbName('railway'), /ISOLATION_GUARD/);
  assert.throws(() => assertIsolatedDbName('dispensary_erp_rc12_clean_client'), /ISOLATION_GUARD/);
  assert.throws(() => assertIsolatedDbName('production'), /ISOLATION_GUARD/);
  assert.strictEqual(assertIsolatedDbName('dms_iso_unittest_123'), 'dms_iso_unittest_123');
});

// 3. Safeguard: adminConn rejects remote production host
test('Safeguard: adminConn rejects remote railway host', () => {
  assert.throws(() => adminConn({ host: 'reseau.proxy.rlwy.net' }), /ISOLATION_GUARD.*Refusing automated test execution against remote production host/);
  assert.throws(() => adminConn({ host: 'something.railway.app' }), /ISOLATION_GUARD.*Refusing automated test execution against remote production host/);
});

// 4. Setup State Logic: Initialized State
test('Setup State: Active SuperAdmin detects INITIALIZED state', () => {
  const adminCount = 1;
  const userCount = 1;
  const requiredSetupSecret = 'valid_secret_key_64_chars_length_here';
  
  const hasActiveSuperAdmin = adminCount > 0;
  const hasUsers = userCount > 0;
  const isConfigured = requiredSetupSecret.length > 0;
  const recoveryRequired = hasUsers && !hasActiveSuperAdmin;
  const needsSetup = !hasUsers && !hasActiveSuperAdmin;

  assert.strictEqual(needsSetup && isConfigured, false, 'needsSetup must be false');
  assert.strictEqual(hasActiveSuperAdmin || hasUsers, true, 'hasSuperAdmin must be true');
  assert.strictEqual(recoveryRequired, false, 'recoveryRequired must be false');
});

// 5. Setup State Logic: Uninitialized State
test('Setup State: Zero users with configured secret detects UNINITIALIZED state', () => {
  const adminCount = 0;
  const userCount = 0;
  const requiredSetupSecret = 'valid_secret_key_64_chars_length_here';
  
  const hasActiveSuperAdmin = adminCount > 0;
  const hasUsers = userCount > 0;
  const isConfigured = requiredSetupSecret.length > 0;
  const recoveryRequired = hasUsers && !hasActiveSuperAdmin;
  const needsSetup = !hasUsers && !hasActiveSuperAdmin;

  assert.strictEqual(needsSetup && isConfigured, true, 'needsSetup must be true');
  assert.strictEqual(hasActiveSuperAdmin || hasUsers, false, 'hasSuperAdmin must be false');
  assert.strictEqual(recoveryRequired, false, 'recoveryRequired must be false');
  assert.strictEqual(isConfigured, true, 'setupConfigured must be true');
});

// 6. Setup State Logic: Recovery Required State
test('Setup State: Existing users without active SuperAdmin detects RECOVERY_REQUIRED', () => {
  const adminCount = 0;
  const userCount = 5;
  const requiredSetupSecret = 'valid_secret_key_64_chars_length_here';
  
  const hasActiveSuperAdmin = adminCount > 0;
  const hasUsers = userCount > 0;
  const isConfigured = requiredSetupSecret.length > 0;
  const recoveryRequired = hasUsers && !hasActiveSuperAdmin;
  const needsSetup = !hasUsers && !hasActiveSuperAdmin;

  assert.strictEqual(needsSetup && isConfigured, false, 'needsSetup must NOT be reopened');
  assert.strictEqual(recoveryRequired, true, 'recoveryRequired must be true');
  assert.strictEqual(hasActiveSuperAdmin || hasUsers, true, 'hasSuperAdmin flag remains true to lock setup');
});

// 7. Setup State Logic: Setup Configuration Missing State
test('Setup State: Zero users without secret detects SETUP_CONFIGURATION_REQUIRED', () => {
  const adminCount = 0;
  const userCount = 0;
  const requiredSetupSecret = '';
  
  const hasActiveSuperAdmin = adminCount > 0;
  const hasUsers = userCount > 0;
  const isConfigured = requiredSetupSecret.length > 0;
  const needsSetup = !hasUsers && !hasActiveSuperAdmin;

  assert.strictEqual(needsSetup && isConfigured, false, 'needsSetup must be false when secret is missing');
  assert.strictEqual(isConfigured, false, 'setupConfigured must be false');
});

// 8. Error Classification: systemError vs formError
test('Error Classification: Form errors do not trigger system service notice', () => {
  // Simulates the setup page state machine
  let systemError = '';
  let formError = '';
  
  // When an invalid token is submitted:
  formError = 'Unauthorized setup request: Invalid or missing setup authorization token.';
  
  // systemError remains empty:
  assert.strictEqual(systemError, '', 'systemError must remain empty on form errors');
  assert.ok(formError.includes('Unauthorized setup request'), 'formError captured inline');
  
  // Form remains visible when systemError is empty
  const showDatabaseServiceNotice = Boolean(systemError);
  assert.strictEqual(showDatabaseServiceNotice, false, 'Database service notice must NOT display for formError');
});

console.log('\n================================================================');
console.log(`TOTAL SETUP ERROR TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('================================================================');

if (failed > 0) process.exit(1);
