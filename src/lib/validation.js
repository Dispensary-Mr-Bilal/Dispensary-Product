// Dispensary ERP Input Validation using Zod
import { z } from 'zod';

export function splitPatientFullName(fullName = '') {
  const clean = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!clean) return { first_name: '', last_name: '' };
  const idx = clean.indexOf(' ');
  if (idx === -1) return { first_name: clean.slice(0, 60), last_name: '' };
  return {
    first_name: clean.slice(0, idx).slice(0, 60),
    last_name: clean.slice(idx + 1).slice(0, 60),
  };
}

export const PatientSchema = z.object({
  patient_name: z.string().trim().min(2, 'Patient name must be at least 2 characters').max(120).optional(),
  full_name: z.string().trim().min(2, 'Patient name must be at least 2 characters').max(120).optional(),
  first_name: z.string().trim().min(1).max(60).optional(),
  last_name: z.string().trim().max(60).optional().default(''),
  gender: z.enum(['Male', 'Female', 'Other']),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD').optional().nullable().or(z.literal('')),
  phone: z.string().min(7, 'Valid phone number is required').max(30),
  cnic: z.string().max(30).optional().nullable(),
  email: z.string().email('Invalid email address').optional().nullable().or(z.literal('')),
  address: z.string().max(255).optional().nullable(),
  city: z.string().max(80).default('Local'),
  blood_group: z.string().max(10).optional().nullable(),
  marital_status: z.string().max(20).optional().nullable(),
  guardian_name: z.string().max(120).optional().nullable(),
  guardian_phone: z.string().max(30).optional().nullable(),
  emergency_contact_name: z.string().max(120).optional().nullable(),
  emergency_contact_phone: z.string().max(30).optional().nullable(),
  referral_source: z.string().max(100).optional().default('Walk-in'),
  allergies: z.string().optional().nullable(),
  chronic_conditions: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  consent_agreed: z.boolean().default(true),
  patient_type: z.enum(['paid', 'free']).optional().default('paid'),
  patient_category: z.enum(['walk_in', 'regular', 'clinic_employee', 'employee_family']).optional().default('regular'),
  benefit_employee_id: z.union([z.number().int().positive(), z.string(), z.null()]).optional().nullable(),
  benefit_relationship: z.enum(['self', 'father', 'mother', 'husband', 'wife', 'son', 'daughter']).optional().nullable(),
  eligibility_status: z.enum(['active', 'inactive', 'revoked']).optional().default('active'),
  effective_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Effective from date must be YYYY-MM-DD').optional().nullable().or(z.literal('')),
  effective_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Effective to date must be YYYY-MM-DD').optional().nullable().or(z.literal('')),
  benefit_notes: z.string().max(255).optional().nullable(),
}).superRefine((data, ctx) => {
  const combined = (data.patient_name || data.full_name || `${data.first_name || ''} ${data.last_name || ''}`).trim();
  if (combined.length < 2) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['patient_name'],
      message: 'Patient name must be at least 2 characters',
    });
  }
}).transform((data) => {
  const rawFull = (data.patient_name || data.full_name || '').trim();
  if (rawFull) {
    const split = splitPatientFullName(rawFull);
    return {
      ...data,
      first_name: split.first_name,
      last_name: split.last_name,
      patient_name: rawFull,
      dob: data.dob ? data.dob : null,
    };
  }
  return {
    ...data,
    first_name: (data.first_name || '').trim(),
    last_name: (data.last_name || '').trim(),
    patient_name: `${data.first_name || ''} ${data.last_name || ''}`.trim(),
    dob: data.dob ? data.dob : null,
  };
});

export const DoctorSchema = z.object({
  full_name: z.string().min(2, 'Full name is required').max(120),
  qualification: z.string().min(2, 'Qualification is required').max(150),
  department: z.string().min(2, 'Department is required').max(80),
  specialty: z.string().min(2, 'Specialty is required').max(100),
  consultation_fee: z.number().min(0, 'Fee cannot be negative'),
  room_number: z.string().max(30).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  is_active: z.number().min(0).max(1).default(1),
});

export const AppointmentSchema = z.object({
  patient_id: z.number().int().positive('Patient is required'),
  doctor_id: z.number().int().positive('Doctor is required'),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  slot_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Slot time must be HH:MM or HH:MM:SS'),
  booking_type: z.enum(['walk_in', 'telephone', 'front_desk', 'follow_up']).default('walk_in'),
  reason: z.string().max(255).optional().nullable(),
});

export const QueueCheckInSchema = z.object({
  patient_id: z.number().int().positive('Patient ID is required'),
  doctor_id: z.number().int().positive('Doctor ID is required'),
  appointment_id: z.number().int().positive().optional().nullable(),
  department: z.string().max(80).default('General OPD'),
  priority: z.enum(['normal', 'emergency', 'elderly', 'vip']).default('normal'),
});

export const ConsultationSchema = z.object({
  patient_id: z.number().int().positive(),
  doctor_id: z.number().int().positive(),
  appointment_id: z.number().int().positive().optional().nullable(),
  queue_id: z.number().int().positive().optional().nullable(),
  chief_complaint: z.string().min(2, 'Chief complaint is required'),
  clinical_notes: z.string().optional().nullable(),
  diagnosis: z.string().optional().nullable(),
  bp: z.string().max(20).optional().nullable(),
  pulse: z.string().max(20).optional().nullable(),
  temperature: z.string().max(20).optional().nullable(),
  weight: z.string().max(20).optional().nullable(),
  height: z.string().max(20).optional().nullable(),
  spo2: z.string().max(20).optional().nullable(),
  follow_up_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  follow_up_instructions: z.string().optional().nullable(),
  prescriptions: z.array(z.object({
    medicine_id: z.number().int().positive().optional().nullable(),
    medicine_name: z.string().min(1),
    dosage: z.string().min(1),
    frequency: z.string().min(1),
    duration_days: z.number().int().positive(),
    quantity: z.number().int().positive(),
    instructions: z.string().optional().nullable(),
  })).optional(),
  lab_test_ids: z.array(z.number().int().positive()).optional(),
});

export const MedicineSchema = z.object({
  generic_name: z.string().min(2).max(150),
  brand_name: z.string().min(2).max(150),
  category: z.string().min(2).max(80),
  strength: z.string().max(50).optional().nullable(),
  unit: z.string().max(30).default('Pcs'),
  manufacturer: z.string().max(120).optional().nullable(),
  min_reorder_level: z.number().int().min(0).default(10),
});

export const BatchReceiptSchema = z.object({
  medicine_id: z.number().int().positive(),
  batch_number: z.string().min(1).max(50),
  expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  purchase_rate: z.number().min(0),
  selling_price: z.number().min(0),
  quantity: z.number().int().positive(),
});

export const DispenseSchema = z.object({
  prescription_id: z.number().int().positive().optional().nullable(),
  patient_id: z.number().int().positive(),
  items: z.array(z.object({
    medicine_id: z.number().int().positive(),
    batch_id: z.number().int().positive(),
    quantity: z.number().int().positive(),
    unit_price: z.number().min(0),
  })).min(1, 'At least one medicine item is required'),
});

export const InvoicePaymentSchema = z.object({
  invoice_id: z.number().int().positive(),
  amount: z.number().positive('Payment amount must be greater than zero'),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'online']).default('cash'),
  reference_number: z.string().max(80).optional().nullable(),
  notes: z.string().max(255).optional().nullable(),
});

export const ExpenseSchema = z.object({
  expense_category: z.string().min(2).max(80),
  payee: z.string().min(2).max(120),
  amount: z.number().positive(),
  payment_method: z.enum(['cash', 'bank_transfer', 'cheque']).default('cash'),
  account_id: z.number().int().positive(),
  description: z.string().optional().nullable(),
});

export const SupplierSchema = z.object({
  supplier_name: z.string().min(2).max(150),
  contact_person: z.string().max(120).optional().nullable(),
  phone: z.string().min(7).max(30),
  email: z.string().email().optional().nullable().or(z.literal('')),
  address: z.string().max(255).optional().nullable(),
  tax_number: z.string().max(50).optional().nullable(),
});

export const EmployeeSchema = z.object({
  first_name: z.string().min(2).max(60),
  last_name: z.string().min(2).max(60),
  designation: z.string().min(2).max(80),
  department: z.string().min(2).max(80),
  hire_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  basic_salary: z.number().min(0),
  phone: z.string().min(7).max(30),
  email: z.string().email().optional().nullable().or(z.literal('')),
  cnic: z.string().max(30).optional().nullable(),
});

export const AssetSchema = z.object({
  asset_name: z.string().min(2).max(150),
  category: z.enum(['medical_equipment', 'IT', 'furniture', 'building', 'vehicle']),
  location: z.string().min(2).max(100),
  custodian: z.string().max(120).optional().nullable(),
  serial_number: z.string().max(100).optional().nullable(),
  purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  purchase_cost: z.number().positive(),
  useful_life_years: z.number().int().positive().default(5),
  salvage_value: z.number().min(0).default(0),
});

// Centralized user-friendly field labels and selection prompts
const SELECTION_FIELD_MESSAGES = {
  patient_id: 'Please select a patient.',
  doctor_id: 'Please select a doctor.',
  medicine_id: 'Please select a medicine.',
  batch_id: 'Please select a medicine batch.',
  supplier_id: 'Please select a supplier.',
  employee_id: 'Please select an employee.',
  account_id: 'Please select a ledger account.',
  room_id: 'Please select a room.',
  bed_id: 'Please select a bed.',
  theater_id: 'Please select an operation theater.',
  service_id: 'Please select a clinical service.',
  invoice_id: 'Please select an invoice.',
  leave_id: 'Please select a leave request.',
  department_id: 'Please select a department.',
  designation_id: 'Please select a designation.',
  branch_id: 'Please select a branch.',
  purchase_order_id: 'Please select a purchase order.',
};

const FIELD_LABELS = {
  patient_id: 'Patient',
  doctor_id: 'Doctor',
  medicine_id: 'Medicine',
  batch_id: 'Stock Batch',
  supplier_id: 'Supplier',
  employee_id: 'Employee',
  account_id: 'Ledger Account',
  first_name: 'First Name',
  last_name: 'Last Name',
  full_name: 'Full Name',
  gender: 'Gender',
  dob: 'Date of Birth',
  phone: 'Phone Number',
  email: 'Email Address',
  appointment_date: 'Appointment Date',
  slot_time: 'Appointment Time Slot',
  chief_complaint: 'Chief Complaint',
  generic_name: 'Generic Name',
  brand_name: 'Brand Name',
  category: 'Category',
  batch_number: 'Batch Number',
  expiry_date: 'Expiry Date',
  purchase_rate: 'Purchase Rate',
  selling_price: 'Selling Price',
  quantity: 'Quantity',
  unit_price: 'Unit Price',
  amount: 'Amount',
  payment_method: 'Payment Method',
  expense_category: 'Expense Category',
  payee: 'Payee',
  supplier_name: 'Supplier Name',
  designation: 'Designation',
  department: 'Department',
  hire_date: 'Hire Date',
  basic_salary: 'Basic Salary',
  asset_name: 'Asset Name',
  location: 'Location',
  purchase_date: 'Purchase Date',
  purchase_cost: 'Purchase Cost',
  items: 'Line Items',
  start_date: 'Start Date',
  end_date: 'End Date',
  reason: 'Reason',
};

function toReadableFieldName(field) {
  if (!field) return 'Field';
  if (FIELD_LABELS[field]) return FIELD_LABELS[field];
  return String(field)
    .replace(/_id$/i, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function isTechnicalZodMessage(msg) {
  if (!msg || typeof msg !== 'string') return true;
  return /invalid input:|expected\s+(number|string|boolean|array|object)|received\s+(null|undefined|nan|string|number|object)|invalid_type|too_small|too_big/i.test(msg);
}

export function formatSingleZodIssue(issue) {
  const pathArr = Array.isArray(issue?.path) ? issue.path : [];
  const leaf = [...pathArr].reverse().find((p) => typeof p === 'string') || pathArr[0] || '';
  const fieldKey = String(leaf || 'form');
  const label = toReadableFieldName(fieldKey);

  if (fieldKey === 'items' && (!issue?.message || isTechnicalZodMessage(issue.message))) {
    return { field: 'items', message: 'Please add at least one item before submitting.' };
  }

  if (SELECTION_FIELD_MESSAGES[fieldKey] && (issue?.code === 'invalid_type' || issue?.code === 'too_small' || isTechnicalZodMessage(issue?.message))) {
    return { field: fieldKey, message: SELECTION_FIELD_MESSAGES[fieldKey] };
  }

  if (/^(quantity|quantity_received|duration_days)$/i.test(fieldKey) && (issue?.code === 'too_small' || issue?.code === 'invalid_type' || isTechnicalZodMessage(issue?.message))) {
    return { field: fieldKey, message: 'Please enter a valid quantity greater than zero.' };
  }

  if (/^(amount|purchase_cost|unit_price|price|charge|consultation_fee|selling_price|purchase_rate|basic_salary)$/i.test(fieldKey) && isTechnicalZodMessage(issue?.message)) {
    return { field: fieldKey, message: `Please enter a valid ${label.toLowerCase()}.` };
  }

  if (fieldKey === 'email') {
    return { field: fieldKey, message: 'Please enter a valid email address.' };
  }

  if (fieldKey === 'appointment_date') {
    return { field: fieldKey, message: 'Please select a valid appointment date.' };
  }

  if (issue?.message && !isTechnicalZodMessage(issue.message)) {
    const cleanMsg = issue.message.trim();
    return { field: fieldKey, message: cleanMsg.endsWith('.') ? cleanMsg : `${cleanMsg}.` };
  }

  if (issue?.code === 'invalid_type') {
    if (String(issue?.message || '').includes('received null') || String(issue?.message || '').includes('received undefined')) {
      return { field: fieldKey, message: `${label} is required.` };
    }
    return { field: fieldKey, message: `Please enter a valid ${label.toLowerCase()}.` };
  }

  return { field: fieldKey, message: `${label} is invalid or missing.` };
}

export function formatZodIssues(issues) {
  const fieldErrors = {};
  const messages = [];
  for (const issue of issues || []) {
    const { field, message } = formatSingleZodIssue(issue);
    if (!fieldErrors[field]) fieldErrors[field] = message;
    if (!messages.includes(message)) messages.push(message);
  }
  return {
    message: messages.length > 0 ? messages.slice(0, 3).join(' ') : 'Please check the highlighted fields and try again.',
    fieldErrors,
  };
}

function tryExtractZodArray(raw) {
  if (!raw) return null;
  if (Array.isArray(raw?.issues)) return raw.issues;
  if (Array.isArray(raw)) {
    const looksLikeIssues = raw.some((x) => x && typeof x === 'object' && ('path' in x || 'code' in x));
    return looksLikeIssues ? raw : null;
  }
  if (typeof raw === 'string') {
    const startIdx = raw.indexOf('[');
    const endIdx = raw.lastIndexOf(']');
    if (startIdx >= 0 && endIdx > startIdx && raw.includes('"path"') && raw.includes('"message"')) {
      try {
        const parsed = JSON.parse(raw.slice(startIdx, endIdx + 1));
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
  }
  return null;
}

export function normalizeErrorDetails(input, status = 400, explicitErrors = null) {
  const zodIssues = tryExtractZodArray(explicitErrors) || tryExtractZodArray(input);
  if (zodIssues) {
    const formatted = formatZodIssues(zodIssues);
    return {
      message: formatted.message,
      status: status >= 400 && status < 500 ? status : 400,
      code: 'VALIDATION_ERROR',
      fieldErrors: formatted.fieldErrors,
      errors: formatted.fieldErrors,
      isInternal: false,
    };
  }

  const rawText =
    typeof input === 'string'
      ? input.trim()
      : input && typeof input.message === 'string'
      ? input.message.trim()
      : 'An unexpected error occurred.';
  const errCode = typeof input === 'object' && input ? input.code : '';

  if (
    errCode === 'ECONNREFUSED' ||
    errCode === 'ETIMEDOUT' ||
    errCode === 'PROTOCOL_CONNECTION_LOST' ||
    errCode === 'ENOTFOUND' ||
    /ECONNREFUSED|ETIMEDOUT|PROTOCOL_CONNECTION_LOST|ENOTFOUND|getaddrinfo|Too many connections/i.test(rawText)
  ) {
    return {
      message: 'Database service is temporarily unavailable. Please try again in a moment.',
      status: 503,
      code: 'DATABASE_UNAVAILABLE',
      fieldErrors: null,
      errors: explicitErrors,
      isInternal: true,
    };
  }

  if (errCode === 'ER_DUP_ENTRY' || /Duplicate entry\s+'[^']+'\s+for key/i.test(rawText)) {
    return {
      message: 'A record with these details already exists.',
      status: 409,
      code: 'DUPLICATE_RECORD',
      fieldErrors: null,
      errors: explicitErrors,
      isInternal: false,
    };
  }

  if (errCode === 'ER_NO_REFERENCED_ROW_2' || errCode === 'ER_NO_REFERENCED_ROW' || /Cannot add or update a child row: a foreign key constraint fails/i.test(rawText)) {
    return {
      message: 'The selected record is no longer available. Please refresh and try again.',
      status: 400,
      code: 'INVALID_REFERENCE',
      fieldErrors: null,
      errors: explicitErrors,
      isInternal: false,
    };
  }

  if (errCode === 'ER_ROW_IS_REFERENCED_2' || errCode === 'ER_ROW_IS_REFERENCED' || /Cannot delete or update a parent row: a foreign key constraint fails/i.test(rawText)) {
    return {
      message: 'This record cannot be deleted because it is linked to existing records.',
      status: 409,
      code: 'DEPENDENCY_CONFLICT',
      fieldErrors: null,
      errors: explicitErrors,
      isInternal: false,
    };
  }

  const leaksSqlOrTechnical =
    /SQL syntax|Unknown column|doesn't exist|ER_[A-Z0-9_]+|Cannot read properties of|Cannot access '[^']+' before initialization|TypeError:|ReferenceError:|Data truncated for column/i.test(
      rawText
    );

  if (leaksSqlOrTechnical) {
    return {
      message: status >= 500
        ? 'An unexpected system error occurred. Please try again or contact support.'
        : 'Invalid request data. Please check your entries and try again.',
      status,
      code: status >= 500 ? 'INTERNAL_ERROR' : 'VALIDATION_ERROR',
      fieldErrors: null,
      errors: null,
      isInternal: true,
    };
  }

  const defaultCode =
    status === 401
      ? 'UNAUTHORIZED'
      : status === 403
      ? 'FORBIDDEN'
      : status === 404
      ? 'NOT_FOUND'
      : status === 409
      ? 'CONFLICT'
      : status === 429
      ? 'RATE_LIMITED'
      : status === 503
      ? 'DATABASE_UNAVAILABLE'
      : status >= 500
      ? 'INTERNAL_ERROR'
      : 'VALIDATION_ERROR';

  return {
    message: rawText || 'An error occurred. Please try again.',
    status,
    code: defaultCode,
    fieldErrors: explicitErrors && typeof explicitErrors === 'object' && !Array.isArray(explicitErrors) ? explicitErrors : null,
    errors: explicitErrors,
    isInternal: status >= 500,
  };
}

export function extractFriendlyError(payload, fallback = 'Request could not be completed. Please try again.') {
  if (!payload) return fallback;
  const raw = typeof payload === 'string' ? payload : payload.message || payload.error || '';
  return normalizeErrorDetails(raw || fallback, 400, payload?.errors).message;
}
