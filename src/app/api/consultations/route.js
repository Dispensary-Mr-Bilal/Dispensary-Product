// Module 05: Consultations & EMR API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole } from '@/lib/permissions-config';
import { apiSuccess, apiError } from '@/lib/security';
import { ConsultationSchema } from '@/lib/validation';
import { generatePrescriptionNumber, generateLabOrderNumber, generateInvoiceNumber } from '@/lib/utilities';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { attachBenefitsToRows, calculateBenefitInvoiceTotals } from '@/lib/benefits';
import { resolveReadBranchContext, resolveWriteBranchId } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('consultations', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const patientId = searchParams.get('patientId');
  const doctorId = searchParams.get('doctorId');
  const date = searchParams.get('date');
  const search = (searchParams.get('search') || '').trim();
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const branchCtx = await resolveReadBranchContext(request, user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!branchCtx.isAllBranches && branchCtx.activeBranchId) {
      whereClause += ` AND c.branch_id = ?`;
      params.push(branchCtx.activeBranchId);
    }

    if (patientId) {
      whereClause += ` AND c.patient_id = ?`;
      params.push(patientId);
    }
    if (doctorId) {
      whereClause += ` AND c.doctor_id = ?`;
      params.push(doctorId);
    }
    if (date) {
      whereClause += ` AND c.visit_date = ?`;
      params.push(date);
    }
    if (search) {
      whereClause += ` AND (c.visit_number LIKE ? OR p.mrn LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR d.full_name LIKE ? OR c.diagnosis LIKE ?)`;
      const ptn = `%${search}%`;
      params.push(ptn, ptn, ptn, ptn, ptn);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM consultations c JOIN patients p ON c.patient_id = p.id JOIN doctors d ON c.doctor_id = d.id ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT c.*,
             CONCAT(p.first_name, ' ', p.last_name) as patient_name, p.mrn, p.gender, p.dob, p.allergies,
             d.full_name as doctor_name, d.specialty
      FROM consultations c
      JOIN patients p ON c.patient_id = p.id
      JOIN doctors d ON c.doctor_id = d.id
      ${whereClause}
      ORDER BY c.visit_date DESC, c.id DESC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const consultations = await query(sql, dataParams);
    const enrichedConsultations = await attachBenefitsToRows(query, consultations, 'patient_id');
    return apiSuccess(enrichedConsultations, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    console.error('Fetch consultations error:', err);
    return apiError('Failed to fetch consultations: ' + err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('consultations', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  // Clinical privilege verification: Only licensed physicians (Doctor or MedicalDirector) can create clinical consultations & write prescriptions
  const normRole = normalizeRole(user.role);
  if (!['Doctor', 'MedicalDirector'].includes(normRole)) {
    return apiError('Access forbidden: Only authorized physicians (Doctor or Medical Director) can create clinical consultations and write prescriptions', 403);
  }

  try {
    const body = await request.json();
    const validated = ConsultationSchema.parse(body);
    const branchId = await resolveWriteBranchId(request, user, body.branch_id);

    const today = new Date().toISOString().split('T')[0];

    const result = await withTransaction(async (conn) => {
      // 1. Generate Consultation Number
      const ym = today.replace(/-/g, '').substring(0, 6);
      const [cnsCountRows] = await conn.query(
        `SELECT COUNT(*) as count FROM consultations WHERE consultation_number LIKE ?`,
        [`CNS-${ym}-%`]
      );
      const cnsCount = (cnsCountRows[0]?.count || 0) + 1;
      const consultationNumber = `CNS-${ym}-${String(cnsCount).padStart(4, '0')}`;

      // 2. Insert Consultation Record
      const [cnsResult] = await conn.query(
        `INSERT INTO consultations (
          consultation_number, patient_id, doctor_id, appointment_id, queue_id, branch_id,
          visit_date, chief_complaint, clinical_notes, diagnosis,
          bp, pulse, temperature, weight, height, spo2,
          follow_up_date, follow_up_instructions, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')`,
        [
          consultationNumber,
          validated.patient_id,
          validated.doctor_id,
          validated.appointment_id || null,
          validated.queue_id || null,
          branchId,
          today,
          validated.chief_complaint,
          validated.clinical_notes || null,
          validated.diagnosis || null,
          validated.bp || null,
          validated.pulse || null,
          validated.temperature || null,
          validated.weight || null,
          validated.height || null,
          validated.spo2 || null,
          validated.follow_up_date || null,
          validated.follow_up_instructions || null,
        ]
      );
      const consultationId = cnsResult.insertId;

      // 3. If prescriptions are included, create Prescription & Prescription Items
      let prescriptionId = null;
      let prescriptionNumber = null;
      if (validated.prescriptions && validated.prescriptions.length > 0) {
        prescriptionNumber = await generatePrescriptionNumber();
        const [rxResult] = await conn.query(
          `INSERT INTO prescriptions (
            prescription_number, consultation_id, patient_id, doctor_id, branch_id, instructions, status
          ) VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
          [prescriptionNumber, consultationId, validated.patient_id, validated.doctor_id, branchId, validated.follow_up_instructions || null]
        );
        prescriptionId = rxResult.insertId;

        for (const item of validated.prescriptions) {
          await conn.query(
            `INSERT INTO prescription_items (
              prescription_id, medicine_id, medicine_name, dosage, frequency, duration_days, quantity, instructions
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              prescriptionId,
              item.medicine_id || null,
              item.medicine_name,
              item.dosage,
              item.frequency,
              item.duration_days,
              item.quantity,
              item.instructions || null,
            ]
          );
        }
      }

      // 4. If lab tests ordered, create Lab Order & Items
      let labOrderId = null;
      let labOrderNumber = null;
      if (validated.lab_test_ids && validated.lab_test_ids.length > 0) {
        labOrderNumber = await generateLabOrderNumber();

        // Fetch prices of tests
        const [tests] = await conn.query(
          `SELECT id, price FROM lab_test_catalog WHERE id IN (${validated.lab_test_ids.map(() => '?').join(',')})`,
          validated.lab_test_ids
        );
        const totalLabAmount = tests.reduce((sum, t) => sum + parseFloat(t.price), 0);

        const [labResult] = await conn.query(
          `INSERT INTO lab_orders (
            order_number, patient_id, doctor_id, consultation_id, branch_id, order_date, priority, status, total_amount, paid_amount
          ) VALUES (?, ?, ?, ?, ?, ?, 'routine', 'requested', ?, 0.00)`,
          [labOrderNumber, validated.patient_id, validated.doctor_id, consultationId, branchId, today, totalLabAmount]
        );
        labOrderId = labResult.insertId;

        for (const test of tests) {
          await conn.query(
            `INSERT INTO lab_order_items (lab_order_id, test_id, status)
             VALUES (?, ?, 'pending')`,
            [labOrderId, test.id]
          );
        }
      }

      // 5. Automatically create Consultation Invoice (with server-verified Employee/Family Benefit check)
      const [doctorRows] = await conn.query(`SELECT consultation_fee, full_name FROM doctors WHERE id = ?`, [validated.doctor_id]);
      const doctorFee = parseFloat(doctorRows[0]?.consultation_fee || 0);

      const invoiceNumber = await generateInvoiceNumber();
      const benefitPlan = await calculateBenefitInvoiceTotals(conn, {
        patientId: validated.patient_id,
        subtotal: doctorFee,
        baseNote: `Consultation fee for Dr. ${doctorRows[0]?.full_name || 'Physician'}`,
      });

      const [invResult] = await conn.query(
        `INSERT INTO invoices (
          invoice_number, patient_id, branch_id, invoice_type, reference_id,
          subtotal, discount_amount, benefit_type, benefit_employee_id, benefit_relationship, benefit_amount,
          tax_amount, grand_total, paid_amount, balance_amount,
          payment_status, notes
        ) VALUES (?, ?, ?, 'consultation', ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 0.00, ?, ?, ?)`,
        [
          invoiceNumber,
          validated.patient_id,
          branchId,
          consultationNumber,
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
      const invoiceId = invResult.insertId;

      await conn.query(
        `INSERT INTO invoice_items (invoice_id, item_type, item_id, item_name, quantity, unit_price, total_price)
         VALUES (?, 'consultation', ?, ?, 1, ?, ?)`,
        [invoiceId, validated.doctor_id, `Consultation - Dr. ${doctorRows[0]?.full_name}`, doctorFee, doctorFee]
      );

      // 6. Complete Queue entry if queue_id provided
      if (validated.queue_id) {
        await conn.query(
          `UPDATE queues SET status = 'completed', completed_at = NOW() WHERE id = ?`,
          [validated.queue_id]
        );
      }

      // 7. Complete Appointment if appointment_id provided
      if (validated.appointment_id) {
        await conn.query(
          `UPDATE appointments SET status = 'completed' WHERE id = ?`,
          [validated.appointment_id]
        );
      }

      return {
        consultationId,
        consultationNumber,
        prescriptionId,
        prescriptionNumber,
        labOrderId,
        labOrderNumber,
        invoiceId,
        invoiceNumber,
        isFreeTreatment: benefitPlan.isFreeTreatment,
        benefitAmount: benefitPlan.benefitAmount,
        payableAmount: benefitPlan.grandTotal,
      };
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'CONSULTATION_COMPLETE',
      module: 'consultations',
      recordId: result.consultationId,
      details: result,
    });

    return apiSuccess(result, 'Consultation recorded, prescription & invoice generated successfully', 201);
  } catch (err) {
    console.error('Consultation creation error:', err);
    return apiError(err.message, err.status || 400);
  }
}
