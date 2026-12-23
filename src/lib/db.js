// Dispensary ERP Database Pool Connection Manager
import mysql from 'mysql2/promise';
import fs from 'fs';

let _poolInstance = null;

/**
 * Resolves CA certificate from environment variables or file path
 * Supports:
 * - Direct PEM strings (with real newlines or escaped \n)
 * - Base64 encoded PEM strings (prefixed with 'base64:' or raw)
 * - Local file paths
 */
export function resolveCaCertificate(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let trimmed = raw.trim();
  if (!trimmed) return null;

  // Strip wrapping quotes if provided in .env
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  if (!trimmed) return null;

  // 1. Base64 prefix format
  if (trimmed.startsWith('base64:')) {
    try {
      const decoded = Buffer.from(trimmed.slice(7).trim(), 'base64').toString('utf8');
      if (decoded.includes('-----BEGIN CERTIFICATE-----')) {
        return decoded;
      }
    } catch {}
  }

  // 2. Direct PEM format (with real newlines or escaped \n)
  if (trimmed.includes('-----BEGIN CERTIFICATE-----')) {
    return trimmed.replace(/\\n/g, '\n');
  }

  // 3. File path check
  try {
    if (fs.existsSync(trimmed)) {
      const fileContent = fs.readFileSync(trimmed, 'utf8');
      if (fileContent.includes('-----BEGIN CERTIFICATE-----')) {
        return fileContent;
      }
    }
  } catch {}

  // 4. Raw base64 string without prefix
  try {
    const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
    if (decoded.includes('-----BEGIN CERTIFICATE-----')) {
      return decoded;
    }
  } catch {}

  return null;
}

/**
 * Builds the SSL configuration object for mysql2.
 * Never disables certificate validation (rejectUnauthorized is strictly true).
 */
export function getSslConfig() {
  const rawCa = process.env.MYSQL_SSL_CA || process.env.MYSQL_CA_CERT;
  const caContent = resolveCaCertificate(rawCa);
  const isSslEnabled = process.env.MYSQL_SSL === 'true' || process.env.MYSQL_SSL === '1' || Boolean(caContent);
  if (!isSslEnabled) {
    return null;
  }

  const sslConfig = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  };

  if (caContent) {
    sslConfig.ca = [caContent];
  }

  return sslConfig;
}

export function getPool() {
  if (!_poolInstance) {
    const host = process.env.MYSQL_HOST?.trim();
    const database = process.env.MYSQL_DATABASE?.trim();
    const user = process.env.MYSQL_USER?.trim();

    if (!host || !database || !user) {
      throw new Error('Database configuration missing: MYSQL_HOST, MYSQL_DATABASE, and MYSQL_USER must be configured.');
    }

    const ssl = getSslConfig();

    _poolInstance = mysql.createPool({
      host,
      port: parseInt(process.env.MYSQL_PORT || '3306', 10),
      user,
      password: process.env.MYSQL_PASSWORD ?? '',
      database,
      waitForConnections: true,
      connectionLimit: 15,
      maxIdle: 10,
      idleTimeout: 60000,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
      dateStrings: true,
      ...(ssl ? { ssl } : {}),
    });
  }
  return _poolInstance;
}

export const pool = {
  getConnection: () => getPool().getConnection(),
  execute: (...args) => getPool().execute(...args),
  query: (...args) => getPool().query(...args),
  end: () => getPool().end(),
};

/**
 * Execute parameterized query
 * @param {string} sql 
 * @param {Array} params 
 * @returns {Promise<any>}
 */
export async function query(sql, params = []) {
  try {
    const p = getPool();
    const [results] = await p.execute(sql, params);
    return results;
  } catch (error) {
    console.error('Database Query Error:', error.message, 'SQL:', sql);
    throw error;
  }
}

/**
 * Execute multiple queries in a transaction
 * @param {Function} callback (connection) => Promise
 */
export async function withTransaction(callback) {
  const p = getPool();
  const connection = await p.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    console.error('Transaction Rollback Error:', error.message);
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Check connectivity to MySQL Server
 */
export async function testConnection() {
  try {
    const p = getPool();
    const [rows] = await p.query('SELECT 1 as connected');
    return { success: true, connected: rows[0].connected === 1 };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
