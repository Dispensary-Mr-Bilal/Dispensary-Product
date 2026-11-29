const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const zipPath = path.resolve('dist/DMS_v1.0.0_RC12_Final_Client_Handover.zip');
const testExtractDir = path.resolve('.tmp_extract_verify');
if (fs.existsSync(testExtractDir)) fs.rmSync(testExtractDir, { recursive: true, force: true });
fs.mkdirSync(testExtractDir, { recursive: true });

execSync(`tar -xf "${zipPath}" -C "${testExtractDir}"`);

const sumsFile = fs.readFileSync(path.join(testExtractDir, 'SHA256SUMS.txt'), 'utf8');
const lines = sumsFile.trim().split('\n');
let pass = 0, fail = 0;
for (const line of lines) {
  const parts = line.trim().split(/\s+/);
  const expectedHash = parts[0];
  const rel = parts.slice(1).join(' ');
  const filePath = path.join(testExtractDir, rel);
  if (!fs.existsSync(filePath)) {
    console.error('MISSING:', rel);
    fail++;
    continue;
  }
  const actualHash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
  if (actualHash !== expectedHash) {
    console.error('MISMATCH:', rel, actualHash, expectedHash);
    fail++;
  } else {
    pass++;
  }
}
fs.rmSync(testExtractDir, { recursive: true, force: true });
console.log(`Archive Verification Result: ${pass} PASSED, ${fail} FAILED.`);
if (fail > 0) process.exit(1);
