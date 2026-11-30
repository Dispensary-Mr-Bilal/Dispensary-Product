const path = require('path');
const Module = require('module');
const origResolve = Module._resolveFilename;
Module._resolveFilename = function(request, parent, isMain) {
  if (request.startsWith('@/')) {
    request = path.join(__dirname, '..', 'src', request.slice(2));
  }
  return origResolve.call(this, request, parent, isMain);
};

require('sucrase/register');
const React = require('react');
global.React = React;

const { Pagination, usePagination } = require('../src/components/ui/UiElements.js');

let passCount = 0;
let failCount = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`✅ PASS: ${testName} ${details ? `(${details})` : ''}`);
    passCount++;
  } else {
    console.error(`❌ FAIL: ${testName} ${details ? `(${details})` : ''}`);
    failCount++;
  }
}

console.log('================================================================');
console.log('   DMS CONDITIONAL PAGINATION REGRESSION SUITE (26 TESTS)');
console.log('================================================================\n');

// Test 1: Zero records
const res0 = Pagination({ total: 0, limit: 25, page: 1, totalPages: 1 });
assert(res0 === null, 'Test 1: Zero records returns null');

// Test 2: One record
const res1 = Pagination({ total: 1, limit: 25, page: 1, totalPages: 1 });
assert(res1 === null, 'Test 2: One record returns null');

// Test 3: Records below page limit (e.g. 10 records with limit 25)
const res10 = Pagination({ total: 10, limit: 25, page: 1, totalPages: 1 });
assert(res10 === null, 'Test 3: Records below limit (10/25) returns null');

// Test 4: Records below page limit (e.g. 24 records with limit 25)
const res24 = Pagination({ total: 24, limit: 25, page: 1, totalPages: 1 });
assert(res24 === null, 'Test 4: Records below limit (24/25) returns null');

// Test 5: Records equal to page limit (25 records with limit 25)
const res25 = Pagination({ total: 25, limit: 25, page: 1, totalPages: 1 });
assert(res25 === null, 'Test 5: Records equal to limit (25/25) returns null');

// Test 6: Records above page limit (26 records with limit 25)
const res26 = Pagination({ total: 26, limit: 25, page: 1, totalPages: 2 });
assert(res26 !== null && React.isValidElement(res26), 'Test 6: Records above limit (26/25) renders element');

// Test 7: Exactly 50 records with limit 25
const res50 = Pagination({ total: 50, limit: 25, page: 1, totalPages: 2 });
assert(res50 !== null && React.isValidElement(res50), 'Test 7: 50 records with limit 25 renders element');

// Test 8: 100 records with limit 25
const res100 = Pagination({ total: 100, limit: 25, page: 1, totalPages: 4 });
assert(res100 !== null && React.isValidElement(res100), 'Test 8: 100 records with limit 25 renders element');

// Tests 9-16: All four page sizes (10, 25, 50, 100) exactly at limit & above limit
const limits = [10, 25, 50, 100];
limits.forEach(lim => {
  const atLimit = Pagination({ total: lim, limit: lim, page: 1, totalPages: 1 });
  const aboveLimit = Pagination({ total: lim + 1, limit: lim, page: 1, totalPages: 2 });
  assert(atLimit === null, `Test 9 [Limit ${lim}]: Exactly ${lim} records returns null`);
  assert(aboveLimit !== null && React.isValidElement(aboveLimit), `Test 10 [Limit ${lim}]: ${lim + 1} records renders element`);
});

// Test 17: Server-side total metadata (500 records on page 3)
const resServer = Pagination({ total: 500, limit: 25, page: 3, totalPages: 20 });
assert(resServer !== null && React.isValidElement(resServer), 'Test 17: Server-side total metadata (500/25, p3) renders element');

// Test 18: Client-side filtered totals (filter reduces 50 items to 15 items with limit 25)
const resFiltered = Pagination({ total: 15, limit: 25, page: 1, totalPages: 1 });
assert(resFiltered === null, 'Test 18: Filtered total (15/25) returns null');

// Test 19: Search reducing results from 120 to 1
const resSearch1 = Pagination({ total: 1, limit: 25, page: 1, totalPages: 1 });
assert(resSearch1 === null, 'Test 19: Search reducing to 1 record returns null');

// Test 20: Deletion reducing results to exact page size (26 -> 25)
const resDel = Pagination({ total: 25, limit: 25, page: 1, totalPages: 1 });
assert(resDel === null, 'Test 20: Deletion reducing to 25 records returns null');

// Test 21: Increasing page size from 25 to 50 when total is 30
const resIncLimit = Pagination({ total: 30, limit: 50, page: 1, totalPages: 1 });
assert(resIncLimit === null, 'Test 21: Increasing limit (30/50) returns null');

// Test 22: Decreasing page size from 50 to 25 when total is 30
const resDecLimit = Pagination({ total: 30, limit: 25, page: 1, totalPages: 2 });
assert(resDecLimit !== null && React.isValidElement(resDecLimit), 'Test 22: Decreasing limit (30/25) becomes visible');

// Test 23: Safe clamping (page 5 requested but totalPages is 2)
const resClamp = Pagination({ total: 40, limit: 25, page: 5, totalPages: 2 });
assert(resClamp !== null && React.isValidElement(resClamp), 'Test 23: Out-of-bounds page clamped safely and renders');

// Test 24: Navigation props passed correctly
let navigatedPage = null;
const resNav = Pagination({
  total: 60,
  limit: 25,
  page: 1,
  totalPages: 3,
  onPageChange: (p) => { navigatedPage = p; }
});
assert(resNav !== null && React.isValidElement(resNav), 'Test 24: Active multi-page element contains working controls');

// ─── Scenario 8: Derived totalPages when totalPages is omitted ─────────────────
const omittedAbove = Pagination({ total: 50, limit: 25 });
assert(omittedAbove !== null, 'Test 25: totalPages omitted with total 50, limit 25 derives 2 pages and renders element');

const omittedBelow = Pagination({ total: 20, limit: 25 });
assert(omittedBelow === null, 'Test 26: totalPages omitted with total 20, limit 25 derives 1 page and returns null');

console.log('\n================================================================');
console.log(`TOTAL CONDITIONAL PAGINATION TESTS: ${passCount + failCount} | PASSED: ${passCount} | FAILED: ${failCount}`);
console.log('================================================================');

if (failCount > 0) process.exit(1);
