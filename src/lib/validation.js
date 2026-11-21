// Dispensary ERP Input Validation using Zod
import { z } from 'zod';

export const PatientSchema = z.object({
  first_name: z.string().min(2, 'First name must be at least 2 characters').max(60),
  last_name: z.string().min(1, 'Last name is required').max(60),
  gender: z.enum(['Male', 'Female', 'Other']),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD'),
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
  referral_source: z.string().max(100).default('Walk-in'),
  allergies: z.string().optional().nullable(),
  chronic_conditions: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  consent_agreed: z.boolean().default(true),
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
