// Dispensary ERP Security & API Response Helpers
import { NextResponse } from 'next/server';
import { normalizeErrorDetails } from './validation';

/**
 * Standard Success JSON Response
 */
export function apiSuccess(data = null, message = 'Success', status = 200, pagination = null) {
  const body = {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
  };
  if (pagination) {
    body.pagination = pagination;
  }
  return NextResponse.json(body, { status });
}

/**
 * Standard Safe & Normalized Error JSON Response
 */
export function apiError(message = 'An error occurred', status = 400, errors = null) {
  const normalized = normalizeErrorDetails(message, status, errors);
  if (normalized.isInternal) {
    console.error('[API Safe Error Normalized]', typeof message === 'string' ? message : message?.message || message);
  }
  const body = {
    success: false,
    message: normalized.message,
    code: normalized.code,
    errors: normalized.errors,
    timestamp: new Date().toISOString(),
  };
  if (normalized.fieldErrors) {
    body.fieldErrors = normalized.fieldErrors;
  }
  return NextResponse.json(body, { status: normalized.status });
}

/**
 * Sanitize strings to prevent XSS / malicious control characters
 */
export function sanitizeString(input) {
  if (typeof input !== 'string') return input;
  return input
    .replace(/[<>]/g, '') // strip raw tags
    .trim();
}

/**
 * Mask sensitive CNIC / National ID for display
 */
export function maskCNIC(cnic) {
  if (!cnic || typeof cnic !== 'string') return '-';
  if (cnic.length < 8) return cnic;
  return cnic.substring(0, 5) + '*****' + cnic.substring(cnic.length - 2);
}
