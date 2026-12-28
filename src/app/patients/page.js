'use client';
import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Users, UserPlus, Phone, FileText, CreditCard, AlertCircle, Eye, Printer, ShieldAlert, GitMerge, Edit, Trash2, ShieldCheck, Ticket
} from 'lucide-react';
import { AppLayout, useBranchContext } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, SearchInput, EmptyState, LoadingSpinner, SearchableSelect, Pagination, Tabs, formatPKR } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { PrintPatientSlip, PrintVisitReceipt } from '@/components/print/PrintTemplates';
import { PatientReportTemplate, PATIENT_REPORT_TYPES } from '@/components/print/PatientReportTemplate';

const FAMILY_RELATION_OPTIONS = [
  { value: 'father', label: 'Father' },
  { value: 'mother', label: 'Mother' },
  { value: 'husband', label: 'Husband' },
  { value: 'wife', label: 'Wife' },
  { value: 'son', label: 'Son' },
  { value: 'daughter', label: 'Daughter' },
];

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

function PatientsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { branches, activeBranchId, isAllBranches, canViewAll } = useBranchContext();
  const urlSearch = searchParams.get('search') || '';
  const urlTab = searchParams.get('tab') === 'categories' ? 'categories' : 'directory';
  const urlCategory = searchParams.get('category') || 'ALL';
  const urlRegisterBenefit = searchParams.get('registerBenefit') === '1';
  const urlEmployeeId = searchParams.get('employeeId') || '';
  const ALLOWED_CATEGORIES = ['ALL', 'walk_in', 'regular', 'clinic_employee', 'employee_family', 'free_treatment', 'inactive_benefit'];

  const [activeViewTab, setActiveViewTab] = useState(urlTab);
  const [patients, setPatients] = useState([]);
  const [eligibleEmployees, setEligibleEmployees] = useState([]);
  const [employeeDeptFilter, setEmployeeDeptFilter] = useState('ALL');
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(urlSearch);
  const [patientTypeFilter, setPatientTypeFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState(ALLOWED_CATEGORIES.includes(urlCategory) ? urlCategory : 'ALL');
  const [branchFilter, setBranchFilter] = useState(
    !isAllBranches && activeBranchId ? String(activeBranchId) : 'ALL'
  );
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [categoryCounts, setCategoryCounts] = useState({ ALL: 0, walk_in: 0, regular: 0, clinic_employee: 0, employee_family: 0, free_treatment: 0, inactive_benefit: 0 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  useEffect(() => {
    setActiveViewTab(urlTab);
  }, [urlTab]);
  useEffect(() => {
    setSearch(urlSearch);
    setPage(1);
  }, [urlSearch]);
  useEffect(() => {
    if (ALLOWED_CATEGORIES.includes(urlCategory)) {
      setCategoryFilter(urlCategory);
      setPage(1);
    }
  }, [urlCategory]);

  const handleCategoryChange = (nextCategory) => {
    const valid = ALLOWED_CATEGORIES.includes(nextCategory) ? nextCategory : 'ALL';
    setCategoryFilter(valid);
    setPage(1);
    const params = new URLSearchParams();
    if (activeViewTab === 'categories') params.set('tab', 'categories');
    if (search) params.set('search', search);
    if (valid !== 'ALL') params.set('category', valid);
    const qs = params.toString();
    router.replace(qs ? `/patients?${qs}` : '/patients', { scroll: false });
  };

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [editFormData, setEditFormData] = useState({
    patient_name: '', gender: 'Male', dob: '',
    phone: '', cnic: '', email: '', address: '', city: 'Local', blood_group: 'O+',
    guardian_name: '', guardian_phone: '', emergency_contact_name: '',
    emergency_contact_phone: '',
    allergies: '', chronic_conditions: '', notes: '', consent_agreed: true,
    patient_type: 'paid', patient_category: 'regular', benefit_employee_id: '', benefit_relationship: '', eligibility_status: 'active', benefit_notes: '',
  });
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [reportModalPatient, setReportModalPatient] = useState(null);
  const [reportType, setReportType] = useState('consolidated');
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState(null);

  const loadPatientReport = async (pat, type = 'consolidated') => {
    if (!pat?.id) return;
    setReportModalPatient(pat);
    setReportType(type);
    setReportLoading(true);
    setReportError(null);
    try {
      const res = await fetch(`/api/patients/${pat.id}/reports?type=${encodeURIComponent(type)}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setReportData(json.data);
      } else {
        setReportData(null);
        setReportError(json.message || 'Unable to load report for this role.');
      }
    } catch (err) {
      setReportData(null);
      setReportError(err.message);
    } finally {
      setReportLoading(false);
    }
  };
  const [patientDetails, setPatientDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [printCardPatient, setPrintCardPatient] = useState(null);

  const [formData, setFormData] = useState({
    patient_name: '', gender: 'Male', dob: '',
    phone: '', cnic: '', email: '', address: '', city: 'Local', blood_group: 'O+',
    guardian_name: '', guardian_phone: '', emergency_contact_name: '',
    emergency_contact_phone: '',
    allergies: '', chronic_conditions: '', notes: '', consent_agreed: true,
    patient_type: 'paid', patient_category: 'regular', benefit_employee_id: '', benefit_relationship: '', eligibility_status: 'active', benefit_notes: '',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(null);

  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [mergeData, setMergeData] = useState({ primary_patient_id: '', merged_patient_id: '', reason: '' });
  const [mergeError, setMergeError] = useState('');
  const [merging, setMerging] = useState(false);

  // Permanent Deletion State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingPatient, setDeletingPatient] = useState(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Independent Generate Token vs Generate Patient Slip state
  const [tokenTargetPatient, setTokenTargetPatient] = useState(null);
  const [tokenForm, setTokenForm] = useState({ doctor_id: '', department: 'General OPD', priority: 'normal' });
  const [tokenSubmitting, setTokenSubmitting] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [existingTokenConflict, setExistingTokenConflict] = useState(null);
  const [printTokenReceipt, setPrintTokenReceipt] = useState(null);
  const [isTokenReprint, setIsTokenReprint] = useState(false);

  const [printSlipData, setPrintSlipData] = useState(null);
  const [isSlipReprint, setIsSlipReprint] = useState(false);
  const [slipLoadingPatientId, setSlipLoadingPatientId] = useState(null);
  const [actionBannerError, setActionBannerError] = useState('');

  const fetchDoctors = useCallback(async () => {
    try {
      const res = await fetch('/api/doctors');
      if (!res.ok) return;
      const json = await res.json();
      if (json.success) setDoctors(json.data || []);
    } catch {
      // Optional directory when user lacks doctors:view
    }
  }, []);

  const fetchEligibleEmployees = useCallback(async () => {
    try {
      const res = await fetch('/api/patients?eligibleEmployees=1');
      if (!res.ok) return;
      const json = await res.json();
      if (json.success) setEligibleEmployees(json.data?.employees || []);
    } catch {
      // Optional directory only when user has create/edit permission
    }
  }, []);

  useEffect(() => {
    if (urlRegisterBenefit) {
      setFormData((prev) => ({
        ...prev,
        patient_type: 'free',
        patient_category: 'employee_family',
        benefit_employee_id: urlEmployeeId || prev.benefit_employee_id,
        benefit_relationship: prev.benefit_relationship || 'wife',
      }));
      setIsAddModalOpen(true);
    }
  }, [urlRegisterBenefit, urlEmployeeId]);

  const fetchPatients = useCallback(async () => {
    try {
      setLoading(true);
      const catParam = categoryFilter && categoryFilter !== 'ALL' ? `&category=${encodeURIComponent(categoryFilter)}` : '';
      const typeParam = patientTypeFilter && patientTypeFilter !== 'ALL' ? `&patientType=${encodeURIComponent(patientTypeFilter)}` : '';
      const brParam = branchFilter && branchFilter !== 'ALL' ? `&branchId=${encodeURIComponent(branchFilter)}` : '';
      const fromParam = dateFrom ? `&dateFrom=${encodeURIComponent(dateFrom)}` : '';
      const toParam = dateTo ? `&dateTo=${encodeURIComponent(dateTo)}` : '';
      const res = await fetch(`/api/patients?search=${encodeURIComponent(search)}&page=${page}&limit=${limit}${catParam}${typeParam}${brParam}${fromParam}${toParam}`);
      const json = await res.json();
      if (json.success) {
        setPatients(json.data.patients || []);
        if (json.data.categoryCounts) setCategoryCounts(json.data.categoryCounts);
        setTotalPages(json.data.pagination?.totalPages || 1);
        setTotal(json.data.pagination?.total || 0);
      }
    } catch (err) {
      console.error('Error fetching patients:', err);
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, patientTypeFilter, branchFilter, dateFrom, dateTo, page, limit]);

  useEffect(() => { fetchPatients(); }, [fetchPatients]);
  useEffect(() => { fetchEligibleEmployees(); }, [fetchEligibleEmployees]);
  useEffect(() => { fetchDoctors(); }, [fetchDoctors]);

  const handleOpenTokenModal = (patient) => {
    setTokenError('');
    setExistingTokenConflict(null);
    setTokenTargetPatient(patient);
    const defaultDoc = doctors[0];
    setTokenForm({
      doctor_id: defaultDoc ? String(defaultDoc.id) : '',
      department: defaultDoc?.department || 'General OPD',
      priority: 'normal',
    });
  };

  const handleSubmitGenerateToken = async (e) => {
    e.preventDefault();
    if (!tokenTargetPatient) return;
    setTokenError('');
    setExistingTokenConflict(null);
    if (!tokenForm.doctor_id) {
      setTokenError('Please select an attending doctor before generating a token.');
      return;
    }
    setTokenSubmitting(true);
    try {
      const res = await fetch('/api/reception', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: tokenTargetPatient.id,
          doctor_id: parseInt(tokenForm.doctor_id, 10),
          department: tokenForm.department || 'General OPD',
          priority: tokenForm.priority || 'normal',
        }),
      });
      const json = await res.json();
      if (res.status === 409 && json?.errors?.existingQueue) {
        setExistingTokenConflict(json.errors.existingQueue);
        setTokenError(json.message || 'An active token already exists for this visit today.');
        return;
      }
      if (!res.ok || !json.success) {
        setTokenError(json.message || 'Failed to generate queue token.');
        return;
      }
      setTokenTargetPatient(null);
      setIsTokenReprint(false);
      setPrintTokenReceipt(json.data.receipt);
    } catch (err) {
      setTokenError('Network error generating token: ' + err.message);
    } finally {
      setTokenSubmitting(false);
    }
  };

  const handleGeneratePatientSlip = async (patient, mode = 'generate') => {
    setActionBannerError('');
    setSlipLoadingPatientId(patient.id);
    try {
      const url = mode === 'reprint' ? `/api/patients/${patient.id}?slip=1` : `/api/patients/${patient.id}`;
      const res = await fetch(
        url,
        mode === 'reprint'
          ? { method: 'GET' }
          : {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'generate_slip', mode }),
            }
      );
      const json = await res.json();
      if (!res.ok || !json.success || !json.data?.slip) {
        setActionBannerError(json.message || 'Failed to generate patient clinical slip.');
        return;
      }
      setIsSlipReprint(mode === 'reprint' || !json.data.createdNewVisit);
      setPrintSlipData(json.data.slip);
    } catch (err) {
      setActionBannerError('Error preparing patient clinical slip: ' + err.message);
    } finally {
      setSlipLoadingPatientId(null);
    }
  };

  const handleOpenDetails = async (patient) => {
    setSelectedPatient(patient);
    setLoadingDetails(true);
    try {
      const res = await fetch(`/api/patients/${patient.id}`);
      const json = await res.json();
      if (json.success) setPatientDetails(json.data);
    } catch (err) {
      console.error('Error fetching patient details:', err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const resetForm = () => {
    setEmployeeDeptFilter('ALL');
    setFormData({
      patient_name: '', gender: 'Male', dob: '',
      phone: '', cnic: '', email: '', address: '', city: 'Local', blood_group: 'O+',
      guardian_name: '', guardian_phone: '', emergency_contact_name: '',
      emergency_contact_phone: '',
      allergies: '', chronic_conditions: '', notes: '', consent_agreed: true,
      patient_type: 'paid', patient_category: 'regular', benefit_employee_id: '', benefit_relationship: '', eligibility_status: 'active', benefit_notes: '',
    });
  };

  const buildPatientPayload = (data) => {
    const isBenefit = data.patient_category === 'clinic_employee' || data.patient_category === 'employee_family';
    return {
      ...data,
      dob: data.dob ? data.dob : null,
      patient_type: isBenefit ? 'free' : (data.patient_type || 'paid'),
      benefit_employee_id: !isBenefit || !data.benefit_employee_id ? null : parseInt(data.benefit_employee_id, 10),
      benefit_relationship: data.patient_category === 'clinic_employee'
        ? 'self'
        : data.patient_category === 'employee_family'
        ? (data.benefit_relationship || null)
        : null,
    };
  };

  const handleCreatePatient = async (allowDuplicate = false) => {
    setFormError('');
    setDuplicateWarning(null);
    if (!String(formData.patient_name || '').trim() || String(formData.patient_name || '').trim().length < 2) {
      setFormError('Patient Name must be at least 2 characters.');
      return;
    }
    const isBenefit = formData.patient_category === 'clinic_employee' || formData.patient_category === 'employee_family';
    if (formData.patient_type === 'free' && !isBenefit) {
      setFormError('Free patient type requires selecting Employee (Free) or Employee Family Member (Free) linked to an active employee.');
      return;
    }
    if (isBenefit && !formData.benefit_employee_id) {
      setFormError('Please select an Active Employee for employee or family free-treatment eligibility.');
      return;
    }
    if (formData.patient_category === 'employee_family' && !formData.benefit_relationship) {
      setFormError('Please select the immediate family relationship (Father, Mother, Husband, Wife, Son, or Daughter).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...buildPatientPayload(formData), allow_duplicate: allowDuplicate }),
      });
      const json = await res.json();
      if (res.status === 409) { setDuplicateWarning(json.message); return; }
      if (!res.ok || !json.success) { setFormError(json.message || 'Failed to register patient'); return; }
      setIsAddModalOpen(false);
      resetForm();
      fetchPatients();
    } catch (err) {
      setFormError('Submission error: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMergeSubmit = async (e) => {
    e.preventDefault();
    setMergeError('');
    setMerging(true);
    try {
      const res = await fetch('/api/patients/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mergeData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || data.error || 'Failed to merge patient');
      setIsMergeModalOpen(false);
      setMergeData({ primary_patient_id: '', merged_patient_id: '', reason: '' });
      fetchPatients();
    } catch (err) {
      setMergeError(err.message);
    } finally {
      setMerging(false);
    }
  };


  const handleOpenEdit = async (patient) => {
    setEditingPatient(patient);
    setFormError('');
    try {
      const res = await fetch(`/api/patients/${patient.id}`);
      const json = await res.json();
      const p = json.data?.patient || patient;
      const ben = json.data?.benefit || p.benefit || {};
      setEditFormData({
        patient_name: `${p.first_name || ''} ${p.last_name || ''}`.trim(),
        gender: p.gender || 'Male',
        dob: p.dob ? String(p.dob).slice(0, 10) : '',
        phone: p.phone || '',
        cnic: p.cnic || '',
        email: p.email || '',
        address: p.address || '',
        city: p.city || 'Local',
        blood_group: p.blood_group || 'O+',
        guardian_name: p.guardian_name || '',
        guardian_phone: p.guardian_phone || '',
        emergency_contact_name: p.emergency_contact_name || '',
        emergency_contact_phone: p.emergency_contact_phone || '',
        allergies: p.allergies || '',
        chronic_conditions: p.chronic_conditions || '',
        notes: p.notes || '',
        consent_agreed: true,
        patient_type: ben.isEligible ? 'free' : (p.patient_type || 'paid'),
        patient_category: ben.hasBenefitRecord ? (ben.beneficiary_type || 'regular') : (p.patient_category === 'walk_in' ? 'walk_in' : 'regular'),
        benefit_employee_id: ben.employee_id ? String(ben.employee_id) : '',
        benefit_relationship: ben.relationship && ben.relationship !== 'self' ? ben.relationship : '',
        eligibility_status: ben.eligibility_status || 'active',
        benefit_notes: ben.notes || '',
      });
      setIsEditModalOpen(true);
    } catch (err) {
      console.error('Error fetching patient for edit:', err);
    }
  };

  const handleUpdatePatient = async (e) => {
    e.preventDefault();
    if (!editingPatient) return;
    setFormError('');
    if (!String(editFormData.patient_name || '').trim() || String(editFormData.patient_name || '').trim().length < 2) {
      setFormError('Patient Name must be at least 2 characters.');
      return;
    }
    const isBenefit = editFormData.patient_category === 'clinic_employee' || editFormData.patient_category === 'employee_family';
    if (editFormData.patient_type === 'free' && !isBenefit) {
      setFormError('Free patient type requires selecting Employee (Free) or Employee Family Member (Free) linked to an active employee.');
      return;
    }
    if (isBenefit && !editFormData.benefit_employee_id) {
      setFormError('Please select an Active Employee for employee or family free-treatment eligibility.');
      return;
    }
    if (editFormData.patient_category === 'employee_family' && !editFormData.benefit_relationship) {
      setFormError('Please select the immediate family relationship (Father, Mother, Husband, Wife, Son, or Daughter).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/patients/${editingPatient.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPatientPayload(editFormData)),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json.message || 'Failed to update patient profile');
        return;
      }
      setIsEditModalOpen(false);
      setEditingPatient(null);
      fetchPatients();
    } catch (err) {
      setFormError('Update error: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDelete = (p) => {
    setDeletingPatient(p);
    setDeleteError('');
    setIsDeleteModalOpen(true);
  };

  const handleConfirmPermanentDelete = async () => {
    if (!deletingPatient) return;
    setDeleteError('');
    setDeleteSubmitting(true);
    try {
      const res = await fetch(`/api/patients/${deletingPatient.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.message || 'Failed to permanently delete patient');
      } else {
        setIsDeleteModalOpen(false);
        setDeletingPatient(null);
        fetchPatients();
      }
    } catch (err) {
      setDeleteError('Network error: ' + err.message);
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const setF = (key, val) => setFormData(prev => ({ ...prev, [key]: val }));
  const setEF = (key, val) => setEditFormData(prev => ({ ...prev, [key]: val }));

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Patient Master Index & Registry"
          subtitle="Demographics, Medical Record Numbers (MRN), patient categories, and free-treatment eligibility"
          breadcrumb={['Clinic Operations', activeViewTab === 'categories' ? 'Patient Category' : 'Patients']}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="outline" onClick={() => setIsMergeModalOpen(true)}>
                <GitMerge className="w-4 h-4 mr-1.5" /> Merge Duplicate
              </Button>
              <Button variant="primary" onClick={() => setIsAddModalOpen(true)}>
                <UserPlus className="w-4 h-4 mr-1.5" /> Add Patient
              </Button>
            </div>
          }
        />

        {activeViewTab === 'categories' && (
          <Card title="Patient Categories & Free-Treatment Classifications" subtitle="Overview of active patient categories and benefit rules">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                { key: 'walk_in', title: 'Walk-in', desc: 'Standard paid walk-in consultation patients.', type: 'Paid', count: categoryCounts.walk_in || 0 },
                { key: 'regular', title: 'Regular Patient', desc: 'Registered patients under standard clinic billing.', type: 'Paid', count: categoryCounts.regular || 0 },
                { key: 'clinic_employee', title: 'Employee (Free)', desc: 'Active Factory, Clinic & Dispensary employees eligible for 100% free treatment.', type: 'Free', count: categoryCounts.clinic_employee || 0 },
                { key: 'employee_family', title: 'Employee Family Member (Free)', desc: 'Verified immediate family (Father, Mother, Husband, Wife, Son, Daughter).', type: 'Free', count: categoryCounts.employee_family || 0 },
              ].map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => handleCategoryChange(cat.key)}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    categoryFilter === cat.key
                      ? 'border-[#087F8C] bg-teal-50/70 dark:bg-teal-950/30'
                      : 'border-slate-200 dark:border-navy-700 bg-slate-50/50 dark:bg-[#0E1B33] hover:border-[#087F8C]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-bold text-[#102746] dark:text-white">{cat.title}</span>
                    <Badge variant={cat.type === 'Free' ? 'success' : 'neutral'}>{cat.type}</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">{cat.desc}</p>
                  <span className="font-mono font-bold text-[#087F8C]">{cat.count} patient{cat.count === 1 ? '' : 's'}</span>
                </button>
              ))}
            </div>
          </Card>
        )}

        <Tabs
          tabs={[
            { id: 'ALL', label: 'All Patients', badge: categoryCounts.ALL },
            { id: 'free_treatment', label: 'Free-Treatment Eligible', badge: categoryCounts.free_treatment },
            { id: 'clinic_employee', label: 'Employee (Free)', badge: categoryCounts.clinic_employee },
            { id: 'employee_family', label: 'Employee Family', badge: categoryCounts.employee_family },
            { id: 'walk_in', label: 'Walk-in', badge: categoryCounts.walk_in },
            { id: 'regular', label: 'Regular Patients', badge: categoryCounts.regular },
            { id: 'inactive_benefit', label: 'Inactive / Revoked Benefits', badge: categoryCounts.inactive_benefit },
          ]}
          activeTab={categoryFilter}
          onChange={handleCategoryChange}
        />

        {/* Search + Filter Bar */}
        {actionBannerError && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionBannerError}</span>
            </div>
            <button type="button" onClick={() => setActionBannerError('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
          <SearchInput
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by MRN, Name, Phone, or CNIC..."
            className="flex-1 w-full"
          />
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            {canViewAll && branches.length > 1 && (
              <select
                value={branchFilter}
                onChange={(e) => { setBranchFilter(e.target.value); setPage(1); }}
                className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
                aria-label="Filter by registration branch"
              >
                <option value="ALL">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}
            <select
              value={patientTypeFilter}
              onChange={(e) => { setPatientTypeFilter(e.target.value); setPage(1); }}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Filter by patient type"
            >
              <option value="ALL">All Types (Paid &amp; Free)</option>
              <option value="paid">Paid</option>
              <option value="free">Free</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Filter by patient category"
            >
              <option value="ALL">All Categories</option>
              <option value="walk_in">Walk-in</option>
              <option value="regular">Regular Patient</option>
              <option value="clinic_employee">Employee (Free)</option>
              <option value="employee_family">Employee Family Member (Free)</option>
              <option value="free_treatment">Free-Treatment Eligible</option>
              <option value="inactive_benefit">Inactive or Revoked Benefits</option>
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Date From"
              title="Date From"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Date To"
              title="Date To"
            />
            <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">
              {total} record{total !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {/* Table */}
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-[#0E1B33]/60">
                  <th className="px-3.5 py-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap min-w-[132px]">MRN</th>
                  <th className="px-3.5 py-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap min-w-[170px]">Patient Name</th>
                  <th className="px-3.5 py-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap min-w-[215px]">Category / Benefit</th>
                  <th className="px-3.5 py-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap min-w-[100px]">Gender / DOB</th>
                  <th className="px-3.5 py-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap min-w-[125px]">Contact</th>
                  <th className="px-3.5 py-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap min-w-[90px]">Blood</th>
                  <th className="px-3.5 py-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap min-w-[110px]">Allergies</th>
                  <th className="px-3.5 py-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr><td colSpan="8" className="py-16 text-center"><LoadingSpinner size="lg" className="mx-auto" /></td></tr>
                ) : patients.length === 0 ? (
                  <tr><td colSpan="8">
                    <EmptyState icon={Users} title="No patients registered" description='Click "Add Patient" to register your first patient.' />
                  </td></tr>
                ) : patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-3.5 py-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] text-xs whitespace-nowrap">{p.mrn}</td>
                    <td className="px-3.5 py-3">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 block whitespace-nowrap">{p.first_name} {p.last_name}</span>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        {p.registration_branch_name && (
                          <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {p.registration_branch_name}
                          </span>
                        )}
                        {p.cnic && <span className="text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap">CNIC: {p.cnic}</span>}
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      {p.benefit?.hasBenefitRecord ? (
                        <div className="space-y-1">
                          <Badge
                            className="whitespace-nowrap"
                            variant={
                              p.benefit_eligible
                                ? 'success'
                                : p.benefit?.needs_verification
                                ? 'warning'
                                : 'danger'
                            }
                          >
                            <ShieldCheck className="w-3 h-3 mr-1 inline shrink-0" />
                            {p.benefit.benefit_badge}
                          </Badge>
                          <div className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug">
                            <span className="font-semibold text-teal-800 dark:text-teal-300 block whitespace-nowrap">
                              {p.benefit_employee_name} ({p.benefit_employee_code})
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 block whitespace-nowrap">
                              Relation: <strong>{p.benefit_relationship_label}</strong> • Emp: <strong className="capitalize">{p.benefit.employee_status}</strong> • Benefit: <strong className="capitalize">{p.benefit_eligibility_status?.replace('_', ' ')}</strong>
                            </span>
                          </div>
                        </div>
                      ) : (
                        <Badge className="whitespace-nowrap" variant="neutral">
                          {p.patient_category === 'walk_in' ? 'Walk-in' : 'Regular Patient'}
                        </Badge>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      <span className="font-medium">{p.gender}</span>
                      <span className="text-slate-400 dark:text-slate-500 block text-[11px]">{p.dob || '—'}</span>
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1 text-xs text-slate-700 dark:text-slate-300">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" /><span>{p.phone}</span>
                      </div>
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap"><Badge variant="primary">{p.blood_group || 'N/A'}</Badge></td>
                    <td className="px-3.5 py-3">
                      {p.allergies ? (
                        <span className="text-rose-600 dark:text-rose-400 font-medium text-xs flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 shrink-0" />{p.allergies}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs whitespace-nowrap">None</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button
                          variant="primary"
                          size="xs"
                          onClick={() => handleOpenTokenModal(p)}
                          title="Generate Queue Token (independent from clinical slip)"
                        >
                          <Ticket className="w-3 h-3 mr-0.5" /> Token
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          loading={slipLoadingPatientId === p.id}
                          onClick={() => handleGeneratePatientSlip(p, 'generate')}
                          title="Generate Clinical Patient Slip (no queue token created)"
                        >
                          <FileText className="w-3 h-3 mr-0.5 text-[#1E2460] dark:text-[#087F8C]" /> Slip
                        </Button>
                        <Button variant="outline" size="xs" onClick={() => handleOpenDetails(p)} title="View clinical chart">
                          <Eye className="w-3 h-3 mr-0.5" /> View
                        </Button>
                        <Button variant="outline" size="xs" onClick={() => handleOpenEdit(p)} title="Edit patient profile">
                          <Edit className="w-3 h-3 mr-0.5" /> Edit
                        </Button>
                        <Button variant="ghost" size="xs" onClick={() => setPrintCardPatient(p)} title="Print Patient Card" className="px-1.5">
                          <Printer className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="xs" onClick={() => handleOpenDelete(p)} title="Delete Patient Record" className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-1.5">
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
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
            onLimitChange={(l) => { setLimit(l); setPage(1); }}
            limits={[10, 25, 50, 100]}
          />
        </Card>

        {/* Register Patient Modal */}
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => { setIsAddModalOpen(false); resetForm(); setFormError(''); setDuplicateWarning(null); }}
          title="Register New Patient"
          size="lg"
          footer={
            <>
              <Button variant="outline" onClick={() => { setIsAddModalOpen(false); resetForm(); }}>Cancel</Button>
              <Button variant="primary" loading={submitting} onClick={() => handleCreatePatient(false)}>Save & Generate MRN</Button>
            </>
          }
        >
          {formError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /><span>{formError}</span>
            </div>
          )}
          {duplicateWarning && (
            <div className="mb-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 text-amber-900 dark:text-amber-300 text-xs space-y-3">
              <div className="flex items-center gap-2 font-bold"><AlertCircle className="w-4 h-4 text-amber-600" /> Potential Duplicate Detected</div>
              <p>{duplicateWarning}</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setDuplicateWarning(null)}>Cancel</Button>
                <Button variant="primary" size="sm" onClick={() => handleCreatePatient(true)}>Proceed (Different Person)</Button>
              </div>
            </div>
          )}
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2"><label className={labelCls}>Patient Name <span className="text-rose-500">*</span></label><input type="text" required value={formData.patient_name} onChange={(e) => setF('patient_name', e.target.value)} className={inputCls} placeholder="Full Patient Name" /></div>
              <div><label className={labelCls}>Gender <span className="text-rose-500">*</span></label>
                <select value={formData.gender} onChange={(e) => setF('gender', e.target.value)} className={inputCls}>
                  <option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className={labelCls}>Date of Birth</label><input type="date" value={formData.dob} onChange={(e) => setF('dob', e.target.value)} className={inputCls} /></div>
              <div><label className={labelCls}>Phone <span className="text-rose-500">*</span></label><input type="text" required value={formData.phone} onChange={(e) => setF('phone', e.target.value)} className={inputCls} placeholder="0300-1234567" /></div>
              <div><label className={labelCls}>CNIC / National ID</label><input type="text" value={formData.cnic} onChange={(e) => setF('cnic', e.target.value)} className={inputCls} placeholder="42101-1234567-1" /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className={labelCls}>Blood Group</label>
                <select value={formData.blood_group} onChange={(e) => setF('blood_group', e.target.value)} className={inputCls}>
                  {['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div><label className={labelCls}>Email</label><input type="email" value={formData.email} onChange={(e) => setF('email', e.target.value)} className={inputCls} placeholder="patient@example.com" /></div>
              <div>
                <label className={labelCls}>Patient Type</label>
                <select
                  value={formData.patient_type}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setFormData((prev) => {
                      const nextCat = nextType === 'free'
                        ? (prev.patient_category === 'clinic_employee' || prev.patient_category === 'employee_family' ? prev.patient_category : 'clinic_employee')
                        : (prev.patient_category === 'walk_in' ? 'walk_in' : 'regular');
                      return {
                        ...prev,
                        patient_type: nextType,
                        patient_category: nextCat,
                        benefit_employee_id: nextType === 'paid' ? '' : prev.benefit_employee_id,
                        benefit_relationship: nextCat === 'employee_family' ? (prev.benefit_relationship || 'wife') : '',
                      };
                    });
                  }}
                  className={inputCls}
                >
                  <option value="paid">Paid (Default)</option>
                  <option value="free">Free (Authorized Employee / Family)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={labelCls}>Emergency Contact</label><input type="text" value={formData.emergency_contact_name} onChange={(e) => setF('emergency_contact_name', e.target.value)} className={inputCls} placeholder="Name & Contact" /></div>
              <div><label className={labelCls}>Guardian (for minors)</label><input type="text" value={formData.guardian_name} onChange={(e) => setF('guardian_name', e.target.value)} className={inputCls} placeholder="Parent or Guardian" /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Known Drug / Food Allergies</label>
                <input type="text" value={formData.allergies} onChange={(e) => setF('allergies', e.target.value)} className={inputCls} placeholder="Optional (e.g. Penicillin, Sulfa)" />
              </div>
              <div><label className={labelCls}>Chronic Conditions</label><input type="text" value={formData.chronic_conditions} onChange={(e) => setF('chronic_conditions', e.target.value)} className={inputCls} placeholder="Optional (e.g. Hypertension, Diabetes)" /></div>
            </div>

            {/* Patient Category & Employee Free-Treatment Benefit */}
            <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/80 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-teal-900 dark:text-teal-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#087F8C]" /> Patient Category &amp; Free-Treatment Eligibility
                </span>
                <span className="text-[10px] text-teal-700 dark:text-teal-400 font-medium">Server-verified benefit</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Patient Category</label>
                  <select
                    value={formData.patient_category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      const isFreeCat = nextCat === 'clinic_employee' || nextCat === 'employee_family';
                      setFormData((prev) => ({
                        ...prev,
                        patient_type: isFreeCat ? 'free' : 'paid',
                        patient_category: nextCat,
                        benefit_employee_id: isFreeCat ? prev.benefit_employee_id : '',
                        benefit_relationship: nextCat === 'employee_family' ? (prev.benefit_relationship || 'wife') : '',
                      }));
                    }}
                    className={inputCls}
                  >
                    <option value="walk_in">Walk-in</option>
                    <option value="regular">Regular Patient</option>
                    <option value="clinic_employee">Employee (Free)</option>
                    <option value="employee_family">Employee Family Member (Free)</option>
                  </select>
                </div>

                {(formData.patient_category === 'clinic_employee' || formData.patient_category === 'employee_family') && (
                  <div>
                    <label className={labelCls}>Employee Classification</label>
                    <select
                      value={employeeDeptFilter}
                      onChange={(e) => setEmployeeDeptFilter(e.target.value)}
                      className={inputCls}
                    >
                      <option value="ALL">All Departments (Factory, Clinic, etc.)</option>
                      {Array.from(new Set(['Factory', 'Clinic', ...eligibleEmployees.map((emp) => emp.department).filter(Boolean)])).map((dept) => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                  </div>
                )}

                {(formData.patient_category === 'clinic_employee' || formData.patient_category === 'employee_family') && (
                  <div>
                    <label className={labelCls}>Active Employee <span className="text-rose-500">*</span></label>
                    <SearchableSelect
                      value={formData.benefit_employee_id}
                      onChange={(e) => setF('benefit_employee_id', e.target.value)}
                      placeholder="-- Select Employee --"
                      searchPlaceholder="Search employee name or code"
                    >
                      <option value="">-- Select Employee --</option>
                      {eligibleEmployees
                        .filter((emp) => employeeDeptFilter === 'ALL' || String(emp.department || '').toLowerCase() === employeeDeptFilter.toLowerCase())
                        .map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.first_name} {emp.last_name} ({emp.employee_code} • {emp.department})
                          </option>
                        ))}
                    </SearchableSelect>
                  </div>
                )}

                {formData.patient_category === 'employee_family' && (
                  <div>
                    <label className={labelCls}>Family Relationship <span className="text-rose-500">*</span></label>
                    <select
                      value={formData.benefit_relationship}
                      onChange={(e) => setF('benefit_relationship', e.target.value)}
                      className={inputCls}
                    >
                      <option value="">-- Select Relationship --</option>
                      {FAMILY_RELATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              {formData.patient_category !== 'regular' && eligibleEmployees.length === 0 && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                  No active employees found in HR. Onboard an active employee in the HR &amp; Payroll module first before linking free-treatment eligibility.
                </p>
              )}
            </div>
          </div>
        </Modal>

        {/* Patient Detail Modal */}
        <Modal
          isOpen={!!selectedPatient}
          onClose={() => { setSelectedPatient(null); setPatientDetails(null); }}
          title={selectedPatient ? `${selectedPatient.first_name} ${selectedPatient.last_name} (${selectedPatient.mrn})` : ''}
          size="lg"
        >
          {loadingDetails ? (
            <div className="py-12 flex flex-col items-center gap-3"><LoadingSpinner size="lg" /><p className="text-sm text-slate-500">Loading clinical record...</p></div>
          ) : patientDetails ? (
            <div className="space-y-6 text-sm">
              <div className="flex flex-wrap items-center justify-end gap-2 pb-2 border-b border-slate-200 dark:border-navy-700">
                <Button variant="primary" size="sm" onClick={() => { const target = selectedPatient; setSelectedPatient(null); handleOpenTokenModal(target); }}>
                  <Ticket className="w-3.5 h-3.5 mr-1" /> Generate Token
                </Button>
                <Button variant="outline" size="sm" onClick={() => { const target = selectedPatient; setSelectedPatient(null); handleGeneratePatientSlip(target, 'generate'); }}>
                  <FileText className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Generate Patient Slip
                </Button>
                <Button variant="outline" size="sm" onClick={() => { const target = selectedPatient; setSelectedPatient(null); loadPatientReport(target, 'consolidated'); }}>
                  <Printer className="w-3.5 h-3.5 mr-1 text-[#102746] dark:text-teal-300" /> Patient Reports (A4)
                </Button>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-[#0E1B33] rounded-xl border border-slate-200 dark:border-navy-700 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div><span className="text-slate-400 dark:text-slate-500 block text-xs">MRN</span><span className="font-bold text-slate-900 dark:text-slate-100">{patientDetails.patient?.mrn}</span></div>
                <div><span className="text-slate-400 dark:text-slate-500 block text-xs">Phone</span><span className="font-semibold text-slate-800 dark:text-slate-200">{patientDetails.patient?.phone}</span></div>
                <div><span className="text-slate-400 dark:text-slate-500 block text-xs">Blood Group</span><Badge variant="primary">{patientDetails.patient?.blood_group || 'N/A'}</Badge></div>
                <div><span className="text-slate-400 dark:text-slate-500 block text-xs">Allergies</span><span className="font-bold text-rose-600 dark:text-rose-400">{patientDetails.patient?.allergies || 'None'}</span></div>
              </div>
              {/* Employee Healthcare Benefit Section */}
              <div className={`p-4 rounded-xl border text-xs space-y-3 ${
                patientDetails.benefit?.isEligible
                  ? 'bg-teal-50/80 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800 text-teal-950 dark:text-teal-100'
                  : patientDetails.benefit?.hasBenefitRecord
                  ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200'
                  : 'bg-slate-50 dark:bg-[#0E1B33] border-slate-200 dark:border-navy-700 text-slate-700 dark:text-slate-300'
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#087F8C] shrink-0" />
                    Employee Healthcare Benefit
                  </h4>
                  <div className="flex items-center gap-2">
                    <Badge variant={patientDetails.benefit?.isEligible ? 'success' : patientDetails.benefit?.hasBenefitRecord ? 'warning' : 'neutral'}>
                      {patientDetails.benefit?.hasBenefitRecord ? patientDetails.benefit.benefit_badge : 'Regular Patient'}
                    </Badge>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        const pat = selectedPatient;
                        setSelectedPatient(null);
                        handleOpenEdit(pat);
                      }}
                    >
                      <Edit className="w-3 h-3 mr-1" /> Manage Benefit
                    </Button>
                  </div>
                </div>

                {patientDetails.benefit?.hasBenefitRecord ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-slate-200/70 dark:border-navy-700/70">
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Linked Employee</span>
                      <span className="font-bold">{patientDetails.benefit.employee_name || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Employee Code</span>
                      <span className="font-mono font-bold">{patientDetails.benefit.employee_code || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Family Relationship</span>
                      <span className="font-semibold">{patientDetails.benefit.relationship_label || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Employment Status</span>
                      <span className="font-semibold capitalize">{patientDetails.benefit.employee_status?.replace('_', ' ') || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Eligibility Status</span>
                      <span className="font-bold capitalize">{patientDetails.benefit.effective_status?.replace('_', ' ') || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Benefit Activation Date</span>
                      <span className="font-mono">{patientDetails.benefit.activation_date || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Verification Details</span>
                      <span>
                        {patientDetails.benefit.verified_at
                          ? `${patientDetails.benefit.verified_by_name || 'Verified Staff'} (${new Date(patientDetails.benefit.verified_at).toLocaleDateString()})`
                          : 'Pending Verification'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Treatment Coverage</span>
                      <span className="font-semibold">{patientDetails.benefit.treatment_coverage}</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Registered as a <strong>Regular Patient</strong> under standard clinic billing. Use <strong>Manage Benefit</strong> above to link to an active clinic employee if eligible.
                  </p>
                )}
              </div>
              {/* Visits */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#087F8C]" /> Consultation Visits ({patientDetails.visits?.length || 0})
                </h4>
                {patientDetails.visits?.length > 0 ? (
                  <div className="space-y-2">
                    {patientDetails.visits.map((v) => (
                      <div key={v.id} className="p-3 bg-white dark:bg-[#0E1B33] border border-slate-200 dark:border-navy-700 rounded-lg">
                        <div className="flex justify-between items-start mb-1">
                          <span className="font-bold text-slate-900 dark:text-slate-100">{v.doctor_name} <span className="text-slate-400 dark:text-slate-500 font-normal">({v.specialty})</span></span>
                          <span className="text-slate-500 font-mono text-xs">{v.visit_date}</span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 text-xs"><strong>Complaint:</strong> {v.chief_complaint}</p>
                        {v.diagnosis && <p className="text-teal-700 dark:text-[#087F8C] font-medium text-xs"><strong>Diagnosis:</strong> {v.diagnosis}</p>}
                      </div>
                    ))}
                  </div>
                ) : <p className="text-slate-400 dark:text-slate-500 italic text-sm">No consultation visits recorded yet.</p>}
              </div>
              {/* Prescriptions */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-blue-600" /> Prescriptions ({patientDetails.prescriptions?.length || 0})
                </h4>
                {patientDetails.prescriptions?.length > 0 ? (
                  <div className="space-y-1.5">
                    {patientDetails.prescriptions.map((rx) => (
                      <div key={rx.id} className="p-2.5 bg-slate-50 dark:bg-[#0E1B33] border border-slate-200 dark:border-navy-700 rounded flex justify-between items-center">
                        <div><span className="font-bold text-slate-800 dark:text-slate-200">{rx.prescription_number}</span> <span className="text-slate-500 dark:text-slate-400">Dr. {rx.doctor_name}</span></div>
                        <Badge variant={rx.status === 'dispensed' ? 'success' : 'warning'}>{rx.status}</Badge>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-slate-400 dark:text-slate-500 italic text-sm">No prescriptions issued yet.</p>}
              </div>
              {/* Invoices */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-600" /> Invoices ({patientDetails.invoices?.length || 0})
                </h4>
                {patientDetails.invoices?.length > 0 ? (
                  <div className="space-y-1.5">
                    {patientDetails.invoices.map((inv) => (
                      <div key={inv.id} className="p-2.5 bg-slate-50 dark:bg-[#0E1B33] border border-slate-200 dark:border-navy-700 rounded flex justify-between items-center">
                        <div>
                          <span className="font-bold text-slate-800 dark:text-slate-200">{inv.invoice_number}</span>{' '}
                          <span className="text-slate-500 dark:text-slate-400 uppercase text-xs">({inv.invoice_type})</span>
                          {inv.benefit_type === 'employee_free_treatment' && (
                            <span className="ml-2 text-[10px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 px-1.5 py-0.5 rounded">
                              Free Treatment (Orig: Rs. {parseFloat(inv.subtotal || 0).toFixed(2)})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-900 dark:text-slate-100">Rs. {parseFloat(inv.grand_total || 0).toFixed(2)}</span>
                          <Badge variant={inv.payment_status === 'paid' ? 'success' : 'danger'}>
                            {inv.benefit_type === 'employee_free_treatment' ? 'benefit waived' : inv.payment_status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-slate-400 dark:text-slate-500 italic text-sm">No billing records yet.</p>}
              </div>
            </div>
          ) : null}
        </Modal>

        {/* Print Card Modal */}
        <Modal isOpen={!!printCardPatient} onClose={() => setPrintCardPatient(null)} title="Patient ID Card" size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setPrintCardPatient(null)}>Close</Button>
              <Button variant="primary" onClick={() => window.print()}><Printer className="w-3.5 h-3.5" /> Print Card</Button>
            </>
          }
        >
          {printCardPatient && (
            <div className="p-6 bg-gradient-to-tr from-slate-900 to-slate-800 text-white rounded-xl shadow-lg border border-slate-700 print-card">
              <div className="flex justify-between items-start border-b border-slate-700 pb-3 mb-3">
                <div>
                  <h3 className="font-bold text-sm tracking-wide text-[#087F8C]">DISPENSARY ERP</h3>
                  <p className="text-[10px] text-slate-400">Official Patient Clinical Card</p>
                </div>
                <span className="text-xs font-mono font-bold bg-[#087F8C]/20 text-teal-300 px-2 py-0.5 rounded border border-[#087F8C]/30">{printCardPatient.mrn}</span>
              </div>
              <div className="space-y-1.5 text-xs">
                <div><span className="text-slate-400 text-[10px] block">Full Name</span><span className="text-base font-bold text-white">{printCardPatient.first_name} {printCardPatient.last_name}</span></div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div><span className="text-slate-400 block text-[10px]">Gender / DOB</span><span>{printCardPatient.gender} • {printCardPatient.dob}</span></div>
                  <div><span className="text-slate-400 block text-[10px]">Blood Group</span><span className="font-bold text-teal-300">{printCardPatient.blood_group || 'N/A'}</span></div>
                </div>
                <div className="pt-2 border-t border-slate-700/80 flex justify-between text-[10px] text-slate-400">
                  <span>Emergency: {printCardPatient.phone}</span>
                  <span>Dispensary ERP OPD</span>
                </div>
              </div>
            </div>
          )}
        </Modal>

        {/* 3. Patient Duplicate Merge Modal */}
        <Modal
          isOpen={isMergeModalOpen}
          onClose={() => setIsMergeModalOpen(false)}
          title="Safe Patient Record Merge Review"
          subtitle="Consolidate duplicate patient records while preserving complete clinical, lab, prescription, and billing histories"
          size="md"
        >
          {mergeError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{mergeError}</span>
            </div>
          )}

          <form onSubmit={handleMergeSubmit} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Target Primary Patient (Record to Keep) *</label>
              <SearchableSelect
                required
                value={mergeData.primary_patient_id}
                onChange={(e) => setMergeData({ ...mergeData, primary_patient_id: e.target.value })}
                placeholder="-- Choose Primary Patient --"
                searchPlaceholder="Search patients by name, MRN, phone..."
              >
                <option value="">-- Choose Primary Patient --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn} - {p.phone})</option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label className={labelCls}>Duplicate Patient (Record to Merge & Deactivate) *</label>
              <SearchableSelect
                required
                value={mergeData.merged_patient_id}
                onChange={(e) => setMergeData({ ...mergeData, merged_patient_id: e.target.value })}
                placeholder="-- Choose Duplicate Patient --"
                searchPlaceholder="Search duplicate patient by name, MRN, phone..."
              >
                <option value="">-- Choose Duplicate Patient --</option>
                {patients
                  .filter((p) => String(p.id) !== String(mergeData.primary_patient_id))
                  .map((p) => (
                    <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn} - {p.phone})</option>
                  ))}
              </SearchableSelect>
            </div>

            <div>
              <label className={labelCls}>Reason for Merge & Clinical Justification *</label>
              <textarea
                required
                rows={3}
                value={mergeData.reason}
                onChange={(e) => setMergeData({ ...mergeData, reason: e.target.value })}
                placeholder="e.g., Duplicate record created during walk-in visit with misspelled last name."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm"
              />
            </div>

            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-[11px] text-amber-800 dark:text-amber-300">
              ⚠️ <strong>Safe Merge Guarantee:</strong> All appointments, consultations, prescriptions, lab orders, and financial invoices from the duplicate patient will be transferred to the primary patient. The duplicate record will be archived.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-navy-700">
              <Button variant="outline" type="button" onClick={() => setIsMergeModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={merging}>
                {merging ? 'Merging Records...' : 'Confirm & Execute Merge'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Edit Patient Modal */}
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => { setIsEditModalOpen(false); setEditingPatient(null); setFormError(''); }}
          title={editingPatient ? `Edit Patient Profile — ${editingPatient.mrn}` : 'Edit Patient'}
          size="lg"
          footer={
            <>
              <Button variant="outline" onClick={() => { setIsEditModalOpen(false); setEditingPatient(null); }}>Cancel</Button>
              <Button variant="primary" loading={submitting} onClick={handleUpdatePatient}>Save Changes</Button>
            </>
          }
        >
          {formError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /><span>{formError}</span>
            </div>
          )}
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2"><label className={labelCls}>Patient Name <span className="text-rose-500">*</span></label><input type="text" required value={editFormData.patient_name} onChange={(e) => setEF('patient_name', e.target.value)} className={inputCls} /></div>
              <div><label className={labelCls}>Gender <span className="text-rose-500">*</span></label>
                <select value={editFormData.gender} onChange={(e) => setEF('gender', e.target.value)} className={inputCls}>
                  <option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className={labelCls}>Date of Birth</label><input type="date" value={editFormData.dob} onChange={(e) => setEF('dob', e.target.value)} className={inputCls} /></div>
              <div><label className={labelCls}>Phone <span className="text-rose-500">*</span></label><input type="text" required value={editFormData.phone} onChange={(e) => setEF('phone', e.target.value)} className={inputCls} /></div>
              <div><label className={labelCls}>CNIC / National ID</label><input type="text" value={editFormData.cnic} onChange={(e) => setEF('cnic', e.target.value)} className={inputCls} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className={labelCls}>Blood Group</label>
                <select value={editFormData.blood_group} onChange={(e) => setEF('blood_group', e.target.value)} className={inputCls}>
                  {['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
                </select>
              </div>
              <div><label className={labelCls}>Email</label><input type="email" value={editFormData.email} onChange={(e) => setEF('email', e.target.value)} className={inputCls} /></div>
              <div>
                <label className={labelCls}>Patient Type</label>
                <select
                  value={editFormData.patient_type}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setEditFormData((prev) => {
                      const nextCat = nextType === 'free'
                        ? (prev.patient_category === 'clinic_employee' || prev.patient_category === 'employee_family' ? prev.patient_category : 'clinic_employee')
                        : (prev.patient_category === 'walk_in' ? 'walk_in' : 'regular');
                      return {
                        ...prev,
                        patient_type: nextType,
                        patient_category: nextCat,
                        benefit_employee_id: nextType === 'paid' ? '' : prev.benefit_employee_id,
                        benefit_relationship: nextCat === 'employee_family' ? (prev.benefit_relationship || 'wife') : '',
                        eligibility_status: nextType === 'paid' ? 'inactive' : 'active',
                      };
                    });
                  }}
                  className={inputCls}
                >
                  <option value="paid">Paid</option>
                  <option value="free">Free</option>
                </select>
              </div>
            </div>
            <div><label className={labelCls}>Address</label><input type="text" value={editFormData.address} onChange={(e) => setEF('address', e.target.value)} className={inputCls} /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={labelCls}>Known Drug / Food Allergies</label><input type="text" value={editFormData.allergies} onChange={(e) => setEF('allergies', e.target.value)} className={inputCls} placeholder="Optional (e.g. Penicillin, NSAIDs)" /></div>
              <div><label className={labelCls}>Chronic Conditions</label><input type="text" value={editFormData.chronic_conditions} onChange={(e) => setEF('chronic_conditions', e.target.value)} className={inputCls} placeholder="Optional (e.g. Hypertension, Diabetes)" /></div>
            </div>

            {/* Edit Patient Category & Employee Benefit */}
            <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/80 space-y-3">
              <span className="text-xs font-bold text-teal-900 dark:text-teal-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#087F8C]" /> Patient Category &amp; Free-Treatment Eligibility
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Patient Category</label>
                  <select
                    value={editFormData.patient_category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      const isFreeCat = nextCat === 'clinic_employee' || nextCat === 'employee_family';
                      setEditFormData((prev) => ({
                        ...prev,
                        patient_type: isFreeCat ? 'free' : 'paid',
                        patient_category: nextCat,
                        benefit_employee_id: isFreeCat ? prev.benefit_employee_id : '',
                        benefit_relationship: nextCat === 'employee_family' ? (prev.benefit_relationship || 'wife') : '',
                        eligibility_status: isFreeCat ? 'active' : 'inactive',
                      }));
                    }}
                    className={inputCls}
                  >
                    <option value="walk_in">Walk-in (Paid)</option>
                    <option value="regular">Regular Patient (Paid)</option>
                    <option value="clinic_employee">Employee (Free)</option>
                    <option value="employee_family">Employee Family Member (Free)</option>
                  </select>
                </div>

                {(editFormData.patient_category === 'clinic_employee' || editFormData.patient_category === 'employee_family') && (
                  <div>
                    <label className={labelCls}>Eligibility Status</label>
                    <select
                      value={editFormData.eligibility_status}
                      onChange={(e) => setEF('eligibility_status', e.target.value)}
                      className={inputCls}
                    >
                      <option value="active">Active (Free Treatment Enabled)</option>
                      <option value="inactive">Inactive (Temporarily Paused)</option>
                      <option value="revoked">Revoked</option>
                    </select>
                  </div>
                )}

                {(editFormData.patient_category === 'clinic_employee' || editFormData.patient_category === 'employee_family') && (
                  <div>
                    <label className={labelCls}>Active Employee <span className="text-rose-500">*</span></label>
                    <SearchableSelect
                      value={editFormData.benefit_employee_id}
                      onChange={(e) => setEF('benefit_employee_id', e.target.value)}
                      placeholder="-- Select Employee --"
                      searchPlaceholder="Search employee name or code"
                    >
                      <option value="">-- Select Employee --</option>
                      {eligibleEmployees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.first_name} {emp.last_name} ({emp.employee_code} • {emp.department})
                        </option>
                      ))}
                    </SearchableSelect>
                  </div>
                )}

                {editFormData.patient_category === 'employee_family' && (
                  <div>
                    <label className={labelCls}>Family Relationship <span className="text-rose-500">*</span></label>
                    <select
                      value={editFormData.benefit_relationship}
                      onChange={(e) => setEF('benefit_relationship', e.target.value)}
                      className={inputCls}
                    >
                      <option value="">-- Select Relationship --</option>
                      {FAMILY_RELATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Modal>

        {/* Independent Generate Token Modal from Patient Registry */}
        <Modal
          isOpen={!!tokenTargetPatient}
          onClose={() => { setTokenTargetPatient(null); setTokenError(''); setExistingTokenConflict(null); }}
          title={tokenTargetPatient ? `Generate Queue Token — ${tokenTargetPatient.first_name} ${tokenTargetPatient.last_name}` : 'Generate Token'}
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setTokenTargetPatient(null)}>Cancel</Button>
              {existingTokenConflict ? (
                <Button
                  variant="primary"
                  onClick={() => {
                    const existing = existingTokenConflict;
                    setTokenTargetPatient(null);
                    setIsTokenReprint(true);
                    setPrintTokenReceipt(existing);
                  }}
                >
                  <Printer className="w-3.5 h-3.5 mr-1" /> Reprint Token ({existingTokenConflict.token_number})
                </Button>
              ) : (
                <Button variant="primary" loading={tokenSubmitting} onClick={handleSubmitGenerateToken}>
                  <Ticket className="w-3.5 h-3.5 mr-1" /> Issue Token
                </Button>
              )}
            </>
          }
        >
          {tokenTargetPatient && (
            <form onSubmit={handleSubmitGenerateToken} className="space-y-4 text-xs">
              {tokenError && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{tokenError}</span>
                </div>
              )}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E1B33] border border-slate-200 dark:border-navy-700">
                <span className="font-bold text-slate-900 dark:text-white block">{tokenTargetPatient.first_name} {tokenTargetPatient.last_name}</span>
                <span className="text-[11px] font-mono text-teal-700 dark:text-[#087F8C]">{tokenTargetPatient.mrn} • {tokenTargetPatient.phone}</span>
              </div>
              <div>
                <label className={labelCls}>Attending Doctor <span className="text-rose-500">*</span></label>
                <SearchableSelect
                  required
                  value={tokenForm.doctor_id}
                  onChange={(e) => {
                    const doc = doctors.find((d) => String(d.id) === String(e.target.value));
                    setTokenForm((prev) => ({
                      ...prev,
                      doctor_id: e.target.value,
                      department: doc?.department || prev.department,
                    }));
                  }}
                  placeholder="— Choose Doctor —"
                  searchPlaceholder="Search doctor by name or specialty..."
                >
                  <option value="">— Choose Doctor —</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>{d.full_name} ({d.specialty})</option>
                  ))}
                </SearchableSelect>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Department</label>
                  <input
                    type="text"
                    value={tokenForm.department}
                    onChange={(e) => setTokenForm((prev) => ({ ...prev, department: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Priority</label>
                  <select
                    value={tokenForm.priority}
                    onChange={(e) => setTokenForm((prev) => ({ ...prev, priority: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="normal">Normal</option>
                    <option value="emergency">Emergency</option>
                    <option value="elderly">Elderly / Disabled</option>
                    <option value="vip">VIP</option>
                  </select>
                </div>
              </div>
            </form>
          )}
        </Modal>

        {/* Independent Token Print Modal */}
        <Modal
          isOpen={!!printTokenReceipt}
          onClose={() => setPrintTokenReceipt(null)}
          title={isTokenReprint ? 'Queue Token Slip (Reprint)' : 'Queue Token Slip'}
          size="md"
        >
          <PrintVisitReceipt
            visit={printTokenReceipt}
            isReprint={isTokenReprint}
            onClose={() => setPrintTokenReceipt(null)}
          />
        </Modal>

        {/* Independent Clinical Patient Slip Print Modal */}
        <Modal
          isOpen={!!printSlipData}
          onClose={() => setPrintSlipData(null)}
          title={isSlipReprint ? 'Clinical Patient Slip (Reprint)' : 'Clinical Patient Slip'}
          size="md"
        >
          <PrintPatientSlip
            slip={printSlipData}
            isReprint={isSlipReprint}
            onClose={() => setPrintSlipData(null)}
          />
        </Modal>

        {/* Professional A4 Patient Reports Modal */}
        <Modal
          isOpen={!!reportModalPatient}
          onClose={() => { setReportModalPatient(null); setReportData(null); setReportError(null); }}
          title={reportModalPatient ? `Patient Reports — ${reportModalPatient.first_name} ${reportModalPatient.last_name} (${reportModalPatient.mrn})` : 'Patient Reports'}
          size="xl"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 p-3 bg-slate-50 dark:bg-[#0E1B33] rounded-xl border border-slate-200 dark:border-navy-700 print:hidden">
              <label className="text-xs font-semibold text-[#102746] dark:text-slate-200">Report Type:</label>
              <select
                value={reportType}
                onChange={(e) => loadPatientReport(reportModalPatient, e.target.value)}
                className="px-3 h-9 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-lg text-[#102746] dark:text-slate-100"
              >
                {PATIENT_REPORT_TYPES.map((rt) => (
                  <option key={rt.value} value={rt.value}>{rt.label}</option>
                ))}
              </select>
            </div>
            {reportLoading ? (
              <div className="py-12 flex flex-col items-center gap-3">
                <LoadingSpinner size="lg" />
                <p className="text-xs text-slate-500">Generating authorized A4 report...</p>
              </div>
            ) : reportError ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{reportError}</span>
              </div>
            ) : reportData ? (
              <PatientReportTemplate
                report={reportData}
                onClose={() => { setReportModalPatient(null); setReportData(null); }}
              />
            ) : null}
          </div>
        </Modal>

        {/* Permanent Deletion Confirmation Modal */}
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => { if (!deleteSubmitting) { setIsDeleteModalOpen(false); setDeletingPatient(null); } }}
          title="Confirm Permanent Deletion"
          size="sm"
          footer={
            <>
              <Button
                variant="outline"
                disabled={deleteSubmitting}
                onClick={() => { setIsDeleteModalOpen(false); setDeletingPatient(null); }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deleteSubmitting}
                onClick={handleConfirmPermanentDelete}
              >
                Delete Permanently
              </Button>
            </>
          }
        >
          {deletingPatient && (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-800 dark:text-rose-300">
                  <p className="font-bold">Permanent Patient Master Record Removal</p>
                  <p className="mt-1">
                    Are you sure you want to permanently delete <strong>{deletingPatient.first_name} {deletingPatient.last_name}</strong> ({deletingPatient.mrn})?
                  </p>
                  <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-400">
                    This will physically remove this patient record from the database. This operation is permanent and irreversible.
                  </p>
                </div>
              </div>

              {deleteError && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs rounded-xl flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <span className="font-bold block">Deletion Blocked:</span>
                    <span>{deleteError}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </Modal>
      </div>
    </AppLayout>
  );
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<AppLayout><div className="py-20 flex justify-center"><LoadingSpinner text="Loading patients directory..." /></div></AppLayout>}>
      <PatientsContent />
    </Suspense>
  );
}
