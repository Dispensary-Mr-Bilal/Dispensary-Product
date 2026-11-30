'use client';
import { useState, useEffect, useMemo } from 'react';
import { Stethoscope, UserPlus, Clock, AlertCircle, Edit, Trash2, CheckCircle2, Phone, Mail, Filter } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, SearchableSelect, SearchInput, Pagination, usePagination, formatPKR } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const DEPARTMENTS = [
  'General OPD', 'Internal Medicine', 'Pediatrics', 'Cardiology',
  'Orthopedics', 'Dermatology', 'Gynecology & Obstetrics', 'ENT', 'Ophthalmology'
];

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isRosterModalOpen, setIsRosterModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);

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

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/doctors');
      const json = await res.json();
      if (json.success) setDoctors(json.data || []);
    } catch (err) {
      console.error('Error fetching doctors:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDoctors(); }, []);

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

  const handleToggleActive = async (doc) => {
    const newStatus = doc.is_active === 1 ? 0 : 1;
    const confirmMsg = newStatus === 0
      ? `Are you sure you want to deactivate ${doc.full_name}?`
      : `Reactivate ${doc.full_name}?`;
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
        alert(json.message || 'Failed to update doctor status');
      }
    } catch (err) {
      alert('Error updating doctor status: ' + err.message);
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
      const matchStatus = selectedStatus === 'ALL' ||
        (selectedStatus === 'ACTIVE' && (doc.is_active === 1 || doc.is_active === true)) ||
        (selectedStatus === 'INACTIVE' && (doc.is_active === 0 || doc.is_active === false));

      return matchSearch && matchDept && matchStatus;
    });
  }, [doctors, search, selectedDept, selectedStatus]);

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
          subtitle="Clinical specialists, consultation fees, chamber rooms and scheduling"
          breadcrumb={['Clinical', 'Doctors']}
          actions={
            <Button variant="primary" onClick={() => setIsAddModalOpen(true)}>
              <UserPlus className="w-4 h-4 mr-1.5" /> Register Doctor
            </Button>
          }
        />

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Doctor Name, Code, Specialty, Department..."
            className="flex-1 w-full"
          />

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Filter by department"
            >
              <option value="ALL">All Departments</option>
              {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>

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
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-700 bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px]">
                  <th className="px-4 py-3.5 uppercase tracking-wider whitespace-nowrap">Doctor / Specialist</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider whitespace-nowrap">Department & Specialty</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider whitespace-nowrap">Qualification</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider whitespace-nowrap">Chamber Room</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider whitespace-nowrap text-right">Fee</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider whitespace-nowrap">Weekly Roster</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider whitespace-nowrap text-center">Status</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider text-right whitespace-nowrap sticky right-0 bg-[#F8FAFC] dark:bg-[#0E1B33] shadow-[-4px_0_8px_-2px_rgba(0,0,0,0.06)]">Actions</th>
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
                      <tr key={doc.id} className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[60px]">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-[#087F8C] shrink-0 font-bold text-xs">
                              <Stethoscope className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs">{doc.full_name}</span>
                                <span className="font-mono text-[9.5px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded font-bold">{doc.doctor_code}</span>
                              </div>
                              <div className="flex items-center gap-2 text-[10.5px] text-slate-400 dark:text-slate-500 mt-0.5">
                                {doc.phone && <span className="flex items-center gap-1"><Phone className="w-2.5 h-2.5" />{doc.phone}</span>}
                                {doc.email && <span className="hidden xl:flex items-center gap-1"><Mail className="w-2.5 h-2.5" />{doc.email}</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="font-medium text-slate-800 dark:text-slate-200 block text-xs">{doc.department}</span>
                          <span className="text-[11px] text-teal-700 dark:text-[#087F8C] font-semibold">{doc.specialty}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300 text-xs whitespace-nowrap">
                          {doc.qualification}
                        </td>
                        <td className="px-4 py-3 text-slate-800 dark:text-slate-200 font-medium text-xs whitespace-nowrap">
                          {doc.room_number || 'TBA'}
                        </td>
                        <td className="px-4 py-3 font-semibold text-emerald-700 dark:text-emerald-400 text-xs font-mono whitespace-nowrap text-right">
                          {formatPKR(parseFloat(doc.consultation_fee || 0))}
                        </td>
                        <td className="px-4 py-3">
                          <div className="max-w-[200px] flex flex-wrap items-center gap-1">
                            {doc.rosters && doc.rosters.length > 0 ? (
                              doc.rosters.map(r => (
                                <span
                                  key={r.id}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border leading-tight shrink-0 ${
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
                              <span className="text-slate-400 text-[11px] italic">No roster set</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <Badge variant={isActive ? 'success' : 'neutral'}>
                            {isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap sticky right-0 bg-white dark:bg-[#102746] group-hover:bg-slate-50 dark:group-hover:bg-[#132c4e] transition-colors shadow-[-4px_0_8px_-2px_rgba(0,0,0,0.06)]">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => { setSelectedDoctor(doc); setIsRosterModalOpen(true); }}
                              title="View & manage duty roster"
                              className="h-8 px-2.5 text-xs"
                            >
                              <Clock className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Roster
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenEdit(doc)}
                              title="Edit doctor profile"
                              className="h-8 px-2.5 text-xs"
                            >
                              <Edit className="w-3.5 h-3.5 mr-1" /> Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleActive(doc)}
                              title={isActive ? 'Deactivate doctor' : 'Reactivate doctor'}
                              className={`h-8 px-2 text-xs ${isActive ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40' : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}`}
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
              <div><label className={labelCls}>Specialty <span className="text-rose-500">*</span></label><input type="text" required value={formData.specialty} onChange={(e) => setF('specialty', e.target.value)} placeholder="Consultant Cardiologist" className={inputCls} /></div>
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
              <div><label className={labelCls}>Specialty <span className="text-rose-500">*</span></label><input type="text" required value={editFormData.specialty} onChange={(e) => setEF('specialty', e.target.value)} className={inputCls} /></div>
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
