// Module 01: Patients API Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole } from '@/lib/permissions-config';
import { apiSuccess, apiError } from '@/lib/security';
import { PatientSchema } from '@/lib/validation';
import { generateMRN } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('patients', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = searchParams.get('search') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = (page - 1) * limit;

  try {
    let whereClause = 'WHERE is_active = 1';
    const params = [];

    if (search) {
      whereClause += ` AND (mrn LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR phone LIKE ? OR cnic LIKE ?)`;
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern, searchPattern);
    }

    const [countRows] = await query(
      `SELECT COUNT(*) as total FROM patients ${whereClause}`,
      params
    );
    const total = countRows?.total || 0;

    const patients = await query(
      `SELECT id, mrn, first_name, last_name, gender, dob, phone, cnic, email, blood_group, city, allergies, created_at
       FROM patients ${whereClause}
       ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    // Section 22: Field-level masking in list and search responses
    const normRole = normalizeRole(user.role);
    const nonClinicalRoles = ['Admin', 'Receptionist', 'Cashier', 'Accountant', 'Auditor'];
    const sanitizedPatients = patients.map(p => {
      if (nonClinicalRoles.includes(normRole)) {
        return { ...p, allergies: null };
      }
      return p;
    });

    return apiSuccess({
      patients: sanitizedPatients,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error('Fetch patients error:', err);
    return apiError('Failed to fetch patients: ' + err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('patients', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const validated = PatientSchema.parse(body);

    // Duplicate detection by phone or CNIC
    const duplicateCheck = await query(
      `SELECT id, mrn, first_name, last_name FROM patients WHERE phone = ? ${validated.cnic ? 'OR (cnic = ? AND cnic IS NOT NULL AND cnic != "")' : ''} LIMIT 1`,
      validated.cnic ? [validated.phone, validated.cnic] : [validated.phone]
    );

    if (duplicateCheck.length > 0 && !body.allow_duplicate) {
      return apiError(
        `A patient with this phone or CNIC already exists: ${duplicateCheck[0].first_name} ${duplicateCheck[0].last_name} (${duplicateCheck[0].mrn})`,
        409,
        { existingPatient: duplicateCheck[0] }
      );
    }

    const mrn = await generateMRN();

    const result = await query(
      `INSERT INTO patients (
        mrn, first_name, last_name, gender, dob, cnic, phone, email,
        address, city, blood_group, marital_status, guardian_name, guardian_phone,
        emergency_contact_name, emergency_contact_phone, referral_source,
        allergies, chronic_conditions, notes, consent_agreed, is_active, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        mrn,
        validated.first_name,
        validated.last_name,
        validated.gender,
        validated.dob,
        validated.cnic || null,
        validated.phone,
        validated.email || null,
        validated.address || null,
        validated.city || 'Local',
        validated.blood_group || null,
        validated.marital_status || null,
        validated.guardian_name || null,
        validated.guardian_phone || null,
        validated.emergency_contact_name || null,
        validated.emergency_contact_phone || null,
        validated.referral_source || 'Walk-in',
        validated.allergies || null,
        validated.chronic_conditions || null,
        validated.notes || null,
        validated.consent_agreed ? 1 : 0,
        user.id,
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PATIENT_CREATE',
      module: 'patients',
      recordId: result.insertId,
      details: { mrn, name: `${validated.first_name} ${validated.last_name}`, phone: validated.phone },
    });

    return apiSuccess({ id: result.insertId, mrn }, 'Patient registered successfully', 201);
  } catch (err) {
    console.error('Create patient error:', err);
    return apiError(err.message, 400, err.errors || null);
  }
}
