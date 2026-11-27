/**
 * DMS Encrypted Backup & Isolated Restore Verification Utility
 * Uses AES-256-GCM encryption at rest + SHA-256 manifest + atomic temp-to-final promotion.
 * Encryption key is read from DMS_BACKUP_KEY (hex 32 bytes) or generated in-memory for isolated tests,
 * NEVER stored alongside backup files.
 */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function encryptBackupFile({ inputSqlPath, outputEncPath, keyHex }) {
  if (!keyHex || keyHex.length !== 64) {
    throw new Error('DMS_BACKUP_KEY must be a 64-char hex string (256-bit AES key)');
  }
  const key = Buffer.from(keyHex, 'hex');
  const rawSql = fs.readFileSync(inputSqlPath);
  const compressed = zlib.gzipSync(rawSql, { level: 9 });
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format: [4B magic "DMSB"][12B IV][16B AuthTag][ciphertext]
  const payload = Buffer.concat([Buffer.from('DMSB'), iv, authTag, encrypted]);
  const dir = path.dirname(outputEncPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${outputEncPath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, payload, { mode: 0o600 });
  fs.renameSync(tmpPath, outputEncPath); // atomic promotion

  return {
    outputEncPath,
    plaintextSha256: sha256Buffer(rawSql),
    encryptedSha256: sha256Buffer(payload),
    plaintextBytes: rawSql.length,
    encryptedBytes: payload.length,
  };
}

function decryptBackupFile({ inputEncPath, keyHex }) {
  if (!keyHex || keyHex.length !== 64) {
    throw new Error('DMS_BACKUP_KEY must be a 64-char hex string (256-bit AES key)');
  }
  const key = Buffer.from(keyHex, 'hex');
  const payload = fs.readFileSync(inputEncPath);
  if (payload.subarray(0, 4).toString('utf8') !== 'DMSB') {
    throw new Error('Invalid encrypted backup header');
  }
  const iv = payload.subarray(4, 16);
  const authTag = payload.subarray(16, 32);
  const ciphertext = payload.subarray(32);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const rawSql = zlib.gunzipSync(compressed);
  return {
    sql: rawSql.toString('utf8'),
    plaintextSha256: sha256Buffer(rawSql),
    plaintextBytes: rawSql.length,
  };
}

if (require.main === module) {
  (async () => {
    const mode = process.argv[2] || 'self-test';
    if (mode === 'self-test') {
      const { adminConn, ARTIFACT_SHA256 } = require('./isolated_test_env');
      const artifact = path.join(__dirname, '..', 'backups', 'dms_clean_client_initialization_pkr_1795762141688.sql');
      const tmpDir = path.join(__dirname, '..', '.tmp-backup-test');
      const encPath = path.join(tmpDir, 'test_backup.sql.enc');
      const keyHex = crypto.randomBytes(32).toString('hex');
      const dbName = `dms_iso_bk_${Date.now().toString(36)}`;

      console.log('1. Encrypting verified PKR artifact with AES-256-GCM...');
      const encMeta = encryptBackupFile({ inputSqlPath: artifact, outputEncPath: encPath, keyHex });
      console.log(`   Plaintext SHA-256: ${encMeta.plaintextSha256}`);
      console.log(`   Encrypted bytes:   ${encMeta.encryptedBytes} (magic=${fs.readFileSync(encPath).subarray(0, 4).toString('utf8')})`);

      console.log('2. Decrypting and verifying SHA-256 match...');
      const dec = decryptBackupFile({ inputEncPath: encPath, keyHex });
      if (dec.plaintextSha256 !== ARTIFACT_SHA256) {
        throw new Error(`Checksum mismatch! ${dec.plaintextSha256} !== ${ARTIFACT_SHA256}`);
      }
      console.log(`   Decrypted SHA-256 matches artifact: ${dec.plaintextSha256}`);

      console.log(`3. Restoring decrypted SQL into isolated DB ${dbName}...`);
      const conn = await adminConn();
      try {
        await conn.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
        await conn.query(`USE \`${dbName}\``);
        await conn.query('SET FOREIGN_KEY_CHECKS = 0');
        await conn.query(dec.sql);
        await conn.query('SET FOREIGN_KEY_CHECKS = 1');
        const [[r]] = await conn.query('SELECT COUNT(*) AS c FROM roles');
        const [[p]] = await conn.query('SELECT COUNT(*) AS c FROM role_permissions');
        const [[u]] = await conn.query('SELECT COUNT(*) AS c FROM users');
        console.log(`   Restored counts: roles=${r.c}, permissions=${p.c}, users=${u.c}`);
        if (r.c !== 15 || p.c !== 400 || u.c !== 0) throw new Error('Restored baseline mismatch');
      } finally {
        await conn.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
        await conn.end();
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
      console.log('BACKUP ENCRYPTION & ISOLATED RESTORE: PASS');
    }
  })().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
}

module.exports = { encryptBackupFile, decryptBackupFile };
