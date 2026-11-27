'use client';
import { useState, useEffect } from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/UiElements';

function useClinicBranding() {
  const [branding, setBranding] = useState({
    clinicName: '',
    tagline: '',
    phone: '',
    address: '',
    email: '',
    currencySymbol: '',
  });

  useEffect(() => {
    let active = true;
    fetch('/api/administration/settings')
      .then((res) => res.json())
      .then((json) => {
        if (active && json?.data?.settings) {
          const s = json.data.settings;
          setBranding({
            clinicName: s.clinic_name || '',
            tagline: s.clinic_tagline || '',
            phone: s.clinic_phone || '',
            address: s.clinic_address || '',
            email: s.clinic_email || '',
            currencySymbol: s.currency_symbol || 'Rs.',
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return branding;
}

export function PrintPrescription({ consultation, onClose }) {
  const branding = useClinicBranding();
  const handlePrint = () => {
    window.print();
  };

  if (!consultation) return null;

  return (
    <div>
      <div className="flex justify-end gap-2 mb-4 no-print">
        <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
        <Button variant="primary" size="sm" onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-1" /> Print Prescription
        </Button>
      </div>

      <div className="p-8 bg-white border border-slate-200 rounded-xl print-card text-slate-800 text-sm">
        {/* Header */}
        <div className="border-b-2 border-teal-600 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-bold text-teal-800 uppercase">{branding.clinicName}</h1>
            <p className="text-xs text-slate-600">
              {[branding.address, branding.phone ? `Tel: ${branding.phone}` : ''].filter(Boolean).join(' • ') || 'Clinical Care & Outpatient Services'}
            </p>
            <p className="text-xs text-slate-500">{branding.tagline || 'Department of Clinical Medicine & Outpatient Services'}</p>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-slate-900">{consultation.doctor_name || 'Attending Physician'}</h2>
            <p className="text-xs text-teal-700 font-semibold">{consultation.specialty || 'General Practitioner'}</p>
            <p className="text-xs text-slate-500">{consultation.qualification || 'MBBS, MD'}</p>
          </div>
        </div>

        {/* Patient Details Bar */}
        <div className="my-4 p-3 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-slate-400 block">Patient Name:</span>
            <span className="font-bold text-slate-800">{consultation.patient_name}</span>
          </div>
          <div>
            <span className="text-slate-400 block">MRN / ID:</span>
            <span className="font-bold text-slate-800">{consultation.mrn}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Gender / Age:</span>
            <span className="font-semibold text-slate-700">{consultation.gender || '-'}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Visit Date:</span>
            <span className="font-semibold text-slate-700">{consultation.visit_date}</span>
          </div>
        </div>

        {/* Vitals & Chief Complaints */}
        <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-200 text-xs">
          <div>
            <span className="font-semibold text-slate-700 block mb-1">Chief Complaints:</span>
            <p className="text-slate-600 italic">{consultation.chief_complaint || 'None specified'}</p>
            {consultation.diagnosis && (
              <div className="mt-2">
                <span className="font-semibold text-teal-800 block">Clinical Diagnosis:</span>
                <p className="text-slate-800 font-medium">{consultation.diagnosis}</p>
              </div>
            )}
          </div>
          <div className="bg-slate-50 p-2.5 rounded border border-slate-200/80">
            <span className="font-semibold text-slate-700 block mb-1">Recorded Vital Signs:</span>
            <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-600">
              <div>BP: <span className="font-semibold text-slate-800">{consultation.bp || '-'}</span></div>
              <div>Pulse: <span className="font-semibold text-slate-800">{consultation.pulse || '-'}</span> bpm</div>
              <div>Temp: <span className="font-semibold text-slate-800">{consultation.temperature || '-'}</span> °F</div>
              <div>Weight: <span className="font-semibold text-slate-800">{consultation.weight || '-'}</span> kg</div>
              <div>Height: <span className="font-semibold text-slate-800">{consultation.height || '-'}</span> cm</div>
              <div>SpO2: <span className="font-semibold text-slate-800">{consultation.spo2 || '-'}</span>%</div>
            </div>
          </div>
        </div>

        {/* Rx Section */}
        <div className="mt-6">
          <div className="text-2xl font-serif font-bold text-teal-800 mb-3">℞</div>
          <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2 px-3">#</th>
                <th className="py-2 px-3">Medicine & Strength</th>
                <th className="py-2 px-3">Dosage</th>
                <th className="py-2 px-3">Frequency</th>
                <th className="py-2 px-3">Duration</th>
                <th className="py-2 px-3">Total Qty</th>
                <th className="py-2 px-3">Instructions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {consultation.prescriptions && consultation.prescriptions.length > 0 && consultation.prescriptions[0].items ? (
                consultation.prescriptions[0].items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold text-slate-500">{idx + 1}</td>
                    <td className="py-2 px-3 font-bold text-slate-900">{item.medicine_name}</td>
                    <td className="py-2 px-3 text-slate-700">{item.dosage}</td>
                    <td className="py-2 px-3 text-slate-700">{item.frequency}</td>
                    <td className="py-2 px-3 text-slate-700">{item.duration_days} days</td>
                    <td className="py-2 px-3 font-semibold text-teal-700">{item.quantity}</td>
                    <td className="py-2 px-3 text-slate-600">{item.instructions || 'After meals'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="text-center py-4 text-slate-400">No prescribed medications recorded.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Follow-up & Doctor Signature Footer */}
        <div className="mt-12 pt-6 border-t border-slate-200 flex justify-between items-end text-xs">
          <div>
            {consultation.follow_up_date && (
              <p className="text-slate-700 font-medium">
                Next Follow-up: <span className="font-bold text-teal-800">{consultation.follow_up_date}</span>
              </p>
            )}
            <p className="text-slate-500 text-[11px] mt-1">{consultation.follow_up_instructions || 'Take all medications strictly as advised.'}</p>
          </div>
          <div className="text-center">
            <div className="w-48 border-b border-slate-400 mb-1"></div>
            <p className="font-bold text-slate-800">{consultation.doctor_name}</p>
            <p className="text-[10px] text-slate-400">Authorized Medical Practitioner</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrintInvoice({ invoice, onClose }) {
  const branding = useClinicBranding();
  const handlePrint = () => {
    window.print();
  };

  if (!invoice) return null;

  return (
    <div>
      <div className="flex justify-end gap-2 mb-4 no-print">
        <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
        <Button variant="primary" size="sm" onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-1" /> Print Official Receipt
        </Button>
      </div>

      <div className="p-8 bg-white border border-slate-200 rounded-xl print-card text-slate-800 text-sm max-w-2xl mx-auto">
        <div className="border-b-2 border-slate-800 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-lg font-bold text-slate-900 uppercase">{branding.clinicName}</h1>
            <p className="text-xs text-slate-600">
              {[branding.address, branding.phone ? `Phone: ${branding.phone}` : ''].filter(Boolean).join(' • ') || 'Official Billing & Receipts'}
            </p>
            <p className="text-xs text-slate-500">Official Patient Billing & Receipt Slip</p>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-slate-900">{invoice.invoice_number}</h2>
            <p className="text-xs text-slate-500">Date: {new Date(invoice.created_at).toLocaleDateString()}</p>
            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase mt-1 ${
              invoice.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
            }`}>
              {invoice.payment_status}
            </span>
          </div>
        </div>

        <div className="my-4 py-2 border-b border-slate-200 grid grid-cols-2 text-xs">
          <div>
            <span className="text-slate-400 block">Billed To:</span>
            <span className="font-bold text-slate-900">{invoice.patient_name}</span>
            <span className="text-slate-500 block">MRN: {invoice.mrn}</span>
          </div>
          <div className="text-right">
            <span className="text-slate-400 block">Invoice Type:</span>
            <span className="font-semibold text-slate-800 uppercase">{invoice.invoice_type}</span>
            <span className="text-slate-500 block">Cashier: {invoice.cashier_name || 'Reception POS'}</span>
          </div>
        </div>

        <table className="w-full text-left text-xs my-4 border-b border-slate-200">
          <thead>
            <tr className="border-b border-slate-200 text-slate-600 font-semibold">
              <th className="py-2">Item Description</th>
              <th className="py-2 text-center">Qty</th>
              <th className="py-2 text-right">Unit Price</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoice.items && invoice.items.map((it, idx) => (
              <tr key={idx}>
                <td className="py-2 font-medium text-slate-800">{it.item_name}</td>
                <td className="py-2 text-center text-slate-600">{it.quantity}</td>
                <td className="py-2 text-right text-slate-600">{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(it.unit_price).toFixed(2)}</td>
                <td className="py-2 text-right font-semibold text-slate-900">{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(it.total_price).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end text-xs">
          <div className="w-64 space-y-1.5">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal:</span>
              <span>{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.subtotal).toFixed(2)}</span>
            </div>
            {parseFloat(invoice.discount_amount) > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount:</span>
                <span>-{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.discount_amount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm text-slate-900 pt-1 border-t border-slate-200">
              <span>Grand Total:</span>
              <span>{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.grand_total).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-700 font-medium">
              <span>Amount Paid:</span>
              <span>{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.paid_amount).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-rose-600 font-bold border-t border-slate-100 pt-1">
              <span>Outstanding Balance:</span>
              <span>{branding.currencySymbol ? `${branding.currencySymbol} ` : ''}{parseFloat(invoice.balance_amount).toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-4 border-t border-slate-200 text-center text-[10px] text-slate-400">
          Thank you for trusting {branding.clinicName}. Wish you prompt health!
        </div>
      </div>
    </div>
  );
}

export function PrintLabReport({ order, onClose }) {
  const branding = useClinicBranding();
  const handlePrint = () => {
    window.print();
  };

  if (!order) return null;

  return (
    <div>
      <div className="flex justify-end gap-2 mb-4 no-print">
        <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
        <Button variant="primary" size="sm" onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-1" /> Print Diagnostic Report
        </Button>
      </div>

      <div className="p-8 bg-white border border-slate-200 rounded-xl print-card text-slate-800 text-sm">
        <div className="border-b-2 border-teal-700 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-bold text-teal-900 uppercase">{branding.clinicName} DIAGNOSTIC LABS</h1>
            <p className="text-xs text-slate-600">Clinical Pathology, Biochemistry & Hematology Division</p>
            <p className="text-xs text-slate-500">
              {[branding.address, branding.phone ? `Tel: ${branding.phone}` : ''].filter(Boolean).join(' • ') || 'Clinical Laboratory Services'}
            </p>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-slate-900">{order.order_number}</h2>
            <p className="text-xs text-slate-500">Sample Date: {order.order_date}</p>
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-teal-100 text-teal-800 mt-1">
              {order.status}
            </span>
          </div>
        </div>

        <div className="my-4 p-3 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-slate-400 block">Patient Name:</span>
            <span className="font-bold text-slate-900">{order.patient_name}</span>
          </div>
          <div>
            <span className="text-slate-400 block">MRN:</span>
            <span className="font-bold text-slate-900">{order.mrn}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Gender:</span>
            <span className="font-semibold text-slate-700">{order.gender || '-'}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Ref Doctor:</span>
            <span className="font-semibold text-slate-700">{order.doctor_name || 'Self / OPD'}</span>
          </div>
        </div>

        <table className="w-full text-left text-xs my-6 border border-slate-200 rounded overflow-hidden">
          <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Test Investigation</th>
              <th className="py-2.5 px-3">Sample ID</th>
              <th className="py-2.5 px-3 text-center">Observed Result</th>
              <th className="py-2.5 px-3 text-center">Flag</th>
              <th className="py-2.5 px-3">Biological Reference Range</th>
              <th className="py-2.5 px-3">Units</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {order.items && order.items.map((it, idx) => (
              <tr key={idx} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-bold text-slate-900">{it.test_name}</td>
                <td className="py-2.5 px-3 text-slate-500">{it.sample_id || 'SMP-001'}</td>
                <td className="py-2.5 px-3 text-center font-bold text-slate-900 text-sm">
                  {it.result_value || 'Pending'}
                </td>
                <td className="py-2.5 px-3 text-center">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    it.flag === 'abnormal' ? 'bg-amber-100 text-amber-800' :
                    it.flag === 'critical' ? 'bg-rose-100 text-rose-800 font-black' :
                    'bg-emerald-100 text-emerald-800'
                  }`}>
                    {it.flag || 'Normal'}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-slate-600">{it.reference_range || it.default_normal_range || 'Normal'}</td>
                <td className="py-2.5 px-3 text-slate-500">{it.unit || it.default_units || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-12 pt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-center">
          <div>
            <div className="w-48 mx-auto border-b border-slate-400 mb-1"></div>
            <p className="font-bold text-slate-800">Medical Lab Technologist</p>
            <p className="text-[10px] text-slate-400">Verified & Validated</p>
          </div>
          <div>
            <div className="w-48 mx-auto border-b border-slate-400 mb-1"></div>
            <p className="font-bold text-slate-800">Consultant Pathologist</p>
            <p className="text-[10px] text-slate-400">Electronically Released Report</p>
          </div>
        </div>
      </div>
    </div>
  );
}
