// Dispensary ERP Database Pool Connection Manager
import mysql from 'mysql2/promise';

let _poolInstance = null;

export function getPool() {
  if (!_poolInstance) {
    const isSslEnabled = process.env.MYSQL_SSL === 'true' || process.env.TIDB_ENABLE_SSL === 'true';

    _poolInstance = mysql.createPool({
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: parseInt(process.env.MYSQL_PORT || '3306', 10),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'dispensary_erp',
      waitForConnections: true,
      connectionLimit: 15,
      maxIdle: 10,
      idleTimeout: 60000,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
      dateStrings: true,
      ...(isSslEnabled ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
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
