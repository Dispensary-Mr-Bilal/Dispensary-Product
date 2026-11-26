const fs = require('fs');
if (fs.existsSync('.env.local')) {
  const lines = fs.readFileSync('.env.local', 'utf8').split('\n');
  for (const l of lines) {
    const parts = l.split('=');
    if (parts.length >= 2) process.env[parts[0].trim()] = parts.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
  }
}
const { query } = require('../src/lib/db');

const SYSTEM_MODULES = [
  'administration', 'appointments', 'assets', 'billing',
  'consultations', 'crm', 'doctors', 'finance',
  'hr', 'laboratory', 'operations', 'patients',
  'pharmacy', 'procurement', 'reception', 'reports'
];

// Definition of permissions for all 15 roles:
// Matrix: { [role]: { [module]: { v, c, e, d, a } } }
const ROLE_MATRIX = {
  SuperAdmin: {
    administration: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    appointments: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    assets: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    billing: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    consultations: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    crm: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    doctors: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    finance: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    hr: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    laboratory: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    operations: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    patients: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    pharmacy: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    procurement: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    reception: { v: 1, c: 1, e: 1, d: 1, a: 1 },
    reports: { v: 1, c: 1, e: 1, d: 1, a: 1 }
  },

  Admin: {
    administration: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    appointments: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    assets: { v: 1, c: 1, e: 1, d: 0, a: 0 },
    billing: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    consultations: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    doctors: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    finance: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    laboratory: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    patients: { v: 1, c: 1, e: 1, d: 0, a: 0 },
    pharmacy: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    reception: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    reports: { v: 1, c: 1, e: 0, d: 0, a: 1 }
  },

  Accountant: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    consultations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 1, c: 0, e: 0, d: 0, a: 0 }, // billing identity only
    pharmacy: { v: 1, c: 0, e: 0, d: 0, a: 0 }, // stock valuation only
    procurement: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 1, e: 0, d: 0, a: 1 }
  },

  Pharmacist: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 1, c: 1, e: 0, d: 0, a: 0 },
    consultations: { v: 1, c: 0, e: 0, d: 0, a: 0 }, // signed prescriptions only
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    pharmacy: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    procurement: { v: 1, c: 1, e: 1, d: 0, a: 0 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 0, e: 0, d: 0, a: 0 }
  },

  LabTechnician: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    consultations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 1, c: 1, e: 1, d: 0, a: 0 }, // No verification/approval
    operations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    pharmacy: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 0, e: 0, d: 0, a: 0 }
  },

  LabAdmin: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 1, c: 1, e: 1, d: 0, a: 0 },
    billing: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    consultations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 1, c: 1, e: 1, d: 0, a: 0 }, // Operational management without clinical verification
    operations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    pharmacy: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 1, c: 1, e: 1, d: 0, a: 0 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 0, e: 0, d: 0, a: 0 }
  },

  Doctor: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    assets: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    consultations: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 1, c: 1, e: 0, d: 0, a: 0 },
    operations: { v: 1, c: 1, e: 1, d: 0, a: 0 },
    patients: { v: 1, c: 1, e: 1, d: 0, a: 0 },
    pharmacy: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reception: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 0, e: 0, d: 0, a: 0 }
  },

  Receptionist: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    assets: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 1, c: 1, e: 0, d: 0, a: 0 }, // Consultation draft slips
    consultations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 1, c: 1, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 1, c: 1, e: 1, d: 0, a: 0 },
    pharmacy: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reception: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    reports: { v: 0, c: 0, e: 0, d: 0, a: 0 }
  },

  Nurse: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    consultations: { v: 1, c: 1, e: 1, d: 0, a: 0 }, // vitals, nursing notes, MAR
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 1, c: 1, e: 1, d: 0, a: 0 }, // ward/bed monitoring
    patients: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    pharmacy: { v: 1, c: 0, e: 0, d: 0, a: 0 }, // signed prescriptions
    procurement: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 0, c: 0, e: 0, d: 0, a: 0 }
  },

  InventoryManager: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 1, c: 1, e: 1, d: 0, a: 0 },
    billing: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    consultations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    pharmacy: { v: 1, c: 1, e: 0, d: 0, a: 0 }, // stock receipts, warehouse stock
    procurement: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 0, e: 0, d: 0, a: 0 }
  },

  HRManager: {
    administration: { v: 1, c: 1, e: 1, d: 0, a: 0 }, // staff departments/designations
    appointments: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    consultations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 1, c: 1, e: 1, d: 0, a: 1 },
    laboratory: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    pharmacy: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 0, e: 0, d: 0, a: 0 }
  },

  Cashier: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 1, c: 1, e: 1, d: 0, a: 0 }, // payments, receipts, shifts
    consultations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 1, c: 0, e: 0, d: 0, a: 0 }, // patient billing identity only
    pharmacy: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reception: { v: 1, c: 0, e: 0, d: 0, a: 0 }, // patient billing queue
    reports: { v: 0, c: 0, e: 0, d: 0, a: 0 }
  },

  MedicalDirector: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    consultations: { v: 1, c: 1, e: 1, d: 0, a: 1 }, // clinical governance review
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 1, e: 1, d: 0, a: 1 }, // doctor supervision, privileges
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 1, c: 1, e: 1, d: 0, a: 1 }, // clinical governance
    patients: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    pharmacy: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 0, e: 0, d: 0, a: 0 }
  },

  Auditor: {
    administration: { v: 1, c: 0, e: 0, d: 0, a: 0 }, // STRICTLY READ-ONLY
    appointments: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    consultations: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    operations: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    pharmacy: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 0, e: 0, d: 0, a: 0 }
  },

  LabVerifier: {
    administration: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    appointments: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    assets: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    billing: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    consultations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    crm: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    doctors: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    finance: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    hr: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    laboratory: { v: 1, c: 1, e: 1, d: 0, a: 1 }, // Review, verify, release reports
    operations: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    patients: { v: 1, c: 0, e: 0, d: 0, a: 0 },
    pharmacy: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    procurement: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reception: { v: 0, c: 0, e: 0, d: 0, a: 0 },
    reports: { v: 1, c: 0, e: 0, d: 0, a: 0 }
  }
};

// Aliases for equivalent roles:
ROLE_MATRIX.Laboratory = ROLE_MATRIX.LabAdmin;
ROLE_MATRIX.StoreOfficer = ROLE_MATRIX.InventoryManager;
ROLE_MATRIX.Pathologist = ROLE_MATRIX.LabVerifier;

// Also add uppercase aliases:
ROLE_MATRIX.SUPER_ADMIN = ROLE_MATRIX.SuperAdmin;
ROLE_MATRIX.ADMIN = ROLE_MATRIX.Admin;
ROLE_MATRIX.ACCOUNTANT = ROLE_MATRIX.Accountant;
ROLE_MATRIX.PHARMACIST = ROLE_MATRIX.Pharmacist;
ROLE_MATRIX.LAB_TECHNICIAN = ROLE_MATRIX.LabTechnician;
ROLE_MATRIX.LAB_ADMIN = ROLE_MATRIX.LabAdmin;
ROLE_MATRIX.DOCTOR = ROLE_MATRIX.Doctor;
ROLE_MATRIX.RECEPTIONIST = ROLE_MATRIX.Receptionist;
ROLE_MATRIX.NURSE = ROLE_MATRIX.Nurse;
ROLE_MATRIX.INVENTORY_MANAGER = ROLE_MATRIX.InventoryManager;
ROLE_MATRIX.HR_MANAGER = ROLE_MATRIX.HRManager;
ROLE_MATRIX.CASHIER = ROLE_MATRIX.Cashier;
ROLE_MATRIX.MEDICAL_DIRECTOR = ROLE_MATRIX.MedicalDirector;
ROLE_MATRIX.AUDITOR = ROLE_MATRIX.Auditor;
ROLE_MATRIX.LAB_VERIFIER = ROLE_MATRIX.LabVerifier;

async function sync() {
  console.log('=== SYNCHRONIZING ROLES TABLE ===');

  const newRoles = [
    { name: 'Nurse', code: 'nurse', description: 'Clinical nursing care, patient vitals, nursing notes and medication administration' },
    { name: 'HRManager', code: 'hr_manager', description: 'Human resources, staff recruitment, attendance, shifts and payroll preparation' },
    { name: 'MedicalDirector', code: 'medical_director', description: 'Clinical governance, doctor supervision, incident review and clinical oversight' },
    { name: 'Auditor', code: 'auditor', description: 'Internal and external compliance auditor with strict read-only operational oversight' }
  ];

  for (const nr of newRoles) {
    const existing = await query('SELECT id FROM roles WHERE code = ? OR name = ?', [nr.code, nr.name]);
    if (existing.length === 0) {
      await query(
        `INSERT INTO roles (name, code, description, is_system, created_at, updated_at) VALUES (?, ?, ?, 1, NOW(), NOW())`,
        [nr.name, nr.code, nr.description]
      );
      console.log(`Inserted role: ${nr.name} (${nr.code})`);
    } else {
      console.log(`Role already exists: ${nr.name}`);
    }
  }

  console.log('\n=== SYNCHRONIZING ROLE_PERMISSIONS TABLE ===');
  for (const [roleName, modules] of Object.entries(ROLE_MATRIX)) {
    for (const [moduleName, perms] of Object.entries(modules)) {
      const existing = await query(
        'SELECT id FROM role_permissions WHERE role = ? AND module = ?',
        [roleName, moduleName]
      );

      if (existing.length === 0) {
        await query(
          `INSERT INTO role_permissions (role, module, can_view, can_create, can_edit, can_delete, can_approve)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [roleName, moduleName, perms.v, perms.c, perms.e, perms.d, perms.a]
        );
      } else {
        await query(
          `UPDATE role_permissions
           SET can_view = ?, can_create = ?, can_edit = ?, can_delete = ?, can_approve = ?
           WHERE role = ? AND module = ?`,
          [perms.v, perms.c, perms.e, perms.d, perms.a, roleName, moduleName]
        );
      }
    }
    console.log(`Synchronized permissions for: ${roleName}`);
  }

  const total = await query('SELECT COUNT(*) as c FROM role_permissions');
  console.log(`\nTotal role_permissions rows: ${total[0].c}`);
  process.exit(0);
}

sync().catch(console.error);
