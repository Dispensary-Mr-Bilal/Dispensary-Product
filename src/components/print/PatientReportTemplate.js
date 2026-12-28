'use client';
import { useState, useRef } from 'react';
import { Printer, Download, ShieldCheck, AlertCircle, FileText, X } from 'lucide-react';
import { Button, Badge } from '@/components/ui/UiElements';

export const PATIENT_REPORT_TYPES = [
  { value: 'consolidated', label: 'Consolidated Patient Summary' },
  { value: 'registration', label: 'Patient Registration Report' },
  { value: 'medical', label: 'Patient Medical Report' },
  { value: 'consultation', label: 'Consultation Report' },
  { value: 'prescription', label: 'Prescription Report' },
  { value: 'laboratory', label: 'Laboratory Investigation Report' },
  { value: 'visit_history', label: 'Patient Visit History Report' },
  { value: 'employee_benefit', label: 'Employee-Family Free-Treatment Report' },
  { value: 'billing_payment', label: 'Patient Billing & Payment Report' },
  { value: 'admission_discharge', label: 'Admission & Discharge Report' },
];

function fmtDate(val) {
  if (!val) return 'Not recorded';
  try {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return String(val);
  }
}

function fmtDateTime(val) {
  if (!val) return 'Not recorded';
  try {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return String(val);
  }
}

async function fetchImageDataUrl(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onloadend = () => resolve(typeof r.result === 'string' ? r.result : null);
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function PatientReportTemplate({ report, isReprint = false, onClose }) {
  const [exporting, setExporting] = useState(false);
  const [printErr, setPrintErr] = useState(null);
  const reportRef = useRef(null);

  if (!report) return null;
  const {
    reportTitle,
    reportReference,
    reportStatus,
    generatedAt,
    generatedBy,
    organization,
    treatingBranch,
    patient,
    benefit,
    consultations = [],
    prescriptions = [],
    labOrders = [],
    visits = [],
    invoices = [],
    payments = [],
    admissions = [],
    permissions = {},
  } = report;

  const logReportAction = async (mode) => {
    try {
      await fetch(`/api/patients/${patient.id}/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          mode,
          reportType: report.reportType,
          reportReference,
          branchId: treatingBranch?.id || null,
        }),
      });
    } catch {
      // Non-blocking audit telemetry
    }
  };

  const handleBrowserPrint = async () => {
    setPrintErr(null);
    await logReportAction('print');
    window.print();
  };

  const handleDownloadPdf = async () => {
    setExporting(true);
    setPrintErr(null);
    try {
      await logReportAction('export');
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 42;
      const contentW = pageW - margin * 2;
      let y = margin;

      const logoData = await fetchImageDataUrl('/images/logo-emblem.png') || await fetchImageDataUrl('/favicon.ico');

      const drawHeader = () => {
        doc.setFillColor(16, 39, 70); // #102746 Navy
        doc.rect(margin, 28, contentW, 56, 'F');
        if (logoData && logoData.startsWith('data:image/png')) {
          try {
            doc.addImage(logoData, 'PNG', margin + 10, 36, 38, 38);
          } catch {}
        }
        const textX = logoData ? margin + 58 : margin + 14;
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.text(String(organization?.name || 'Dispensary Management System'), textX, 48);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        const branchLine = treatingBranch
          ? `${treatingBranch.name} (${treatingBranch.code})${treatingBranch.address ? ' — ' + treatingBranch.address : ''}${treatingBranch.phone ? ' | Tel: ' + treatingBranch.phone : ''}`
          : (organization?.address || organization?.phone || 'Centralized Medical Record');
        doc.text(branchLine.slice(0, 95), textX, 62);
        doc.setTextColor(8, 197, 207);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.text(String(reportTitle).toUpperCase(), textX, 76);

        doc.setTextColor(220, 230, 242);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.text(`Ref: ${reportReference}`, pageW - margin - 10, 46, { align: 'right' });
        doc.text(`Status: ${reportStatus}${isReprint ? ' (REPRINT)' : ''}`, pageW - margin - 10, 58, { align: 'right' });
        doc.text(`Generated: ${fmtDateTime(generatedAt)}`, pageW - margin - 10, 70, { align: 'right' });
        return 98;
      };

      const ensureSpace = (needed = 40) => {
        if (y + needed > pageH - 54) {
          doc.addPage();
          y = drawHeader();
        }
      };

      const sectionHeading = (title) => {
        ensureSpace(34);
        doc.setFillColor(240, 246, 252);
        doc.rect(margin, y, contentW, 18, 'F');
        doc.setDrawColor(8, 127, 140);
        doc.line(margin, y, margin, y + 18);
        doc.setTextColor(16, 39, 70);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.text(title, margin + 8, y + 12.5);
        y += 24;
      };

      const writeLines = (lines, fontSize = 8.5) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(fontSize);
        doc.setTextColor(40, 52, 70);
        for (const line of lines) {
          const wrapped = doc.splitTextToSize(String(line), contentW - 8);
          for (const w of wrapped) {
            ensureSpace(14);
            doc.text(w, margin + 4, y);
            y += 12;
          }
        }
        y += 4;
      };

      y = drawHeader();

      // Patient Demographics
      sectionHeading('PATIENT DEMOGRAPHICS & ELIGIBILITY');
      writeLines([
        `Patient Name: ${patient.full_name}   |   MRN: ${patient.mrn}   |   Gender: ${patient.gender}   |   DOB: ${fmtDate(patient.dob)}`,
        `Phone: ${patient.phone || 'Not recorded'}   |   Blood Group: ${patient.blood_group || 'Not recorded'}   |   Reg. Branch: ${patient.registration_branch_name || 'Unassigned'}`,
        `Patient Type: ${String(patient.patient_type || 'paid').toUpperCase()}   |   Category: ${patient.patient_category || 'regular'}${benefit?.isEligible ? `   |   Benefit: ${benefit.employee_name} (${benefit.employee_code} - ${benefit.relationship_label})` : ''}`,
        patient.allergies ? `Known Allergies: ${patient.allergies}` : null,
        patient.chronic_conditions ? `Chronic Conditions: ${patient.chronic_conditions}` : null,
      ].filter(Boolean));

      if (consultations.length > 0) {
        sectionHeading(`CLINICAL CONSULTATIONS (${consultations.length})`);
        for (const c of consultations) {
          writeLines([
            `[${c.consultation_number}] ${fmtDate(c.visit_date)} — Dr. ${c.doctor_name} (${c.doctor_specialty || 'Physician'}) | Branch: ${c.branch_name || 'N/A'} | Status: ${c.status}`,
            `Chief Complaint: ${c.chief_complaint || 'Not recorded'}`,
            `Vitals: BP ${c.bp || '-'} | Pulse ${c.pulse || '-'} | Temp ${c.temperature || '-'} | Weight ${c.weight || '-'} | SpO2 ${c.spo2 || '-'}`,
            `Diagnosis: ${c.diagnosis || 'Not recorded'}`,
            c.clinical_notes ? `Clinical Notes: ${c.clinical_notes}` : null,
            c.follow_up_date ? `Follow-Up: ${fmtDate(c.follow_up_date)} ${c.follow_up_instructions ? '— ' + c.follow_up_instructions : ''}` : null,
          ].filter(Boolean));
        }
      }

      if (prescriptions.length > 0) {
        sectionHeading(`PRESCRIPTIONS (${prescriptions.length})`);
        for (const rx of prescriptions) {
          const itemLines = (rx.items || []).map(
            (it, idx) => `  ${idx + 1}. ${it.medicine_name} — ${it.dosage}, ${it.frequency}, ${it.duration_days}d (Qty: ${it.quantity})${it.instructions ? ' [' + it.instructions + ']' : ''}`
          );
          writeLines([
            `[${rx.prescription_number}] Dr. ${rx.doctor_name} | Consultation: ${rx.consultation_number || '-'} | Status: ${rx.status}`,
            ...itemLines,
          ]);
        }
      }

      if (labOrders.length > 0) {
        sectionHeading(`LABORATORY INVESTIGATIONS (${labOrders.length})`);
        for (const lo of labOrders) {
          const testLines = (lo.items || []).map(
            (it) => `  • ${it.test_name}: ${it.result_value ?? 'Pending'} ${it.units || it.unit || ''} (Ref: ${it.normal_range || it.reference_range || 'N/A'}) [${it.flag || 'normal'}]${it.verified_by_name ? ' — Verified by ' + it.verified_by_name : ''}`
          );
          writeLines([
            `[${lo.order_number}] Date: ${fmtDate(lo.order_date)} | Status: ${lo.status} | Ordered By: ${lo.doctor_name ? 'Dr. ' + lo.doctor_name : 'Walk-in'}`,
            ...testLines,
          ]);
        }
      }

      if (visits.length > 0) {
        sectionHeading(`VISIT & QUEUE HISTORY (${visits.length})`);
        writeLines(visits.map((v) => `[${v.token_number}] ${fmtDate(v.queue_date)} — Dr. ${v.doctor_name} (${v.department}) | Branch: ${v.branch_name || 'N/A'} | Status: ${v.status}`));
      }

      if (invoices.length > 0) {
        sectionHeading(`BILLING & PAYMENTS (${invoices.length} Invoices)`);
        const cur = organization?.currencySymbol || 'Rs.';
        writeLines(invoices.map((inv) => `[${inv.invoice_number}] ${fmtDate(inv.created_at)} (${inv.invoice_type}) — Total: ${cur} ${inv.grand_total} | Paid: ${cur} ${inv.paid_amount} | Bal: ${cur} ${inv.balance_amount} | ${inv.payment_status}${inv.benefit_type ? ' [Free Benefit: ' + cur + ' ' + inv.benefit_amount + ']' : ''}`));
      }

      if (admissions.length > 0) {
        sectionHeading(`INPATIENT ADMISSIONS (${admissions.length})`);
        writeLines(admissions.map((a) => `[${a.admission_number}] Admitted: ${fmtDate(a.admission_date)}${a.discharge_date ? ' | Discharged: ' + fmtDate(a.discharge_date) : ''} | Room ${a.room_number || '-'} / Bed ${a.bed_number || '-'} | Status: ${a.status} | Reason: ${a.reason || '-'}`));
      }

      // Authorization Footer Block
      ensureSpace(64);
      doc.setDrawColor(200, 212, 226);
      doc.line(margin, y + 8, pageW - margin, y + 8);
      y += 22;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(70, 85, 105);
      doc.text(`Generated By: ${generatedBy?.fullName || 'Authorized User'} (${generatedBy?.role || ''})`, margin, y);
      doc.text('Authorized Signature / Stamp: ____________________________', pageW - margin, y, { align: 'right' });

      // Page numbering & confidentiality footer on every page
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(110, 125, 145);
        doc.text('CONFIDENTIAL MEDICAL RECORD — For authorized clinical & administrative use only.', margin, pageH - 22);
        doc.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 22, { align: 'right' });
      }

      doc.save(`${patient.mrn}_${report.reportType}_report.pdf`);
    } catch (err) {
      setPrintErr(err.message || 'Failed to generate PDF');
    } finally {
      setExporting(false);
    }
  };

  const cur = organization?.currencySymbol || 'Rs.';

  return (
    <div className="space-y-4">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-navy-700 print:hidden">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#087F8C]" />
          <span className="text-xs font-bold text-[#102746] dark:text-slate-100">{reportTitle}</span>
          <Badge variant={reportStatus?.toLowerCase().includes('draft') ? 'warning' : 'success'}>
            {reportStatus}{isReprint ? ' • Reprint' : ''}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {permissions.canExport && (
            <Button variant="outline" size="sm" onClick={handleDownloadPdf} disabled={exporting}>
              <Download className="w-3.5 h-3.5 mr-1.5" />
              {exporting ? 'Generating PDF...' : 'Download A4 PDF'}
            </Button>
          )}
          {permissions.canPrint && (
            <Button variant="primary" size="sm" onClick={handleBrowserPrint}>
              <Printer className="w-3.5 h-3.5 mr-1.5" />
              Print A4 Report
            </Button>
          )}
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      {printErr && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{printErr}</span>
        </div>
      )}

      {/* A4 Portrait Printable Surface */}
      <div
        ref={reportRef}
        className="bg-white text-slate-900 border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm max-w-[794px] mx-auto space-y-5 print:border-0 print:shadow-none print:p-0"
      >
        {/* Hospital Header */}
        <div className="bg-[#102746] text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img src="/images/logo-emblem.png" alt="Hospital Logo" className="w-12 h-12 rounded-lg bg-white/10 p-1 object-contain" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            <div>
              <h2 className="text-base font-bold tracking-tight !text-white" style={{ color: '#ffffff' }}>{organization?.name}</h2>
              <p className="text-[11px] text-slate-200">
                {treatingBranch
                  ? `${treatingBranch.name} (${treatingBranch.code})${treatingBranch.address ? ' — ' + treatingBranch.address : ''}${treatingBranch.phone ? ' | ' + treatingBranch.phone : ''}`
                  : (organization?.address || organization?.phone || 'Centralized Medical Record')}
              </p>
              <p className="text-xs font-bold text-[#08C5CF] uppercase tracking-wider mt-1">{reportTitle}</p>
            </div>
          </div>
          <div className="text-[11px] text-slate-200 sm:text-right space-y-0.5">
            <p className="font-mono font-semibold text-white">{reportReference}</p>
            <p>Status: <span className="font-semibold text-white">{reportStatus}</span></p>
            <p>Generated: {fmtDateTime(generatedAt)}</p>
          </div>
        </div>

        {/* Patient Info Grid */}
        <section className="border border-slate-200 rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#102746] border-b border-slate-200 pb-1.5">
            Patient Information
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div><span className="text-slate-500 block text-[10px]">Patient Name</span><span className="font-bold">{patient.full_name}</span></div>
            <div><span className="text-slate-500 block text-[10px]">MRN</span><span className="font-mono font-bold">{patient.mrn}</span></div>
            <div><span className="text-slate-500 block text-[10px]">Gender / DOB</span><span className="font-semibold">{patient.gender} • {fmtDate(patient.dob)}</span></div>
            <div><span className="text-slate-500 block text-[10px]">Contact</span><span className="font-semibold">{patient.phone || 'Not recorded'}</span></div>
            <div><span className="text-slate-500 block text-[10px]">Blood Group</span><span className="font-semibold">{patient.blood_group || 'Not recorded'}</span></div>
            <div><span className="text-slate-500 block text-[10px]">Category / Type</span><span className="font-semibold capitalize">{patient.patient_category} ({patient.patient_type})</span></div>
            <div><span className="text-slate-500 block text-[10px]">Registration Branch</span><span className="font-semibold">{patient.registration_branch_name || 'Unassigned'}</span></div>
            <div><span className="text-slate-500 block text-[10px]">Guardian</span><span className="font-semibold">{patient.guardian_name || 'Not recorded'}</span></div>
          </div>
          {benefit?.hasBenefitRecord && (
            <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs text-teal-900 bg-teal-50/70 rounded-lg p-2.5">
              <ShieldCheck className="w-4 h-4 text-[#087F8C] shrink-0" />
              <span className="font-bold">{benefit.benefit_badge}</span>
              <span>— Employee: {benefit.employee_name} ({benefit.employee_code}) • Relationship: {benefit.relationship_label}</span>
            </div>
          )}
          {(patient.allergies || patient.chronic_conditions) && (
            <div className="mt-2 pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {patient.allergies && <div><span className="font-bold text-rose-700">Allergies:</span> {patient.allergies}</div>}
              {patient.chronic_conditions && <div><span className="font-bold text-amber-700">Chronic Conditions:</span> {patient.chronic_conditions}</div>}
            </div>
          )}
        </section>

        {/* Consultations */}
        {consultations.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#102746] bg-slate-100 px-3 py-1.5 rounded-lg">
              Clinical Consultations ({consultations.length})
            </h3>
            <div className="space-y-2.5">
              {consultations.map((c) => (
                <div key={c.id} className="border border-slate-200 rounded-lg p-3 text-xs space-y-1.5">
                  <div className="flex flex-wrap justify-between gap-2 font-bold text-[#102746]">
                    <span>{c.consultation_number} — {fmtDate(c.visit_date)}</span>
                    <span>Dr. {c.doctor_name} ({c.doctor_specialty}) • {c.branch_name || 'N/A'}</span>
                  </div>
                  <p><span className="font-semibold">Chief Complaint:</span> {c.chief_complaint || 'Not recorded'}</p>
                  <p className="text-slate-600"><span className="font-semibold text-slate-800">Vitals:</span> BP {c.bp || '-'} | Pulse {c.pulse || '-'} | Temp {c.temperature || '-'} | Wt {c.weight || '-'} | SpO2 {c.spo2 || '-'}</p>
                  <p><span className="font-semibold">Diagnosis:</span> {c.diagnosis || 'Not recorded'}</p>
                  {c.clinical_notes && <p><span className="font-semibold">Clinical Notes:</span> {c.clinical_notes}</p>}
                  {c.follow_up_date && <p><span className="font-semibold">Follow-Up:</span> {fmtDate(c.follow_up_date)} {c.follow_up_instructions ? `— ${c.follow_up_instructions}` : ''}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Prescriptions */}
        {prescriptions.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#102746] bg-slate-100 px-3 py-1.5 rounded-lg">
              Prescriptions ({prescriptions.length})
            </h3>
            {prescriptions.map((rx) => (
              <div key={rx.id} className="border border-slate-200 rounded-lg p-3 text-xs space-y-2">
                <div className="flex justify-between font-bold text-[#102746]">
                  <span>{rx.prescription_number} — Dr. {rx.doctor_name}</span>
                  <span className="capitalize">Status: {rx.status}</span>
                </div>
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1">Medicine</th><th className="py-1">Dosage</th><th className="py-1">Frequency</th><th className="py-1">Duration</th><th className="py-1 text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(rx.items || []).map((it) => (
                      <tr key={it.id} className="border-b border-slate-100">
                        <td className="py-1 font-semibold">{it.medicine_name}</td>
                        <td className="py-1">{it.dosage}</td>
                        <td className="py-1">{it.frequency}</td>
                        <td className="py-1">{it.duration_days} days</td>
                        <td className="py-1 text-right">{it.quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </section>
        )}

        {/* Laboratory */}
        {labOrders.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#102746] bg-slate-100 px-3 py-1.5 rounded-lg">
              Laboratory Investigations ({labOrders.length})
            </h3>
            {labOrders.map((lo) => (
              <div key={lo.id} className="border border-slate-200 rounded-lg p-3 text-xs space-y-2">
                <div className="flex justify-between font-bold text-[#102746]">
                  <span>{lo.order_number} ({fmtDate(lo.order_date)})</span>
                  <span className="capitalize">Status: {lo.status}</span>
                </div>
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1">Test</th><th className="py-1">Result</th><th className="py-1">Reference Range</th><th className="py-1">Flag</th><th className="py-1">Verified By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(lo.items || []).map((it) => (
                      <tr key={it.id} className="border-b border-slate-100">
                        <td className="py-1 font-semibold">{it.test_name}</td>
                        <td className="py-1">{it.result_value ?? 'Pending'} {it.units || it.unit || ''}</td>
                        <td className="py-1">{it.normal_range || it.reference_range || 'N/A'}</td>
                        <td className="py-1 capitalize">{it.flag || 'normal'}</td>
                        <td className="py-1">{it.verified_by_name || 'Pending Verification'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </section>
        )}

        {/* Visits */}
        {visits.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#102746] bg-slate-100 px-3 py-1.5 rounded-lg">
              Visit History ({visits.length})
            </h3>
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1">Token</th><th className="py-1">Date</th><th className="py-1">Doctor</th><th className="py-1">Branch</th><th className="py-1">Status</th>
                </tr>
              </thead>
              <tbody>
                {visits.map((v) => (
                  <tr key={v.id} className="border-b border-slate-100">
                    <td className="py-1 font-mono font-semibold">{v.token_number}</td>
                    <td className="py-1">{fmtDate(v.queue_date)}</td>
                    <td className="py-1">Dr. {v.doctor_name}</td>
                    <td className="py-1">{v.branch_name || 'N/A'}</td>
                    <td className="py-1 capitalize">{v.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Billing & Payments */}
        {(invoices.length > 0 || payments.length > 0) && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#102746] bg-slate-100 px-3 py-1.5 rounded-lg">
              Billing & Payments ({invoices.length} Invoices, {payments.length} Payments)
            </h3>
            {invoices.length > 0 && (
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1">Invoice #</th><th className="py-1">Date</th><th className="py-1">Type</th><th className="py-1 text-right">Total</th><th className="py-1 text-right">Paid</th><th className="py-1 text-right">Balance</th><th className="py-1">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="border-b border-slate-100">
                      <td className="py-1 font-mono font-semibold">{inv.invoice_number}</td>
                      <td className="py-1">{fmtDate(inv.created_at)}</td>
                      <td className="py-1 capitalize">{inv.invoice_type}</td>
                      <td className="py-1 text-right">{cur} {inv.grand_total}</td>
                      <td className="py-1 text-right">{cur} {inv.paid_amount}</td>
                      <td className="py-1 text-right">{cur} {inv.balance_amount}</td>
                      <td className="py-1 capitalize">{inv.payment_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {/* Admissions */}
        {admissions.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#102746] bg-slate-100 px-3 py-1.5 rounded-lg">
              Inpatient Admissions & Discharge ({admissions.length})
            </h3>
            {admissions.map((a) => (
              <div key={a.id} className="border border-slate-200 rounded-lg p-3 text-xs space-y-1">
                <div className="flex justify-between font-bold text-[#102746]">
                  <span>{a.admission_number} — {a.branch_name || 'N/A'}</span>
                  <span className="capitalize">{a.status}</span>
                </div>
                <p>Admitted: {fmtDateTime(a.admission_date)}{a.discharge_date ? ` • Discharged: ${fmtDateTime(a.discharge_date)}` : ''}</p>
                <p>Room {a.room_number || '-'} / Bed {a.bed_number || '-'} • Reason: {a.reason || 'Not recorded'}</p>
              </div>
            ))}
          </section>
        )}

        {/* Authorization & Confidentiality Footer */}
        <footer className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-[11px] text-slate-600">
          <div>
            <p><span className="font-semibold text-slate-800">Generated By:</span> {generatedBy?.fullName} ({generatedBy?.role})</p>
            <p className="italic text-[10px] text-slate-400 mt-1">CONFIDENTIAL MEDICAL RECORD — For authorized clinical & administrative use only.</p>
          </div>
          <div className="sm:text-right">
            <div className="w-48 border-b border-slate-400 mb-1 sm:ml-auto" />
            <p className="text-[10px]">Authorized Clinician / Officer Signature</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
