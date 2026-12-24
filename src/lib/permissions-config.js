// DMS Enterprise RBAC Configuration: Roles, Aliases, Route Mappings & Permission Matrix

export const PRIMARY_ROLES = [
  'SuperAdmin',
  'Admin',
  'Accountant',
  'Pharmacist',
  'LabTechnician',
  'LabAdmin',
  'Doctor',
  'Receptionist',
  'Nurse',
  'InventoryManager',
  'HRManager',
  'Cashier',
  'MedicalDirector',
  'Auditor',
  'LabVerifier',
];

export const ROLE_ALIASES = {
  // 1. Super Admin
  SUPER_ADMIN: 'SuperAdmin',
  SUPERADMIN: 'SuperAdmin',
  'SUPER ADMIN': 'SuperAdmin',
  SuperAdmin: 'SuperAdmin',

  // 2. Admin
  ADMIN: 'Admin',
  Admin: 'Admin',

  // 3. Accountant
  ACCOUNTANT: 'Accountant',
  Accountant: 'Accountant',

  // 4. Pharmacist
  PHARMACIST: 'Pharmacist',
  Pharmacist: 'Pharmacist',

  // 5. Laboratory Technician
  LAB_TECHNICIAN: 'LabTechnician',
  LABTECHNICIAN: 'LabTechnician',
  'LABORATORY TECHNICIAN': 'LabTechnician',
  LabTechnician: 'LabTechnician',

  // 6. Lab Admin
  LAB_ADMIN: 'LabAdmin',
  LABADMIN: 'LabAdmin',
  'LAB ADMIN': 'LabAdmin',
  LabAdmin: 'LabAdmin',
  Laboratory: 'LabAdmin',
  LABORATORY: 'LabAdmin',

  // 7. Doctor
  DOCTOR: 'Doctor',
  Doctor: 'Doctor',

  // 8. Receptionist
  RECEPTIONIST: 'Receptionist',
  Receptionist: 'Receptionist',

  // 9. Nurse
  NURSE: 'Nurse',
  Nurse: 'Nurse',

  // 10. Inventory Manager
  INVENTORY_MANAGER: 'InventoryManager',
  INVENTORYMANAGER: 'InventoryManager',
  'INVENTORY MANAGER': 'InventoryManager',
  InventoryManager: 'InventoryManager',
  StoreOfficer: 'InventoryManager',
  STORE_OFFICER: 'InventoryManager',

  // 11. HR Manager
  HR_MANAGER: 'HRManager',
  HRMANAGER: 'HRManager',
  'HR MANAGER': 'HRManager',
  HRManager: 'HRManager',

  // 12. Cashier
  CASHIER: 'Cashier',
  Cashier: 'Cashier',

  // 13. Medical Director
  MEDICAL_DIRECTOR: 'MedicalDirector',
  MEDICALDIRECTOR: 'MedicalDirector',
  'MEDICAL DIRECTOR': 'MedicalDirector',
  MedicalDirector: 'MedicalDirector',

  // 14. Auditor
  AUDITOR: 'Auditor',
  Auditor: 'Auditor',

  // 15. Laboratory Result Verifier / Pathologist
  LAB_VERIFIER: 'LabVerifier',
  LABVERIFIER: 'LabVerifier',
  'LAB VERIFIER': 'LabVerifier',
  LabVerifier: 'LabVerifier',
  Pathologist: 'LabVerifier',
  PATHOLOGIST: 'LabVerifier',
};

export const SYSTEM_MODULES = [
  'administration', 'appointments', 'assets', 'billing',
  'consultations', 'crm', 'doctors', 'finance',
  'hr', 'laboratory', 'operations', 'patients',
  'pharmacy', 'procurement', 'reception', 'reports'
];

/**
 * Route-to-Roles authorization matrix for Middleware and Navigation
 */
export const ROUTE_PERMISSIONS = {
  administration: ['SuperAdmin', 'Admin', 'HRManager', 'Auditor'],
  clinics: ['SuperAdmin', 'Admin', 'HRManager', 'Auditor'],
  appointments: ['SuperAdmin', 'Admin', 'Doctor', 'Receptionist', 'Nurse', 'MedicalDirector', 'Auditor'],
  assets: ['SuperAdmin', 'Admin', 'InventoryManager', 'Accountant', 'LabAdmin', 'Auditor'],
  billing: ['SuperAdmin', 'Admin', 'Accountant', 'Cashier', 'Pharmacist', 'Receptionist', 'Auditor'],
  consultations: ['SuperAdmin', 'Admin', 'Doctor', 'Nurse', 'MedicalDirector', 'Pharmacist', 'Auditor'],
  crm: ['SuperAdmin', 'Admin', 'Receptionist', 'Auditor'],
  doctors: ['SuperAdmin', 'Admin', 'Doctor', 'Receptionist', 'HRManager', 'MedicalDirector', 'Nurse', 'Auditor'],
  finance: ['SuperAdmin', 'Admin', 'Accountant', 'Auditor'],
  hr: ['SuperAdmin', 'Admin', 'HRManager', 'Auditor'],
  laboratory: ['SuperAdmin', 'Admin', 'LabAdmin', 'LabTechnician', 'LabVerifier', 'Doctor', 'Nurse', 'MedicalDirector', 'Auditor'],
  operations: ['SuperAdmin', 'Admin', 'Doctor', 'Nurse', 'MedicalDirector', 'Receptionist', 'Auditor'],
  patients: ['SuperAdmin', 'Admin', 'Doctor', 'Receptionist', 'Nurse', 'Cashier', 'Pharmacist', 'LabTechnician', 'LabAdmin', 'LabVerifier', 'Accountant', 'MedicalDirector', 'Auditor'],
  pharmacy: ['SuperAdmin', 'Admin', 'Pharmacist', 'InventoryManager', 'Doctor', 'Nurse', 'Accountant', 'Auditor'],
  procurement: ['SuperAdmin', 'Admin', 'InventoryManager', 'Pharmacist', 'LabAdmin', 'Accountant', 'Auditor'],
  reception: ['SuperAdmin', 'Admin', 'Receptionist', 'Cashier', 'Doctor', 'Auditor'],
  reports: ['SuperAdmin', 'Admin', 'Accountant', 'Doctor', 'Pharmacist', 'LabAdmin', 'HRManager', 'InventoryManager', 'MedicalDirector', 'Auditor', 'LabTechnician', 'LabVerifier'],
};

export const CLINICAL_ROLES = ['Doctor', 'MedicalDirector'];
export const LAB_VERIFIER_ROLES = ['LabVerifier'];

/**
 * Explicit Operation-Level Export Authorization Matrix (Decoupled from can_view)
 * Restricts bulk download and data exfiltration to authorized roles only.
 */
export const EXPORT_PERMITTED_ROLES = {
  administration: ['SuperAdmin', 'Admin'],
  finance: ['SuperAdmin', 'Admin', 'Accountant'],
  billing: ['SuperAdmin', 'Admin', 'Accountant'],
  hr: ['SuperAdmin', 'HRManager'],
  reports: ['SuperAdmin', 'Admin', 'Accountant', 'MedicalDirector'],
  pharmacy: ['SuperAdmin', 'Admin', 'Pharmacist', 'InventoryManager'],
  procurement: ['SuperAdmin', 'Admin', 'InventoryManager'],
  assets: ['SuperAdmin', 'Admin', 'InventoryManager', 'Accountant'],
  laboratory: ['SuperAdmin', 'Admin', 'LabAdmin', 'LabVerifier'],
  patients: ['SuperAdmin', 'Admin', 'MedicalDirector'], // Auditor, Receptionist, Cashier, Accountant CANNOT export patients
  consultations: ['SuperAdmin', 'MedicalDirector', 'Doctor'],
  appointments: ['SuperAdmin', 'Admin', 'MedicalDirector'],
  doctors: ['SuperAdmin', 'Admin', 'HRManager'],
  operations: ['SuperAdmin', 'Admin', 'MedicalDirector'],
  crm: ['SuperAdmin', 'Admin'],
  reception: ['SuperAdmin', 'Admin'],
};

/**
 * Explicit Operation-Level Print Authorization Matrix (Decoupled from can_view)
 * Restricts printing of sensitive documents to authorized clinical / financial staff.
 */
export const PRINT_PERMITTED_ROLES = {
  billing: ['SuperAdmin', 'Admin', 'Accountant', 'Cashier'], // Invoices, Receipts
  laboratory: ['SuperAdmin', 'Admin', 'LabVerifier', 'LabTechnician', 'LabAdmin', 'Doctor'], // Lab Reports (Receptionist, Auditor, Accountant cannot print)
  consultations: ['SuperAdmin', 'Admin', 'Doctor', 'Nurse', 'Pharmacist'], // Prescriptions
  patients: ['SuperAdmin', 'Admin', 'Doctor', 'Nurse', 'Receptionist', 'MedicalDirector'], // Patient ID / Summary
  pharmacy: ['SuperAdmin', 'Admin', 'Pharmacist'], // Dispense slips
  finance: ['SuperAdmin', 'Admin', 'Accountant'], // Ledgers / Vouchers
  reports: ['SuperAdmin', 'Admin', 'Accountant', 'Doctor', 'MedicalDirector', 'Pharmacist'],
  administration: ['SuperAdmin', 'Admin'],
  appointments: ['SuperAdmin', 'Admin', 'Receptionist', 'Doctor'],
  reception: ['SuperAdmin', 'Admin', 'Receptionist'],
  hr: ['SuperAdmin', 'Admin', 'HRManager'],
  procurement: ['SuperAdmin', 'Admin', 'InventoryManager', 'Accountant'],
  assets: ['SuperAdmin', 'Admin', 'InventoryManager', 'Accountant'],
  operations: ['SuperAdmin', 'Admin', 'Doctor', 'Nurse'],
  crm: ['SuperAdmin', 'Admin'],
};

/**
 * Normalize any role string or uppercase identifier to canonical system role name
 */
export function normalizeRole(role) {
  if (!role) return null;
  const trimmed = String(role).trim();
  const upper = trimmed.toUpperCase();
  return ROLE_ALIASES[trimmed] || ROLE_ALIASES[upper] || trimmed;
}

/**
 * Check if a normalized role has permission to access a route/module
 */
export function isRoleAuthorizedForRoute(role, moduleName) {
  if (!role) return false;
  const norm = normalizeRole(role);
  if (norm === 'SuperAdmin') return true;
  if (moduleName === 'dashboard' || moduleName === 'settings') return true;
  const allowed = ROUTE_PERMISSIONS[moduleName];
  return Boolean(allowed && allowed.includes(norm));
}
