// Module 13: Inpatient Patient Admissions (IPD) API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { generateInvoiceNumber } from '@/lib/utilities';
import { postInvoiceAccrualJournal } from '@/lib/accounting';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { calculateBenefitInvoiceTotals } from '@/lib/benefits';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('operations', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const patientId = searchParams.get('patientId');
    const search = (searchParams.get('search') || '').trim();
    const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ' AND pa.branch_id = ?';
      params.push(branchCtx.activeBranchId);
    }

    if (status) {
      whereClause += ' AND pa.status = ?';
      params.push(status);
    }
    if (patientId) {
      whereClause += ' AND pa.patient_id = ?';
      params.push(patientId);
    }
    if (search) {
      whereClause += ' AND (pa.admission_number LIKE ? OR p.mrn LIKE ? OR CONCAT(p.first_name, \' \', p.last_name) LIKE ? OR r.room_number LIKE ? OR b.bed_number LIKE ?)';
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM patient_admissions pa JOIN patients p ON pa.patient_id = p.id JOIN rooms r ON pa.room_id = r.id JOIN beds b ON pa.bed_id = b.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT pa.*,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name,
             p.mrn, p.phone as patient_phone, p.gender as patient_gender, p.blood_group,
             d.full_name as doctor_name,
             r.room_number, r.room_name, r.room_type, r.charge_per_day as room_charge,
             b.bed_number, b.bed_type, b.daily_charge as bed_charge,
             inv.invoice_number, inv.grand_total as invoice_total, inv.payment_status as invoice_status
      FROM patient_admissions pa
      JOIN patients p ON pa.patient_id = p.id
      JOIN rooms r ON pa.room_id = r.id
      JOIN beds b ON pa.bed_id = b.id
      LEFT JOIN doctors d ON pa.doctor_id = d.id
      LEFT JOIN invoices inv ON pa.invoice_id = inv.id
      ${whereClause}
      ORDER BY pa.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ' LIMIT ? OFFSET ?';
      dataParams.push(limit, offset);
    }

    const admissions = await query(sql, dataParams);
    if (admissions.length > 0) {
      const admIds = admissions.map(a => a.id);
      const placeholders = admIds.map(() => '?').join(',');
      const assignments = await query(
        `SELECT ba.*, b.bed_number, r.room_number, r.room_name, r.department as room_department
         FROM bed_assignments ba
         JOIN beds b ON ba.bed_id = b.id
         JOIN rooms r ON b.room_id = r.id
         WHERE ba.admission_id IN (${placeholders})
         ORDER BY ba.assigned_at ASC, ba.id ASC`,
        admIds
      );
      const byAdm = new Map();
      for (const asg of assignments) {
        if (!byAdm.has(asg.admission_id)) byAdm.set(asg.admission_id, []);
        byAdm.get(asg.admission_id).push(asg);
      }
      for (const adm of admissions) {
        adm.assignments = byAdm.get(adm.id) || [];
      }
    }
    return apiSuccess(admissions, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE' || err?.message?.includes("doesn't exist")) {
      return apiSuccess([]);
    }
    console.error('Fetch admissions error:', err);
    return apiError('Failed to fetch admissions: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('operations', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { patient_id, doctor_id, department, room_id, bed_id, reason, diagnosis, branch_id } = body;
    const targetBranchId = await resolveWriteBranchId(request, user, branch_id);

    if (!patient_id || !room_id || !bed_id || !reason) {
      return apiError('Patient, Room, Bed and Admission Reason are required', 400);
    }

    const result = await withTransaction(async (conn) => {
      // 1. Verify patient exists and has no active admission
      const [patRows] = await conn.query('SELECT id, mrn, first_name, last_name FROM patients WHERE id = ?', [patient_id]);
      if (patRows.length === 0) throw new Error('Patient record not found');

      const [activeAdm] = await conn.query(
        'SELECT id, admission_number FROM patient_admissions WHERE patient_id = ? AND status = "admitted" FOR UPDATE',
        [patient_id]
      );
      if (activeAdm.length > 0) {
        throw new Error(`Patient already has an active admission (${activeAdm[0].admission_number}). Discharge patient before creating a new admission.`);
      }

      // 2. Verify bed is available (row-locked to prevent concurrent allocation)
      const [bedRows] = await conn.query(
        'SELECT id, bed_number, status, is_active FROM beds WHERE id = ? AND room_id = ? FOR UPDATE',
        [bed_id, room_id]
      );
      if (bedRows.length === 0) throw new Error('Selected bed does not belong to the selected room');
      if (bedRows[0].status !== 'available' || bedRows[0].is_active !== 1) {
        throw new Error(`Bed '${bedRows[0].bed_number}' is currently ${bedRows[0].status}. Only available beds can be assigned.`);
      }

      // 3. Generate sequential admission number: ADM-YYYYMM-XXXX
      const now = new Date();
      const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
      const [countRows] = await conn.query(
        'SELECT COUNT(*) as cnt FROM patient_admissions WHERE admission_number LIKE ?',
        [`ADM-${ym}-%`]
      );
      const count = (countRows[0]?.cnt || 0) + 1;
      const admissionNumber = `ADM-${ym}-${String(count).padStart(4, '0')}`;

      // 4. Create patient admission
      const [admRes] = await conn.query(
        `INSERT INTO patient_admissions (
          admission_number, patient_id, branch_id, doctor_id, department, room_id, bed_id,
          admission_date, reason, diagnosis, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, 'admitted')`,
        [
          admissionNumber,
          patient_id,
          targetBranchId,
          doctor_id || null,
          department || 'Inpatient',
          room_id,
          bed_id,
          reason.trim(),
          diagnosis ? diagnosis.trim() : null
        ]
      );
      const admissionId = admRes.insertId;

      // 5. Update bed status to occupied
      await conn.query('UPDATE beds SET status = "occupied" WHERE id = ?', [bed_id]);

      // 6. Record in bed assignments history
      await conn.query(
        `INSERT INTO bed_assignments (admission_id, bed_id, patient_id, assigned_at, notes)
         VALUES (?, ?, ?, NOW(), ?)`,
        [admissionId, bed_id, patient_id, `Admitted to room/bed under admission ${admissionNumber}`]
      );

      return {
        admissionId,
        admissionNumber,
        patientName: `${patRows[0].first_name} ${patRows[0].last_name}`,
        mrn: patRows[0].mrn,
        status: 'admitted'
      };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PATIENT_ADMITTED',
      module: 'operations',
      recordId: result.admissionId,
      details: result
    });

    return apiSuccess(result, 'Patient successfully admitted to inpatient care', 201);
  } catch (err) {
    console.error('Admission creation error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('operations', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const { id, action, discharge_summary, discharge_condition, diagnosis, notes, destination_bed_id, destination_room_id, transfer_reason } = body;

    if (!id) return apiError('Admission ID is required', 400);

    const [adm] = await query('SELECT * FROM patient_admissions WHERE id = ?', [id]);
    if (!adm) return apiError('Admission record not found', 404);

    if (action === 'transfer') {
      const targetBedId = parseInt(destination_bed_id, 10);
      if (!targetBedId) return apiError('Destination bed is required for patient transfer', 400);
      if (targetBedId === adm.bed_id) {
        return apiError('Destination bed must be different from the current assigned bed', 400);
      }

      const result = await withTransaction(async (conn) => {
        // 1. Lock admission row
        const [admRows] = await conn.query('SELECT * FROM patient_admissions WHERE id = ? FOR UPDATE', [id]);
        const lockedAdm = admRows[0];
        if (!lockedAdm) throw new Error('Admission record not found');
        if (lockedAdm.status !== 'admitted') {
          throw new Error(`Cannot transfer admission with status '${lockedAdm.status}'`);
        }

        // 2. Lock both source and destination beds in deterministic ID order to avoid deadlocks
        const lockIds = [lockedAdm.bed_id, targetBedId].sort((a, b) => a - b);
        const [lockedBeds] = await conn.query(
          `SELECT b.*, r.room_number, r.room_name, r.department as room_department, r.is_active as room_active
           FROM beds b
           JOIN rooms r ON b.room_id = r.id
           WHERE b.id IN (?, ?)
           ORDER BY b.id ASC
           FOR UPDATE`,
          [lockIds[0], lockIds[1]]
        );

        const sourceBed = lockedBeds.find(b => b.id === lockedAdm.bed_id);
        const destBed = lockedBeds.find(b => b.id === targetBedId);
        if (!destBed || destBed.is_active !== 1 || destBed.room_active !== 1) {
          throw new Error('Destination bed or room not found or inactive');
        }
        if (destination_room_id && parseInt(destination_room_id, 10) !== destBed.room_id) {
          throw new Error('Selected destination bed does not belong to the selected room');
        }
        if (destBed.status !== 'available') {
          throw new Error(`Destination bed '${destBed.bed_number}' is currently ${destBed.status}`);
        }

        const reasonText = (transfer_reason || notes || 'Clinical bed/ward transfer').trim();

        // 3. Close previous active bed assignment
        await conn.query(
          `UPDATE bed_assignments
           SET released_at = NOW(),
               notes = CONCAT(COALESCE(notes, ''), ?)
           WHERE admission_id = ? AND bed_id = ? AND released_at IS NULL`,
          [` | Transferred to Room ${destBed.room_number} Bed ${destBed.bed_number}: ${reasonText}`, id, lockedAdm.bed_id]
        );

        // 4. Release previous bed and occupy destination bed
        await conn.query('UPDATE beds SET status = "available" WHERE id = ?', [lockedAdm.bed_id]);
        await conn.query('UPDATE beds SET status = "occupied" WHERE id = ?', [destBed.id]);

        // 5. Update admission record
        await conn.query(
          'UPDATE patient_admissions SET room_id = ?, bed_id = ?, department = ? WHERE id = ?',
          [destBed.room_id, destBed.id, destBed.room_department || lockedAdm.department, id]
        );

        // 6. Record new bed assignment history row
        await conn.query(
          `INSERT INTO bed_assignments (admission_id, bed_id, patient_id, assigned_at, notes)
           VALUES (?, ?, ?, NOW(), ?)`,
          [id, destBed.id, lockedAdm.patient_id, `Transferred from Bed ${sourceBed?.bed_number || lockedAdm.bed_id} to Room ${destBed.room_number} Bed ${destBed.bed_number}: ${reasonText}`]
        );

        return {
          admissionId: id,
          admissionNumber: lockedAdm.admission_number,
          previousBedId: lockedAdm.bed_id,
          destinationRoomId: destBed.room_id,
          destinationBedId: destBed.id,
          destinationRoomNumber: destBed.room_number,
          destinationBedNumber: destBed.bed_number,
          reason: reasonText,
        };
      });

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'PATIENT_TRANSFERRED',
        module: 'operations',
        recordId: id,
        details: result,
      });

      return apiSuccess(result, `Patient transferred to Room ${result.destinationRoomNumber} Bed ${result.destinationBedNumber}`);
    }

    if (action === 'discharge') {
      const result = await withTransaction(async (conn) => {
        // Lock admission row inside transaction to prevent duplicate concurrent discharge
        const [admRows] = await conn.query('SELECT * FROM patient_admissions WHERE id = ? FOR UPDATE', [id]);
        const lockedAdm = admRows[0];
        if (!lockedAdm) throw new Error('Admission record not found');
        if (lockedAdm.status !== 'admitted') {
          throw new Error(`Cannot discharge admission with status '${lockedAdm.status}'`);
        }

        // 1. Get room and bed charges
        const [roomRows] = await conn.query('SELECT charge_per_day FROM rooms WHERE id = ?', [lockedAdm.room_id]);
        const [bedRows] = await conn.query('SELECT daily_charge FROM beds WHERE id = ?', [lockedAdm.bed_id]);

        const roomCharge = parseFloat(roomRows[0]?.charge_per_day || 0);
        const bedCharge = parseFloat(bedRows[0]?.daily_charge || 0);
        const dailyRate = roomCharge + bedCharge;

        // 2. Compute duration in days (minimum 1 day)
        const admitDate = new Date(lockedAdm.admission_date);
        const dischargeDate = new Date();
        const diffMs = dischargeDate.getTime() - admitDate.getTime();
        const daysStayed = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
        const totalCharges = daysStayed * dailyRate;

        // 3. Generate billing invoice
        let invoiceId = null;
        let invoiceNumber = null;
        if (totalCharges > 0) {
          invoiceNumber = await generateInvoiceNumber();
          const benefitPlan = await calculateBenefitInvoiceTotals(conn, {
            patientId: lockedAdm.patient_id,
            subtotal: totalCharges,
            baseNote: `Inpatient Stay Charges (${daysStayed} day(s)) for Admission ${lockedAdm.admission_number}`,
          });

          const [invRes] = await conn.query(
            `INSERT INTO invoices (
              invoice_number, patient_id, invoice_type, reference_id,
              subtotal, discount_amount, benefit_type, benefit_employee_id, benefit_relationship, benefit_amount,
              tax_amount, grand_total, paid_amount, balance_amount, payment_status, notes
            ) VALUES (?, ?, 'ipd', ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 0.00, ?, ?, ?)`,
            [
              invoiceNumber,
              lockedAdm.patient_id,
              lockedAdm.admission_number,
              benefitPlan.subtotal,
              benefitPlan.discountAmount,
              benefitPlan.benefitType,
              benefitPlan.benefitEmployeeId,
              benefitPlan.benefitRelationship,
              benefitPlan.benefitAmount,
              benefitPlan.grandTotal,
              benefitPlan.balanceAmount,
              benefitPlan.paymentStatus,
              benefitPlan.notes,
            ]
          );
          invoiceId = invRes.insertId;

          // Itemize room charge
          if (roomCharge > 0) {
            await conn.query(
              `INSERT INTO invoice_items (invoice_id, item_type, item_id, item_name, quantity, unit_price, total_price)
               VALUES (?, 'room_charge', ?, 'Room Accommodation Charge', ?, ?, ?)`,
              [invoiceId, lockedAdm.room_id, daysStayed, roomCharge, daysStayed * roomCharge]
            );
          }
          // Itemize bed charge
          if (bedCharge > 0) {
            await conn.query(
              `INSERT INTO invoice_items (invoice_id, item_type, item_id, item_name, quantity, unit_price, total_price)
               VALUES (?, 'bed_charge', ?, 'Bed Facility Charge', ?, ?, ?)`,
              [invoiceId, lockedAdm.bed_id, daysStayed, bedCharge, daysStayed * bedCharge]
            );
          }

          // Post dedicated IPD accrual journal (Dr 1030 / Cr 4050) only when patient payable > 0
          const ipdItems = [];
          if (roomCharge > 0) ipdItems.push({ item_type: 'room_charge', unit_price: roomCharge, quantity: daysStayed });
          if (bedCharge > 0) ipdItems.push({ item_type: 'bed_charge', unit_price: bedCharge, quantity: daysStayed });
          if (benefitPlan.grandTotal > 0) {
            await postInvoiceAccrualJournal(conn, {
              invoiceId,
              invoiceNumber,
              invoiceType: 'ipd',
              items: ipdItems,
              grandTotal: benefitPlan.grandTotal,
              createdBy: user.id,
            });
          }
        }

        // 4. Update admission record to discharged
        await conn.query(
          `UPDATE patient_admissions SET
            status = 'discharged',
            discharge_date = NOW(),
            discharge_summary = ?,
            discharge_condition = ?,
            invoice_id = ?
           WHERE id = ?`,
          [
            discharge_summary ? discharge_summary.trim() : 'Patient discharged in stable condition',
            discharge_condition || 'Stable',
            invoiceId,
            id
          ]
        );

        // 5. Release bed to available
        await conn.query('UPDATE beds SET status = "available" WHERE id = ?', [lockedAdm.bed_id]);

        // 6. Update bed assignments history
        await conn.query(
          `UPDATE bed_assignments SET released_at = NOW(), notes = ?
           WHERE admission_id = ? AND bed_id = ? AND released_at IS NULL`,
          ['Patient discharged; bed released to service', id, lockedAdm.bed_id]
        );

        return {
          admissionId: id,
          admissionNumber: lockedAdm.admission_number,
          status: 'discharged',
          daysStayed,
          totalCharges,
          invoiceId,
          invoiceNumber
        };
      });

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'PATIENT_DISCHARGED',
        module: 'operations',
        recordId: id,
        details: result
      });

      return apiSuccess(result, 'Patient successfully discharged and IPD invoice generated');
    }

    // Generic update (diagnosis or summary)
    const updates = [];
    const params = [];
    if (diagnosis !== undefined) { updates.push('diagnosis = ?'); params.push(diagnosis ? diagnosis.trim() : null); }
    if (discharge_summary !== undefined) { updates.push('discharge_summary = ?'); params.push(discharge_summary ? discharge_summary.trim() : null); }
    if (discharge_condition !== undefined) { updates.push('discharge_condition = ?'); params.push(discharge_condition ? discharge_condition.trim() : null); }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE patient_admissions SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    return apiSuccess({ id }, 'Admission record updated successfully');
  } catch (err) {
    console.error('Admission update error:', err);
    return apiError(err.message, err.status || 400);
  }
}
