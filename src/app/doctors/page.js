'use client';
import { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Stethoscope, UserPlus, Clock, AlertCircle, Edit, Trash2,
  CheckCircle2, Phone, Mail, Power, ShieldAlert, Tags, Plus
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner,
  SearchableSelect, SearchInput, Pagination, usePagination, Tabs, formatPKR
} from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { extractFriendlyError } from '@/lib/validation';

const DEPARTMENTS = [
  'General OPD', 'Internal Medicine', 'Pediatrics', 'Cardiology',
  'Orthopedics', 'Dermatology', 'Gynecology & Obstetrics', 'ENT', 'Ophthalmology'
];

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

function DoctorsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get('tab') === 'categories' ? 'categories' : 'directory';

  const [activeTab, setActiveTab] = useState(urlTab);
  const [doctors, setDoctors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [catSearch, setCatSearch] = useState('');
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({ name: '', code: '', description: '', status: 'active' });
  const [catSubmitting, setCatSubmitting] = useState(false);
  const [catDeleteTarget, setCatDeleteTarget] = useState(null);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [selectedSpecialty, setSelectedSpecialty] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    setActiveTab(urlTab);
  }, [urlTab]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    router.replace(nextTab === 'categories' ? '/doctors?tab=categories' : '/doctors', { scroll: false });
  };

  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isRosterModalOpen, setIsRosterModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);

  // Permanent Deletion State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingDoctor, setDeletingDoctor] = useState(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [formData, setFormData] = useState({
    full_name: '', qualification: 'MBBS, FCPS', department: 'General OPD',
    specialty: 'General Physician', consultation_fee: 30, room_number: 'Room 101',
    phone: '', email: '', is_active: 1,
  });

  const [editFormData, setEditFormData] = useState({
    full_name: '', qualification: '', department: 'General OPD',
    specialty: '', consultation_fee: 0, room_number: '',
    phone: '', email: '', is_active: 1,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchDoctors = useCallback(async () => {
    try {
      setLoading(true);
      const [docRes, catRes] = await Promise.all([
        fetch('/api/doctors'),
        fetch('/api/doctors/categories'),
      ]);
      const [docJson, catJson] = await Promise.all([docRes.json(), catRes.json()]);
      if (docJson.success) setDoctors(docJson.data || []);
      if (catJson.success) setCategories(catJson.data || []);
    } catch (err) {
      console.error('Error fetching doctors:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDoctors(); }, [fetchDoctors]);

  const specialtyOptions = useMemo(() => {
    const names = new Set();
    for (const c of categories) {
      if (c.status === 'active' && c.name) names.add(c.name);
    }
    for (const d of doctors) {
      if (d.specialty) names.add(d.specialty);
    }
    return Array.from(names).sort();
  }, [categories, doctors]);

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) =>
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.code && c.code.toLowerCase().includes(q)) ||
      (c.description && c.description.toLowerCase().includes(q))
    );
  }, [categories, catSearch]);

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setError('');
    setCatSubmitting(true);
    try {
      const method = editingCat ? 'PATCH' : 'POST';
      const payload = editingCat ? { id: editingCat.id, ...catForm } : catForm;
      const res = await fetch('/api/doctors/categories', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to save doctor category');
      } else {
        setIsCatModalOpen(false);
        setEditingCat(null);
        setCatForm({ name: '', code: '', description: '', status: 'active' });
        setSuccessMsg(editingCat ? 'Doctor category updated.' : 'Doctor category created.');
        setTimeout(() => setSuccessMsg(''), 3500);
        fetchDoctors();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setCatSubmitting(false);
    }
  };

  const handleToggleCategoryStatus = async (cat) => {
    const nextStatus = cat.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch('/api/doctors/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cat.id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update category status');
      } else {
        setSuccessMsg(`Category "${cat.name}" marked ${nextStatus}.`);
        setTimeout(() => setSuccessMsg(''), 3000);
        fetchDoctors();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteCategory = async () => {
    if (!catDeleteTarget) return;
    setCatSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/doctors/categories?id=${catDeleteTarget.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to delete doctor category');
      } else {
        setSuccessMsg(`Doctor category "${catDeleteTarget.name}" permanently deleted.`);
        setTimeout(() => setSuccessMsg(''), 3500);
        fetchDoctors();
      }
      setCatDeleteTarget(null);
    } catch (err) {
      setError(err.message);
      setCatDeleteTarget(null);
    } finally {
      setCatSubmitting(false);
    }
  };

  const handleCreateDoctor = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/doctors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to create doctor');
      } else {
        setIsAddModalOpen(false);
        setFormData({ full_name: '', qualification: 'MBBS, FCPS', department: 'General OPD', specialty: 'General Physician', consultation_fee: 30, room_number: 'Room 101', phone: '', email: '', is_active: 1 });
        setSuccessMsg('Specialist doctor registered successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchDoctors();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (doc) => {
    setEditingDoctor(doc);
    setEditFormData({
      full_name: doc.full_name || '',
      qualification: doc.qualification || '',
      department: doc.department || 'General OPD',
      specialty: doc.specialty || '',
      consultation_fee: parseFloat(doc.consultation_fee || 0),
      room_number: doc.room_number || '',
      phone: doc.phone || '',
      email: doc.email || '',
      is_active: doc.is_active === 1 || doc.is_active === true ? 1 : 0,
    });
    setError('');
    setIsEditModalOpen(true);
  };

  const handleUpdateDoctor = async (e) => {
    e.preventDefault();
    if (!editingDoctor) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch(`/api/doctors/${editingDoctor.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editFormData),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update doctor');
      } else {
        setIsEditModalOpen(false);
        setEditingDoctor(null);
        setSuccessMsg('Doctor profile updated successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchDoctors();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Distinct Deactivation / Reactivation Operation
  const handleToggleActive = async (doc) => {
    const isActive = doc.is_active === 1 || doc.is_active === true;
    const newStatus = isActive ? 0 : 1;
    const confirmMsg = isActive
      ? `Are you sure you want to deactivate ${doc.full_name}? The doctor will be marked inactive and unable to receive new appointments.`
      : `Reactivate ${doc.full_name}? The doctor will be restored to active clinical duty.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await fetch(`/api/doctors/${doc.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: doc.full_name,
          qualification: doc.qualification,
          department: doc.department,
          specialty: doc.specialty,
          consultation_fee: parseFloat(doc.consultation_fee || 0),
          room_number: doc.room_number,
          phone: doc.phone,
          email: doc.email,
          is_active: newStatus,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(`Doctor status updated to ${newStatus === 1 ? 'Active' : 'Inactive'}.`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchDoctors();
      } else {
        setError(extractFriendlyError(json, 'Failed to update doctor status'));
      }
    } catch (err) {
      setError(extractFriendlyError(err, 'Error updating doctor status.'));
    }
  };

  // Open Permanent Deletion Modal
  const handleOpenDelete = (doc) => {
    setDeletingDoctor(doc);
    setDeleteError('');
    setIsDeleteModalOpen(true);
  };

  // Execute Permanent Deletion
  const handleConfirmPermanentDelete = async () => {
    if (!deletingDoctor) return;
    setDeleteError('');
    setDeleteSubmitting(true);
    try {
      const res = await fetch(`/api/doctors/${deletingDoctor.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.message || 'Failed to permanently delete doctor');
      } else {
        setIsDeleteModalOpen(false);
        const name = deletingDoctor.full_name;
        setDeletingDoctor(null);
        setSuccessMsg(`Doctor "${name}" permanently deleted from system.`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchDoctors();
      }
    } catch (err) {
      setDeleteError('Network error: ' + err.message);
    } finally {
      setDeleteSubmitting(false);
    }
  };

  // Filtered Doctors
  const filteredDoctors = useMemo(() => {
    return doctors.filter(doc => {
      const q = search.toLowerCase();
      const matchSearch = !search ||
        (doc.full_name && doc.full_name.toLowerCase().includes(q)) ||
        (doc.doctor_code && doc.doctor_code.toLowerCase().includes(q)) ||
        (doc.specialty && doc.specialty.toLowerCase().includes(q)) ||
        (doc.department && doc.department.toLowerCase().includes(q)) ||
        (doc.phone && doc.phone.toLowerCase().includes(q));

      const matchDept = selectedDept === 'ALL' || doc.department === selectedDept;
      const matchSpec = selectedSpecialty === 'ALL' || doc.specialty === selectedSpecialty;
      const docDate = doc.created_at ? String(doc.created_at).slice(0, 10) : '';
      const matchFrom = !dateFrom || (docDate && docDate >= dateFrom);
      const matchTo = !dateTo || (docDate && docDate <= dateTo);
      const matchStatus = selectedStatus === 'ALL' ||
        (selectedStatus === 'ACTIVE' && (doc.is_active === 1 || doc.is_active === true)) ||
        (selectedStatus === 'INACTIVE' && (doc.is_active === 0 || doc.is_active === false));

      return matchSearch && matchDept && matchSpec && matchFrom && matchTo && matchStatus;
    });
  }, [doctors, search, selectedDept, selectedSpecialty, dateFrom, dateTo, selectedStatus]);

  // Client-side pagination hook
  const {
    page,
    setPage,
    limit,
    setLimit,
    total,
    totalPages,
    paginatedItems: paginatedDoctors,
  } = usePagination(filteredDoctors, 25);

  const setF = (k, v) => setFormData(p => ({ ...p, [k]: v }));
  const setEF = (k, v) => setEditFormData(p => ({ ...p, [k]: v }));

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Doctors, Specialties & Duty Rosters"
          subtitle="Clinical specialists, specialty categories, consultation fees, and duty schedules"
          breadcrumb={['Clinic Operations', activeTab === 'categories' ? 'Doctor Category' : 'Doctors']}
          actions={
            activeTab === 'categories' ? (
              <Button variant="primary" onClick={() => { setEditingCat(null); setCatForm({ name: '', code: '', description: '', status: 'active' }); setError(''); setIsCatModalOpen(true); }}>
                <Plus className="w-4 h-4 mr-1.5" /> Add Doctor Category
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setIsAddModalOpen(true)}>
                <UserPlus className="w-4 h-4 mr-1.5" /> Add Doctor
              </Button>
            )
          }
        />

        <Tabs
          tabs={[
            { id: 'directory', label: 'Doctors Directory', badge: doctors.length },
            { id: 'categories', label: 'Doctor Category', badge: categories.length },
          ]}
          activeTab={activeTab}
          onChange={handleTabChange}
        />

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && !isAddModalOpen && !isEditModalOpen && !isRosterModalOpen && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between gap-2 font-medium shadow-sm">
            <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span></div>
            <button type="button" onClick={() => setError('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {activeTab === 'directory' && (
          <>
        {/* Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Doctor Name, Code, Specialty, Department..."
            className="flex-1 w-full"
          />

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <select
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Filter by doctor specialty"
            >
              <option value="ALL">All Specialties</option>
              {specialtyOptions.map((sp) => <option key={sp} value={sp}>{sp}</option>)}
            </select>

            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Filter by department"
            >
              <option value="ALL">All Departments</option>
              {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Date From"
              title="Date From"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Date To"
              title="Date To"
            />

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Filter by status"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
          </div>
        </div>

        {/* Professional Data Table */}
        <Card noPadding>
          <div className="overflow-x-auto rounded-[14px]">
            <table className="w-full text-left text-xs min-w-[1020px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-700 bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px]">
                  <th className="px-3 py-3.5 uppercase tracking-wider min-w-[220px]">Doctor / Specialist</th>
                  <th className="px-3 py-3.5 uppercase tracking-wider min-w-[160px]">Department & Specialty</th>
                  <th className="px-3 py-3.5 uppercase tracking-wider min-w-[120px]">Qualification</th>
                  <th className="px-3 py-3.5 uppercase tracking-wider min-w-[90px]">Chamber</th>
                  <th className="px-3 py-3.5 uppercase tracking-wider min-w-[90px] text-right">Fee</th>
                  <th className="px-3 py-3.5 uppercase tracking-wider min-w-[160px]">Weekly Roster</th>
                  <th className="px-3 py-3.5 uppercase tracking-wider min-w-[80px] text-center">Status</th>
                  <th className="px-3 py-3.5 uppercase tracking-wider min-w-[140px] text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="py-16 text-center">
                      <LoadingSpinner size="lg" className="mx-auto" />
                      <p className="text-xs text-slate-400 mt-2">Loading clinical specialists...</p>
                    </td>
                  </tr>
                ) : paginatedDoctors.length === 0 ? (
                  <tr>
                    <td colSpan="8">
                      <EmptyState
                        icon={Stethoscope}
                        title="No doctors found"
                        description={search || selectedDept !== 'ALL' || selectedStatus !== 'ALL' ? 'No records match the active search and filters.' : 'Click "Register Doctor" to add your first specialist.'}
                        action={
                          !search && selectedDept === 'ALL' && selectedStatus === 'ALL' && (
                            <Button variant="primary" size="sm" onClick={() => setIsAddModalOpen(true)}>
                              <UserPlus className="w-4 h-4 mr-1.5" /> Register Doctor
                            </Button>
                          )
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedDoctors.map((doc) => {
                    const isActive = doc.is_active === 1 || doc.is_active === true;
                    return (
                      <tr key={doc.id} className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                        {/* 1. Doctor / Specialist Identity */}
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-[#087F8C] shrink-0 font-bold text-xs">
                              <Stethoscope className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs truncate">{doc.full_name}</span>
                                <span className="font-mono text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1 py-0.2 rounded font-bold">{doc.doctor_code}</span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                                {doc.phone && <span className="flex items-center gap-1 shrink-0"><Phone className="w-2.5 h-2.5" />{doc.phone}</span>}
                                {doc.email && <span className="hidden sm:inline truncate max-w-[120px]" title={doc.email}>{doc.email}</span>}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* 2. Department & Specialty */}
                        <td className="px-3 py-2.5">
                          <span className="font-medium text-slate-800 dark:text-slate-200 block text-xs truncate">{doc.department}</span>
                          <span className="text-[10.5px] text-teal-700 dark:text-[#087F8C] font-semibold truncate block">{doc.specialty}</span>
                        </td>

                        {/* 3. Qualification */}
                        <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 text-xs">
                          <span className="truncate block" title={doc.qualification}>{doc.qualification}</span>
                        </td>

                        {/* 4. Chamber Room */}
                        <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200 font-medium text-xs whitespace-nowrap">
                          {doc.room_number || 'TBA'}
                        </td>

                        {/* 5. Consultation Fee */}
                        <td className="px-3 py-2.5 font-semibold text-emerald-700 dark:text-emerald-400 text-xs font-mono whitespace-nowrap text-right">
                          {formatPKR(parseFloat(doc.consultation_fee || 0))}
                        </td>

                        {/* 6. Weekly Roster */}
                        <td className="px-3 py-2.5">
                          <div className="max-w-[160px] flex flex-wrap items-center gap-0.5">
                            {doc.rosters && doc.rosters.length > 0 ? (
                              doc.rosters.map(r => (
                                <span
                                  key={r.id}
                                  className={`px-1 py-0.2 rounded text-[9.5px] font-semibold border leading-tight ${
                                    r.status === 'active'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                      : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                                  }`}
                                  title={`${r.day_of_week} (${r.start_time}–${r.end_time})`}
                                >
                                  {r.day_of_week.substring(0, 3)}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400 text-[10.5px] italic">No roster set</span>
                            )}
                          </div>
                        </td>

                        {/* 7. Status Badge */}
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          <Badge variant={isActive ? 'success' : 'neutral'}>
                            {isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>

                        {/* 8. Compact Actions Column (Scrolls naturally with table) */}
                        <td className="px-2 py-2 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            {/* Roster Modal */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => { setSelectedDoctor(doc); setIsRosterModalOpen(true); }}
                              title="Duty Roster Schedule"
                              aria-label="Duty Roster Schedule"
                              className="h-7 w-7 p-0 text-[#087F8C] hover:bg-teal-50 dark:hover:bg-teal-950/40 rounded-lg"
                            >
                              <Clock className="w-3.5 h-3.5" />
                            </Button>

                            {/* Edit Doctor Profile */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenEdit(doc)}
                              title="Edit Doctor Profile"
                              aria-label="Edit Doctor Profile"
                              className="h-7 w-7 p-0 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </Button>

                            {/* Distinct Deactivate / Reactivate Toggle */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleActive(doc)}
                              title={isActive ? 'Deactivate Doctor' : 'Activate Doctor'}
                              aria-label={isActive ? 'Deactivate Doctor' : 'Activate Doctor'}
                              className={`h-7 w-7 p-0 rounded-lg ${
                                isActive
                                  ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                  : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </Button>

                            {/* Permanent Deletion Button */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenDelete(doc)}
                              title="Delete Doctor Permanently"
                              aria-label="Delete Doctor Permanently"
                              className="h-7 w-7 p-0 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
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
          </>
        )}

        {activeTab === 'categories' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Search doctor specialty categories by name or code..."
                className="flex-1 w-full"
              />
              <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">
                {filteredCategories.length} categor{filteredCategories.length === 1 ? 'y' : 'ies'}
              </span>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[680px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-navy-700 bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px]">
                      <th className="px-4 py-3.5 uppercase tracking-wider">Code</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider">Specialty Category</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider">Description</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider text-center">Doctors</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider text-center">Status</th>
                      <th className="px-4 py-3.5 uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCategories.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-12">
                          <EmptyState icon={Tags} title="No doctor categories found" description="Add a specialty category or adjust your search." />
                        </td>
                      </tr>
                    ) : (
                      filteredCategories.map((cat) => (
                        <tr key={cat.id} className="hover:bg-[#F3F7FF] dark:hover:bg-navy-800/40 transition-colors">
                          <td className="px-4 py-3 font-mono font-bold text-[#087F8C]">{cat.code || '—'}</td>
                          <td className="px-4 py-3 font-semibold text-[#102746] dark:text-slate-100">{cat.name}</td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{cat.description || '—'}</td>
                          <td className="px-4 py-3 text-center font-semibold">{cat.doctor_count || 0}</td>
                          <td className="px-4 py-3 text-center">
                            <Badge variant={cat.status === 'active' ? 'success' : 'danger'}>{cat.status}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => {
                                  setEditingCat(cat);
                                  setCatForm({ name: cat.name, code: cat.code || '', description: cat.description || '', status: cat.status || 'active' });
                                  setError('');
                                  setIsCatModalOpen(true);
                                }}
                              >
                                <Edit className="w-3 h-3 mr-1" /> Edit
                              </Button>
                              <Button variant="outline" size="xs" onClick={() => handleToggleCategoryStatus(cat)}>
                                <Power className="w-3 h-3 mr-1" /> {cat.status === 'active' ? 'Deactivate' : 'Activate'}
                              </Button>
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => setCatDeleteTarget(cat)}
                                className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                title="Delete category"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* Add / Edit Doctor Category Modal */}
        <Modal
          isOpen={isCatModalOpen}
          onClose={() => { setIsCatModalOpen(false); setEditingCat(null); setError(''); }}
          title={editingCat ? `Edit Doctor Category — ${editingCat.name}` : 'Add Doctor Specialty Category'}
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setIsCatModalOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={catSubmitting} onClick={handleSaveCategory}>
                {editingCat ? 'Update Category' : 'Save Category'}
              </Button>
            </>
          }
        >
          <form onSubmit={handleSaveCategory} className="space-y-4 text-xs">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span>
              </div>
            )}
            <div>
              <label className={labelCls}>Specialty Category Name <span className="text-rose-500">*</span></label>
              <input type="text" required value={catForm.name} onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))} className={inputCls} placeholder="e.g. Cardiology" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Code</label>
                <input type="text" value={catForm.code} onChange={(e) => setCatForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} className={inputCls} placeholder="e.g. CARD" />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select value={catForm.status} onChange={(e) => setCatForm((p) => ({ ...p, status: e.target.value }))} className={inputCls}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Description</label>
              <input type="text" value={catForm.description} onChange={(e) => setCatForm((p) => ({ ...p, description: e.target.value }))} className={inputCls} placeholder="Brief scope of specialty" />
            </div>
          </form>
        </Modal>

        {/* Delete Doctor Category Modal */}
        <Modal
          isOpen={!!catDeleteTarget}
          onClose={() => setCatDeleteTarget(null)}
          title="Delete Doctor Category"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setCatDeleteTarget(null)}>Cancel</Button>
              <Button variant="danger" loading={catSubmitting} onClick={handleDeleteCategory}>Delete Category</Button>
            </>
          }
        >
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Are you sure you want to permanently delete <strong>{catDeleteTarget?.name}</strong>? Categories currently assigned to doctors cannot be deleted.
          </p>
        </Modal>

        {/* Add Doctor Modal */}
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title="Register Clinical Doctor / Specialist"
          size="md"
          footer={
            <>
              <Button variant="outline" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={submitting} onClick={handleCreateDoctor} type="submit">Save Doctor</Button>
            </>
          }
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span>
            </div>
          )}
          <form onSubmit={handleCreateDoctor} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={labelCls}>Doctor Full Name <span className="text-rose-500">*</span></label><input type="text" required value={formData.full_name} onChange={(e) => setF('full_name', e.target.value)} placeholder="Dr. Sarah Jenkins" className={inputCls} /></div>
              <div><label className={labelCls}>Qualification <span className="text-rose-500">*</span></label><input type="text" required value={formData.qualification} onChange={(e) => setF('qualification', e.target.value)} placeholder="MBBS, FCPS" className={inputCls} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Department</label>
                <SearchableSelect
                  value={formData.department}
                  onChange={(e) => setF('department', e.target.value)}
                  placeholder="Select Department"
                  searchPlaceholder="Search departments..."
                  allowClear={false}
                >
                  {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </SearchableSelect>
              </div>
              <div>
                <label className={labelCls}>Specialty <span className="text-rose-500">*</span></label>
                <SearchableSelect
                  value={formData.specialty}
                  onChange={(e) => setF('specialty', e.target.value)}
                  placeholder="Select Specialty"
                  searchPlaceholder="Search specialty categories..."
                  allowClear={false}
                >
                  {specialtyOptions.map((sp) => <option key={sp} value={sp}>{sp}</option>)}
                </SearchableSelect>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={labelCls}>Consultation Fee (Rs.)</label><input type="number" step="0.01" min="0" value={formData.consultation_fee} onChange={(e) => setF('consultation_fee', parseFloat(e.target.value) || 0)} className={inputCls} /></div>
              <div><label className={labelCls}>Assigned Room</label><input type="text" value={formData.room_number} onChange={(e) => setF('room_number', e.target.value)} placeholder="Room 204" className={inputCls} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={labelCls}>Phone</label><input type="text" value={formData.phone} onChange={(e) => setF('phone', e.target.value)} placeholder="+92 300 1234567" className={inputCls} /></div>
              <div><label className={labelCls}>Email</label><input type="email" value={formData.email} onChange={(e) => setF('email', e.target.value)} placeholder="doctor@clinic.com" className={inputCls} /></div>
            </div>
          </form>
        </Modal>

        {/* Edit Doctor Modal */}
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => { setIsEditModalOpen(false); setEditingDoctor(null); }}
          title={editingDoctor ? `Edit Profile — ${editingDoctor.full_name}` : 'Edit Doctor'}
          size="md"
          footer={
            <>
              <Button variant="outline" onClick={() => { setIsEditModalOpen(false); setEditingDoctor(null); }}>Cancel</Button>
              <Button variant="primary" loading={submitting} onClick={handleUpdateDoctor} type="submit">Update Doctor</Button>
            </>
          }
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span>
            </div>
          )}
          <form onSubmit={handleUpdateDoctor} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={labelCls}>Doctor Full Name <span className="text-rose-500">*</span></label><input type="text" required value={editFormData.full_name} onChange={(e) => setEF('full_name', e.target.value)} className={inputCls} /></div>
              <div><label className={labelCls}>Qualification <span className="text-rose-500">*</span></label><input type="text" required value={editFormData.qualification} onChange={(e) => setEF('qualification', e.target.value)} className={inputCls} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Department</label>
                <SearchableSelect
                  value={editFormData.department}
                  onChange={(e) => setEF('department', e.target.value)}
                  placeholder="Select Department"
                  searchPlaceholder="Search departments..."
                  allowClear={false}
                >
                  {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </SearchableSelect>
              </div>
              <div>
                <label className={labelCls}>Specialty <span className="text-rose-500">*</span></label>
                <SearchableSelect
                  value={editFormData.specialty}
                  onChange={(e) => setEF('specialty', e.target.value)}
                  placeholder="Select Specialty"
                  searchPlaceholder="Search specialty categories..."
                  allowClear={false}
                >
                  {!specialtyOptions.includes(editFormData.specialty) && editFormData.specialty && (
                    <option value={editFormData.specialty}>{editFormData.specialty}</option>
                  )}
                  {specialtyOptions.map((sp) => <option key={sp} value={sp}>{sp}</option>)}
                </SearchableSelect>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={labelCls}>Consultation Fee (Rs.)</label><input type="number" step="0.01" min="0" value={editFormData.consultation_fee} onChange={(e) => setEF('consultation_fee', parseFloat(e.target.value) || 0)} className={inputCls} /></div>
              <div><label className={labelCls}>Assigned Room</label><input type="text" value={editFormData.room_number} onChange={(e) => setEF('room_number', e.target.value)} className={inputCls} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={labelCls}>Phone</label><input type="text" value={editFormData.phone} onChange={(e) => setEF('phone', e.target.value)} className={inputCls} /></div>
              <div><label className={labelCls}>Email</label><input type="email" value={editFormData.email} onChange={(e) => setEF('email', e.target.value)} className={inputCls} /></div>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select
                value={editFormData.is_active}
                onChange={(e) => setEF('is_active', parseInt(e.target.value, 10))}
                className={inputCls}
              >
                <option value={1}>Active</option>
                <option value={0}>Inactive / Suspended</option>
              </select>
            </div>
          </form>
        </Modal>

        {/* Permanent Deletion Confirmation Modal */}
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => { if (!deleteSubmitting) { setIsDeleteModalOpen(false); setDeletingDoctor(null); } }}
          title="Confirm Permanent Deletion"
          size="sm"
          footer={
            <>
              <Button
                variant="outline"
                disabled={deleteSubmitting}
                onClick={() => { setIsDeleteModalOpen(false); setDeletingDoctor(null); }}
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
          {deletingDoctor && (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-800 dark:text-rose-300">
                  <p className="font-bold">Permanent Healthcare Record Removal</p>
                  <p className="mt-1">
                    Are you sure you want to permanently delete <strong>{deletingDoctor.full_name}</strong> ({deletingDoctor.doctor_code})?
                  </p>
                  <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-400">
                    This will physically remove this doctor and their scheduling rosters from the database. This operation is irreversible.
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

        {/* Duty Roster Modal */}
        <Modal
          isOpen={isRosterModalOpen}
          onClose={() => { setIsRosterModalOpen(false); setSelectedDoctor(null); }}
          title={selectedDoctor ? `Duty Roster — ${selectedDoctor.full_name}` : 'Duty Roster'}
          size="sm"
        >
          {selectedDoctor && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 dark:bg-[#0E1B33] border border-slate-200 dark:border-navy-700 rounded-lg flex justify-between items-center">
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">{selectedDoctor.specialty}</span>
                  <span className="text-slate-500 dark:text-slate-400 block text-xs">{selectedDoctor.department}</span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">{formatPKR(parseFloat(selectedDoctor.consultation_fee || 0))}</span>
                  <span className="text-slate-400 dark:text-slate-500 block text-[11px]">per consultation</span>
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-navy-700 rounded-lg overflow-hidden">
                {selectedDoctor.rosters?.length > 0 ? selectedDoctor.rosters.map((r) => (
                  <div key={r.id} className="p-3 bg-white dark:bg-[#102746] flex justify-between items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">{r.day_of_week}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${r.status === 'active' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'}`}>
                          {r.status === 'active' ? 'On Duty' : 'On Leave / Off'}
                        </span>
                      </div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[11px]">{r.room_number || selectedDoctor.room_number}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <span className="font-mono text-slate-700 dark:text-slate-300 font-semibold text-xs">{r.start_time} — {r.end_time}</span>
                        <span className="text-slate-400 dark:text-slate-500 block text-[10.5px]">Max: {r.max_patients} patients</span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          const nextStatus = r.status === 'active' ? 'off' : 'active';
                          await fetch('/api/doctors/leaves', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ doctor_id: selectedDoctor.id, day_of_week: r.day_of_week, status: nextStatus })
                          });
                          r.status = nextStatus;
                          setSelectedDoctor({ ...selectedDoctor });
                          fetchDoctors();
                        }}
                      >
                        Toggle
                      </Button>
                    </div>
                  </div>
                )) : (
                  <p className="p-4 text-center text-slate-400 dark:text-slate-500 text-xs">No duty rosters scheduled.</p>
                )}
              </div>
            </div>
          )}
        </Modal>
      </div>
    </AppLayout>
  );
}

export default function DoctorsPage() {
  return (
    <Suspense fallback={<AppLayout><div className="py-16 flex justify-center"><LoadingSpinner size="lg" /></div></AppLayout>}>
      <DoctorsContent />
    </Suspense>
  );
}
