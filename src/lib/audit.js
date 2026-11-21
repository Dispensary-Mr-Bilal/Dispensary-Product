// Dispensary ERP Audit Logger
import { query } from './db';

/**
 * Log an audit action to the database
 * @param {object} param0 
 * @param {number|null} param0.userId
 * @param {string} param0.userName
 * @param {string} param0.action - e.g. 'PATIENT_CREATE', 'MEDICINE_DISPENSE', 'INVOICE_PAY'
 * @param {string} param0.module - e.g. 'patients', 'pharmacy', 'billing'
 * @param {string|number} [param0.recordId]
 * @param {object} [param0.details]
 * @param {string} [param0.ipAddress]
 */
export async function logAudit({
  userId = null,
  userName = 'System',
  action,
  module,
  recordId = null,
  details = null,
  ipAddress = '127.0.0.1',
}) {
  try {
    const detailsJson = details ? JSON.stringify(details) : null;
    await query(
      `INSERT INTO audit_logs (user_id, user_name, action, module, record_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, userName, action, module, recordId ? String(recordId) : null, detailsJson, ipAddress]
    );
  } catch (err) {
    console.error('Audit Logging Error:', err.message);
  }
}
