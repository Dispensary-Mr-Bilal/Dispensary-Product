'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  FileText, Plus, Stethoscope, Pill, FlaskConical, AlertCircle, 
  Trash2, Printer, HeartPulse
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, SearchableSelect, SearchInput, Pagination, usePagination, formatPKR, PrerequisiteAlert } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { PrintPrescription } from '@/components/print/PrintTemplates';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function ConsultationsPage() {
  const [consultations, setConsultations] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [labTests, setLabTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // New consultation modal & print modal
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [selectedPrintConsultation, setSelectedPrintConsultation] = useState(null);

  // Consultation form state
  const [formData, setFormData] = useState({
    patient_id: '',
    doctor_id: '',
    chief_complaint: '',
    clinical_notes: '',
    diagnosis: '',
    bp: '120/80',
    pulse: '72',
    temperature: '98.6',
    weight: '70',
    height: '175',
    spo2: '98',
    follow_up_date: '',
    follow_up_instructions: 'Drink plenty of water and rest. Return if fever persists.',
    prescriptions: [],
    lab_test_ids: [],
  });

  // Medicine prescription item builder state
  const [medItem, setMedItem] = useState({
    medicine_id: '',
    medicine_name: '',
    dosage: '1 Tablet',
    frequency: 'TDS (3 times a day)',
    duration_days: 5,
    quantity: 15,
    instructions: 'After meals',
  });

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchConsultations = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/consultations');
      const json = await res.json();
      if (json.success) setConsultations(json.data || []);
    } catch (err) {
      console.error('Error fetching consultations:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMeta = useCallback(async () => {
    try {
      const [docRes, patRes, medRes, labRes] = await Promise.all([
        fetch('/api/doctors'),
        fetch('/api/patients?limit=100'),
        fetch('/api/pharmacy'),
        fetch('/api/laboratory/catalog'),
      ]);
      const [docJson, patJson, medJson, labJson] = await Promise.all([
        docRes.json(),
        patRes.json(),
        medRes.json(),
        labRes.json(),
      ]);
      if (docJson.success) setDoctors(docJson.data || []);
      if (patJson.success) setPatients(patJson.data.patients || []);
      if (medJson.success) setMedicines(medJson.data || []);
      if (labJson.success) setLabTests(labJson.data || []);
    } catch (err) {
      console.error('Error fetching metadata:', err);
    }
  }, []);

  useEffect(() => {
    fetchMeta();
    fetchConsultations();
  }, [fetchMeta, fetchConsultations]);

  const handleAddMedicine = () => {
    if (!medItem.medicine_name) return;
    setFormData((prev) => ({
      ...prev,
      prescriptions: [...prev.prescriptions, { ...medItem }],
    }));
    setMedItem({
      medicine_id: '',
      medicine_name: '',
      dosage: '1 Tablet',
      frequency: 'TDS (3 times a day)',
      duration_days: 5,
      quantity: 15,
      instructions: 'After meals',
    });
  };

  const handleRemoveMedicine = (index) => {
    setFormData((prev) => ({
      ...prev,
      prescriptions: prev.prescriptions.filter((_, idx) => idx !== index),
    }));
  };

  const handleToggleLabTest = (testId) => {
    const exists = formData.lab_test_ids.includes(testId);
    setFormData((prev) => ({
      ...prev,
      lab_test_ids: exists
        ? prev.lab_test_ids.filter((id) => id !== testId)
        : [...prev.lab_test_ids, testId],
    }));
  };

  const missingPrerequisites = [
    patients.length === 0 ? { message: 'No patients available. Please register a patient first.', href: '/patients', linkLabel: 'Register Patient', module: 'patients' } : null,
    doctors.length === 0 ? { message: 'No doctors available. Please register a doctor first.', href: '/doctors', linkLabel: 'Register Doctor', module: 'doctors' } : null,
  ].filter(Boolean);

  const handleSubmitConsultation = async (e) => {
    e.preventDefault();
    setFormError('');
    if (missingPrerequisites.length > 0) return setFormError(missingPrerequisites[0].message);
    if (!formData.patient_id) return setFormError('Please select a patient.');
    if (!formData.doctor_id) return setFormError('Please select a doctor.');
    if (!formData.chief_complaint?.trim()) return setFormError('Chief complaint is required.');
    setSubmitting(true);

    try {
      const res = await fetch('/api/consultations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          patient_id: parseInt(formData.patient_id, 10),
          doctor_id: parseInt(formData.doctor_id, 10),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(extractFriendlyError(json, 'Failed to record consultation'));
      } else {
        setIsNewModalOpen(false);
        fetchConsultations();
        // Reset form
        setFormData({
          patient_id: '',
          doctor_id: '',
          chief_complaint: '',
          clinical_notes: '',
          diagnosis: '',
          bp: '120/80',
          pulse: '72',
          temperature: '98.6',
          weight: '70',
          height: '175',
          spo2: '98',
          follow_up_date: '',
          follow_up_instructions: 'Drink plenty of water and rest. Return if fever persists.',
          prescriptions: [],
          lab_test_ids: [],
        });
        // Load for print preview
        handleOpenPrint(json.data.consultationId);
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenPrint = async (consultationId) => {
    try {
      const res = await fetch(`/api/consultations/${consultationId}`);
      const json = await res.json();
      if (json.success) {
        setSelectedPrintConsultation(json.data);
      }
    } catch (err) {
      console.error('Error fetching consultation for print:', err);
    }
  };


  const filteredConsultations = useMemo(() => {
    return consultations.filter(c => {
      const q = search.toLowerCase();
      return !search ||
        (c.consultation_number && c.consultation_number.toLowerCase().includes(q)) ||
        (c.patient_name && c.patient_name.toLowerCase().includes(q)) ||
        (c.mrn && c.mrn.toLowerCase().includes(q)) ||
        (c.doctor_name && c.doctor_name.toLowerCase().includes(q)) ||
        (c.chief_complaint && c.chief_complaint.toLowerCase().includes(q)) ||
        (c.diagnosis && c.diagnosis.toLowerCase().includes(q));
    });
  }, [consultations, search]);

  const {
    page,
    setPage,
    limit,
    setLimit,
    total,
    totalPages,
    paginatedItems: paginatedConsultations,
  } = usePagination(filteredConsultations, 25);

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Consultations & Electronic Medical Records"
          subtitle="Clinical notes, vitals recording, diagnosis, prescription issuing and lab investigation orders"
          breadcrumb="Clinical / Consultations"
          actions={
            <Button variant="primary" size="md" onClick={() => setIsNewModalOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Start New Consultation Visit
            </Button>
          }
        />


        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search consultations by Visit #, Patient Name, MRN, Doctor, Diagnosis..."
            className="flex-1 w-full"
          />
        </div>

        {/* Consultations Master List */}
        <Card noPadding>
          <div className="overflow-x-auto rounded-[14px]">
            <table className="w-full text-left text-xs min-w-[980px]">
              <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                <tr>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Visit #</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">Date</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient Information</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Attending Doctor</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Chief Complaint / Diagnosis</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Vitals Summary</th>
                  <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="text-center py-10">
                      <LoadingSpinner text="Loading consultation records..." />
                    </td>
                  </tr>
                ) : paginatedConsultations.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-6">
                      <EmptyState
                        icon={Stethoscope}
                        title="No clinical visits recorded yet"
                        description="Start a new consultation visit to record complaints, diagnoses and prescriptions."
                        action={
                          <Button variant="primary" size="sm" onClick={() => setIsNewModalOpen(true)}>
                            <Plus className="w-4 h-4 mr-1.5" /> Start New Consultation Visit
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedConsultations.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                      <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{c.consultation_number}</td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 font-mono whitespace-nowrap">{c.visit_date}</td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 block">{c.patient_name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{c.mrn}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-medium text-slate-800 dark:text-slate-200 block">{c.doctor_name}</span>
                        <span className="text-[10px] text-[#087F8C] dark:text-[#087F8C]">{c.specialty}</span>
                      </td>
                      <td className="py-2.5 px-3 max-w-xs">
                        <span className="text-slate-800 dark:text-slate-200 font-medium block truncate">{c.chief_complaint}</span>
                        {c.diagnosis && <span className="text-[10px] text-teal-700 dark:text-[#087F8C] font-semibold block truncate">Dx: {c.diagnosis}</span>}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        BP: {c.bp || '-'} • P: {c.pulse || '-'} • T: {c.temperature || '-'}°
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <Button variant="outline" size="sm" onClick={() => handleOpenPrint(c.id)}>
                          <Printer className="w-3.5 h-3.5 mr-1" /> View & Print Rx
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Unified Pagination */}
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={setLimit}
            limits={[10, 25, 50, 100]}
          />
        </Card>

        {/* 1. New Consultation Visit Modal */}
        <Modal
          isOpen={isNewModalOpen}
          onClose={() => setIsNewModalOpen(false)}
          title="Clinical Consultation & Prescription Workspace"
          subtitle="Record complaints, vitals, diagnosis, prescribe medicines and order lab investigations"
          size="xl"
        >
          <PrerequisiteAlert items={missingPrerequisites} />
          {formError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmitConsultation} className="space-y-5 text-xs">
            {/* Top Patient & Doctor Select */}
            {(() => {
              const selectedPatient = patients.find((p) => String(p.id) === String(formData.patient_id));
              return (
                <>
                  {selectedPatient?.benefit_eligible && (
                    <div className="p-3 bg-teal-50 dark:bg-teal-950/40 border border-teal-300 dark:border-teal-700 rounded-xl flex items-center justify-between gap-2 text-teal-900 dark:text-teal-200">
                      <div>
                        <span className="font-bold text-xs block">
                          {selectedPatient.patient_category === 'clinic_employee' ? 'Clinic Employee Free Treatment' : `Employee Family Free Treatment (${selectedPatient.benefit_relationship_label || 'Dependent'})`}
                        </span>
                        <span className="text-[11px] text-teal-700 dark:text-teal-300">
                          Linked Staff: {selectedPatient.benefit_employee_name} ({selectedPatient.benefit_employee_code})
                        </span>
                      </div>
                      <Badge variant="success">Patient Payable: Rs. 0.00</Badge>
                    </div>
                  )}
                  {selectedPatient?.allergies && selectedPatient.allergies.trim() !== '' && (
                    <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-400 dark:border-rose-700 rounded-xl flex items-start gap-2.5 text-rose-900 dark:text-rose-200 animate-pulse">
                      <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-xs uppercase tracking-wide flex items-center gap-1.5">
                          ⚠️ Critical Allergy Warning ({selectedPatient.first_name} {selectedPatient.last_name}):
                        </span>
                        <p className="text-xs font-semibold mt-0.5 text-rose-800 dark:text-rose-300">
                          {selectedPatient.allergies}
                        </p>
                        <span className="text-[10px] text-rose-600 dark:text-rose-400">
                          Verify all prescribed items against known patient contraindications before prescribing.
                        </span>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-slate-50 dark:bg-[#0E1B33]/40 rounded-xl border border-slate-200 dark:border-navy-700">
              <div>
                <label className={labelCls}>Select Patient *</label>
                <SearchableSelect
                  required
                  value={formData.patient_id}
                  onChange={(e) => setFormData({ ...formData, patient_id: e.target.value })}
                  placeholder="-- Choose Patient --"
                  searchPlaceholder="Search patients by name, MRN, phone..."
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn} - {p.phone})</option>
                  ))}
                </SearchableSelect>
              </div>

              <div>
                <label className={labelCls}>Attending Doctor *</label>
                <SearchableSelect
                  required
                  value={formData.doctor_id}
                  onChange={(e) => setFormData({ ...formData, doctor_id: e.target.value })}
                  placeholder="-- Choose Doctor --"
                  searchPlaceholder="Search doctors by name or specialty..."
                >
                  <option value="">-- Choose Doctor --</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>{d.full_name} ({d.specialty} - Fee: ${parseFloat(d.consultation_fee).toFixed(2)})</option>
                  ))}
                </SearchableSelect>
              </div>
            </div>

            {/* Vital Signs Grid */}
            <div className="p-3 bg-teal-50/50 dark:bg-teal-950/20 rounded-xl border border-teal-100 dark:border-teal-900/50">
              <span className="text-[11px] font-bold text-teal-800 dark:text-[#087F8C] uppercase tracking-wider block mb-2 flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4 text-[#087F8C] dark:text-[#087F8C]" /> Recorded Vital Signs
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 text-[10px] mb-0.5">Blood Pressure</label>
                  <input
                    type="text"
                    value={formData.bp}
                    onChange={(e) => setFormData({ ...formData, bp: e.target.value })}
                    placeholder="120/80"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 text-[10px] mb-0.5">Pulse (bpm)</label>
                  <input
                    type="text"
                    value={formData.pulse}
                    onChange={(e) => setFormData({ ...formData, pulse: e.target.value })}
                    placeholder="72"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 text-[10px] mb-0.5">Temp (°F)</label>
                  <input
                    type="text"
                    value={formData.temperature}
                    onChange={(e) => setFormData({ ...formData, temperature: e.target.value })}
                    placeholder="98.6"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 text-[10px] mb-0.5">Weight (kg)</label>
                  <input
                    type="text"
                    value={formData.weight}
                    onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                    placeholder="70"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 text-[10px] mb-0.5">Height (cm)</label>
                  <input
                    type="text"
                    value={formData.height}
                    onChange={(e) => setFormData({ ...formData, height: e.target.value })}
                    placeholder="175"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 text-[10px] mb-0.5">SpO2 (%)</label>
                  <input
                    type="text"
                    value={formData.spo2}
                    onChange={(e) => setFormData({ ...formData, spo2: e.target.value })}
                    placeholder="98"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            {/* Complaints & Diagnosis */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Chief Complaints *</label>
                <textarea
                  required
                  rows={3}
                  value={formData.chief_complaint}
                  onChange={(e) => setFormData({ ...formData, chief_complaint: e.target.value })}
                  placeholder="Patient reports acute sore throat, fever for 3 days..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Clinical Diagnosis & Findings</label>
                <textarea
                  rows={3}
                  value={formData.diagnosis}
                  onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                  placeholder="Acute Pharyngitis / Viral Upper Respiratory Tract Infection..."
                  className={inputCls}
                />
              </div>
            </div>

            {/* Prescriptions Builder */}
            <div className="border border-slate-200 dark:border-navy-700 rounded-xl p-4 bg-slate-50/50 dark:bg-[#0E1B33]/30 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Pill className="w-4 h-4 text-[#087F8C] dark:text-[#087F8C]" /> Prescribe Medications (Rx)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">{formData.prescriptions.length} items added</span>
              </div>

              {/* Medicine Item Input Row */}
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 bg-white dark:bg-[#102746] p-3 rounded-lg border border-slate-200 dark:border-navy-700">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Medicine Name</label>
                  <input
                    type="text"
                    value={medItem.medicine_name}
                    onChange={(e) => setMedItem({ ...medItem, medicine_name: e.target.value })}
                    placeholder="e.g. Amoxicillin 500mg"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Dosage</label>
                  <input
                    type="text"
                    value={medItem.dosage}
                    onChange={(e) => setMedItem({ ...medItem, dosage: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Frequency</label>
                  <input
                    type="text"
                    value={medItem.frequency}
                    onChange={(e) => setMedItem({ ...medItem, frequency: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Duration (Days)</label>
                  <input
                    type="number"
                    min="1"
                    value={medItem.duration_days}
                    onChange={(e) => setMedItem({ ...medItem, duration_days: parseInt(e.target.value, 10) || 1 })}
                    className={inputCls}
                  />
                </div>
                <div className="flex items-end">
                  <Button type="button" variant="primary" size="sm" onClick={handleAddMedicine} className="w-full">
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add
                  </Button>
                </div>
              </div>

              {/* Prescribed Items Table */}
              {formData.prescriptions.length > 0 && (
                <table className="w-full text-left text-xs bg-white dark:bg-[#102746] rounded border border-slate-200 dark:border-navy-700 overflow-hidden">
                  <thead className="bg-slate-100 dark:bg-[#0E1B33] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-2 px-3">Medicine</th>
                      <th className="py-2 px-3">Dosage</th>
                      <th className="py-2 px-3">Frequency</th>
                      <th className="py-2 px-3">Duration</th>
                      <th className="py-2 px-3">Qty</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {formData.prescriptions.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">{it.medicine_name}</td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{it.dosage}</td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{it.frequency}</td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{it.duration_days} days</td>
                        <td className="py-2 px-3 font-semibold text-[#087F8C] dark:text-[#087F8C]">{it.quantity}</td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveMedicine(idx)}
                            className="text-rose-500 hover:text-rose-700 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Laboratory Investigation Orders */}
            <div className="border border-slate-200 dark:border-navy-700 rounded-xl p-4 bg-slate-50/50 dark:bg-[#0E1B33]/30 space-y-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block flex items-center gap-1.5">
                <FlaskConical className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Order Diagnostic Laboratory Tests
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {labTests.map((t) => {
                  const selected = formData.lab_test_ids.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleToggleLabTest(t.id)}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-400 dark:border-blue-600 text-blue-900 dark:text-blue-300 shadow-xs'
                          : 'bg-white dark:bg-[#0E1B33]/80 border-slate-200 dark:border-navy-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-0.5">
                        <span className="font-bold text-xs">{t.test_code}</span>
                        <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">Rs. {parseFloat(t.price).toFixed(2)}</span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">{t.test_name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Follow-up Section */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Follow-up Date</label>
                <input
                  type="date"
                  value={formData.follow_up_date}
                  onChange={(e) => setFormData({ ...formData, follow_up_date: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Follow-up / Advice Instructions</label>
                <input
                  type="text"
                  value={formData.follow_up_instructions}
                  onChange={(e) => setFormData({ ...formData, follow_up_instructions: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsNewModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting} disabled={missingPrerequisites.length > 0}>
                Save Consultation & Generate Rx & Bill
              </Button>
            </div>
          </form>
        </Modal>

        {/* 2. Print Prescription Modal */}
        <Modal
          isOpen={!!selectedPrintConsultation}
          onClose={() => setSelectedPrintConsultation(null)}
          title="Prescription Sheet Preview"
          subtitle="Official patient prescription format"
          size="lg"
        >
          {selectedPrintConsultation && (
            <PrintPrescription
              consultation={selectedPrintConsultation}
              onClose={() => setSelectedPrintConsultation(null)}
            />
          )}
        </Modal>
      </div>
    </AppLayout>
  );
}
