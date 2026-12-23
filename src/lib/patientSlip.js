// Shared Server-Side Clinical Patient Slip & Encounter Resolution Helper
// Preserves strict RBAC clinical masking, prevents duplicate tokens/visits, and never fabricates data.
import { normalizeRole } from './permissions-config';
import { getPatientBenefitEligibility } from './benefits';

async function runQuery(connOrQuery, sql, params = []) {
  if (typeof connOrQuery === 'function') {
    return connOrQuery(sql, params);
  }
  if (connOrQuery && typeof connOrQuery.query === 'function') {
    const [rows] = await connOrQuery.query(sql, params);
    return rows;
  }
  throw new Error('Invalid DB executor in patientSlip helper');
}

export function computeAgeDisplay(dob) {
  if (!dob) return '';
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return '';
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) years -= 1;
  if (years > 0) return `${years} Yrs`;
  const months = Math.max(0, (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth()));
  return months > 0 ? `${months} Mos` : '< 1 Mo';
}

function formatDateYMD(val) {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val).slice(0, 10);
}

function formatTimeHM(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return val.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  }
  const str = String(val).trim();
  // Support HH:mm:ss slot_time strings
  const timeMatch = str.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (timeMatch) {
    const d = new Date();
    d.setHours(Number(timeMatch[1]), Number(timeMatch[2]), Number(timeMatch[3] || 0), 0);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  }
  return str;
}

/**
 * Resolve persisted visit/encounter data & clinical observations for a registered patient.
 * Never generates a queue token or invoice.
 */
export async function buildPatientSlipData(
  connOrQuery,
  { patientId, doctorId = null, queueId = null, appointmentId = null, consultationId = null, user, createVisitIfMissing = false }
) {
  const pid = parseInt(patientId, 10);
  if (!pid) throw new Error('Invalid patient ID');

  const patRows = await runQuery(connOrQuery, `SELECT * FROM patients WHERE id = ? AND is_active = 1 LIMIT 1`, [pid]);
  if (!patRows || patRows.length === 0) {
    const err = new Error('Registered active patient not found');
    err.status = 404;
    throw err;
  }
  const patient = patRows[0];
  const today = new Date().toISOString().split('T')[0];

  // 1. Resolve matching visit encounter (consultation -> queue -> appointment)
  let matchedConsultation = null;
  let matchedQueue = null;
  let matchedAppointment = null;

  if (consultationId) {
    const cRows = await runQuery(
      connOrQuery,
      `SELECT c.*, d.full_name AS doctor_name, d.specialty, d.department AS doctor_department, d.room_number
       FROM consultations c
       JOIN doctors d ON c.doctor_id = d.id
       WHERE c.id = ? AND c.patient_id = ? LIMIT 1`,
      [parseInt(consultationId, 10), pid]
    );
    matchedConsultation = cRows[0] || null;
  }

  if (!matchedConsultation) {
    const cRows = await runQuery(
      connOrQuery,
      `SELECT c.*, d.full_name AS doctor_name, d.specialty, d.department AS doctor_department, d.room_number
       FROM consultations c
       JOIN doctors d ON c.doctor_id = d.id
       WHERE c.patient_id = ? AND c.visit_date = ?
       ORDER BY c.id DESC LIMIT 1`,
      [pid, today]
    );
    matchedConsultation = cRows[0] || null;
  }

  const targetQueueId = queueId ? parseInt(queueId, 10) : matchedConsultation?.queue_id || null;
  if (targetQueueId) {
    const qRows = await runQuery(
      connOrQuery,
      `SELECT q.*, d.full_name AS doctor_name, d.specialty, d.department AS doctor_department, d.room_number
       FROM queues q
       JOIN doctors d ON q.doctor_id = d.id
       WHERE q.id = ? AND q.patient_id = ? LIMIT 1`,
      [targetQueueId, pid]
    );
    matchedQueue = qRows[0] || null;
  } else {
    const qRows = await runQuery(
      connOrQuery,
      `SELECT q.*, d.full_name AS doctor_name, d.specialty, d.department AS doctor_department, d.room_number
       FROM queues q
       JOIN doctors d ON q.doctor_id = d.id
       WHERE q.patient_id = ? AND q.queue_date = ?
       ORDER BY q.id DESC LIMIT 1`,
      [pid, today]
    );
    matchedQueue = qRows[0] || null;
  }

  const targetApptId = appointmentId
    ? parseInt(appointmentId, 10)
    : matchedConsultation?.appointment_id || matchedQueue?.appointment_id || null;
  if (targetApptId) {
    const aRows = await runQuery(
      connOrQuery,
      `SELECT a.*, d.full_name AS doctor_name, d.specialty, d.department AS doctor_department, d.room_number
       FROM appointments a
       JOIN doctors d ON a.doctor_id = d.id
       WHERE a.id = ? AND a.patient_id = ? LIMIT 1`,
      [targetApptId, pid]
    );
    matchedAppointment = aRows[0] || null;
  } else {
    const aRows = await runQuery(
      connOrQuery,
      `SELECT a.*, d.full_name AS doctor_name, d.specialty, d.department AS doctor_department, d.room_number
       FROM appointments a
       JOIN doctors d ON a.doctor_id = d.id
       WHERE a.patient_id = ? AND a.appointment_date = ? AND a.status IN ('scheduled', 'confirmed', 'arrived', 'completed')
       ORDER BY a.id DESC LIMIT 1`,
      [pid, today]
    );
    matchedAppointment = aRows[0] || null;
  }

  let createdNewVisit = false;
  const hasTodayEncounter = Boolean(matchedConsultation || matchedQueue || matchedAppointment);

  // If generating a slip before a token exists and no today visit exists yet, create ONE non-token walk-in visit in appointments
  if (createVisitIfMissing && !hasTodayEncounter) {
    let resolvedDoctor = null;
    if (doctorId) {
      const dRows = await runQuery(
        connOrQuery,
        `SELECT id, full_name, specialty, department, room_number FROM doctors WHERE id = ? LIMIT 1`,
        [parseInt(doctorId, 10)]
      );
      resolvedDoctor = dRows[0] || null;
    } else {
      const dRows = await runQuery(
        connOrQuery,
        `SELECT id, full_name, specialty, department, room_number FROM doctors WHERE is_active = 1 ORDER BY id ASC LIMIT 1`
      );
      resolvedDoctor = dRows[0] || null;
    }

    if (resolvedDoctor) {
      const ym = today.replace(/-/g, '').substring(0, 6);
      const [cntRow] = await runQuery(
        connOrQuery,
        `SELECT COUNT(*) AS count FROM appointments WHERE appointment_number LIKE ?`,
        [`APT-${ym}-%`]
      );
      const nextNum = (Number(cntRow?.count || 0)) + 1;
      const appointmentNumber = `APT-${ym}-${String(nextNum).padStart(4, '0')}`;
      const nowTime = new Date().toTimeString().slice(0, 8);

      const insRes = await runQuery(
        connOrQuery,
        `INSERT INTO appointments (
          appointment_number, patient_id, doctor_id, appointment_date, slot_time,
          booking_type, status, reason, created_by
        ) VALUES (?, ?, ?, ?, ?, 'walk_in', 'arrived', 'OPD Visit Check-in (Clinical Patient Slip)', ?)`,
        [appointmentNumber, pid, resolvedDoctor.id, today, nowTime, user?.id || null]
      );
      matchedAppointment = {
        id: insRes.insertId,
        appointment_number: appointmentNumber,
        patient_id: pid,
        doctor_id: resolvedDoctor.id,
        appointment_date: today,
        slot_time: nowTime,
        booking_type: 'walk_in',
        status: 'arrived',
        created_at: new Date(),
        doctor_name: resolvedDoctor.full_name,
        specialty: resolvedDoctor.specialty,
        doctor_department: resolvedDoctor.department,
        room_number: resolvedDoctor.room_number,
      };
      createdNewVisit = true;
    }
  }

  // 2. Count distinct historical outpatient visits without double-counting linked appt -> queue -> consultation
  const [cCountRow] = await runQuery(
    connOrQuery,
    `SELECT COUNT(*) AS cnt FROM consultations WHERE patient_id = ?`,
    [pid]
  );
  const [qOnlyCountRow] = await runQuery(
    connOrQuery,
    `SELECT COUNT(*) AS cnt FROM queues q
     WHERE q.patient_id = ?
       AND NOT EXISTS (SELECT 1 FROM consultations c WHERE c.queue_id = q.id)`,
    [pid]
  );
  const [aOnlyCountRow] = await runQuery(
    connOrQuery,
    `SELECT COUNT(*) AS cnt FROM appointments a
     WHERE a.patient_id = ?
       AND a.status != 'cancelled'
       AND NOT EXISTS (SELECT 1 FROM queues q WHERE q.appointment_id = a.id)
       AND NOT EXISTS (SELECT 1 FROM consultations c WHERE c.appointment_id = a.id)`,
    [pid]
  );
  const totalDistinctVisits =
    Number(cCountRow?.cnt || 0) + Number(qOnlyCountRow?.cnt || 0) + Number(aOnlyCountRow?.cnt || 0);

  // 3. Persistent Serial Number (never a fake TKN- string)
  const serialNumber =
    matchedConsultation?.consultation_number ||
    matchedAppointment?.appointment_number ||
    (matchedQueue ? `SL-${String(matchedQueue.id).padStart(5, '0')}` : patient.mrn);

  const encounterDate =
    formatDateYMD(matchedConsultation?.visit_date) ||
    formatDateYMD(matchedQueue?.queue_date) ||
    formatDateYMD(matchedAppointment?.appointment_date) ||
    formatDateYMD(patient.created_at) ||
    today;

  const encounterTime =
    formatTimeHM(matchedConsultation?.created_at) ||
    formatTimeHM(matchedQueue?.created_at) ||
    formatTimeHM(matchedAppointment?.created_at || matchedAppointment?.slot_time) ||
    formatTimeHM(patient.created_at);

  const attendingDoctorName =
    matchedConsultation?.doctor_name ||
    matchedQueue?.doctor_name ||
    matchedAppointment?.doctor_name ||
    '';

  const departmentName =
    matchedConsultation?.doctor_department ||
    matchedQueue?.department ||
    matchedAppointment?.doctor_department ||
    '';

  // 4. Clinical observations governed strictly by RBAC & real saved records
  const normRole = normalizeRole(user?.role || '');
  const isClinicalAuthorized = ['SuperAdmin', 'Doctor', 'Nurse', 'MedicalDirector'].includes(normRole);

  let labInvestigations = '';
  if (isClinicalAuthorized && matchedConsultation?.id) {
    const labRows = await runQuery(
      connOrQuery,
      `SELECT ltc.test_name
       FROM lab_orders lo
       JOIN lab_order_items loi ON loi.lab_order_id = lo.id
       JOIN lab_test_catalog ltc ON loi.test_id = ltc.id
       WHERE lo.consultation_id = ?
       ORDER BY loi.id ASC`,
      [matchedConsultation.id]
    );
    if (labRows.length > 0) {
      labInvestigations = labRows.map((r) => r.test_name).join(', ');
    }
  }

  const benefit = await getPatientBenefitEligibility(connOrQuery, pid);

  return {
    createdNewVisit,
    hasExistingVisit: Boolean(matchedConsultation || matchedQueue || matchedAppointment),
    patient: {
      id: patient.id,
      mrn: patient.mrn,
      first_name: patient.first_name,
      last_name: patient.last_name,
      full_name: `${patient.first_name} ${patient.last_name}`.trim(),
      guardian_name: patient.guardian_name || '',
      gender: patient.gender || '',
      dob: formatDateYMD(patient.dob),
      age: computeAgeDisplay(patient.dob),
      phone: patient.phone || '',
      address: [patient.address, patient.city].filter((v) => v && String(v).trim() && String(v).trim() !== 'Local').join(', ') || (patient.address || ''),
    },
    encounter: {
      serial_number: serialNumber,
      visit_number: totalDistinctVisits,
      visit_date: encounterDate,
      visit_time: encounterTime,
      consultation_id: matchedConsultation?.id || null,
      consultation_number: matchedConsultation?.consultation_number || null,
      queue_id: matchedQueue?.id || null,
      token_number: matchedQueue?.token_number || null,
      appointment_id: matchedAppointment?.id || null,
      appointment_number: matchedAppointment?.appointment_number || null,
      doctor_id: matchedConsultation?.doctor_id || matchedQueue?.doctor_id || matchedAppointment?.doctor_id || null,
      doctor_name: attendingDoctorName,
      department: departmentName,
      room_number: matchedConsultation?.room_number || matchedQueue?.room_number || matchedAppointment?.room_number || '',
    },
    clinical: isClinicalAuthorized
      ? {
          authorized: true,
          bp: matchedConsultation?.bp || '',
          pulse: matchedConsultation?.pulse || '',
          temperature: matchedConsultation?.temperature || '',
          rr: '', // Not captured separately in schema; remains blank line for treating doctor
          weight: matchedConsultation?.weight || '',
          allergies: patient.allergies || '',
          presenting_complaints: matchedConsultation?.chief_complaint || '',
          history: patient.chronic_conditions || '',
          findings: matchedConsultation?.clinical_notes || '',
          investigations: labInvestigations,
          provisional_diagnosis: matchedConsultation?.diagnosis || '',
        }
      : {
          authorized: false,
          bp: '',
          pulse: '',
          temperature: '',
          rr: '',
          weight: '',
          allergies: '',
          presenting_complaints: '',
          history: '',
          findings: '',
          investigations: '',
          provisional_diagnosis: '',
        },
    benefit,
  };
}
