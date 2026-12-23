'use client';
import { useState, useEffect, useCallback } from 'react';
import { Calendar, Plus, Clock, AlertCircle, Trash2 } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, SearchableSelect, Pagination, usePagination, formatPKR, PrerequisiteAlert } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [formData, setFormData] = useState({ patient_id: '', doctor_id: '', appointment_date: new Date().toISOString().split('T')[0], slot_time: '10:00:00', booking_type: 'walk_in', reason: '' });
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchAppointments = useCallback(async () => {
    try {
      setLoading(true);
      let url = `/api/appointments?date=${selectedDate}`;
      if (selectedDoctorId) url += `&doctorId=${selectedDoctorId}`;
      if (selectedStatus) url += `&status=${selectedStatus}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.success) setAppointments(json.data || []);
    } catch (err) { console.error('Error:', err); }
    finally { setLoading(false); }
  }, [selectedDate, selectedDoctorId, selectedStatus]);

  const fetchMeta = async () => {
    try {
      const [docRes, patRes] = await Promise.all([fetch('/api/doctors'), fetch('/api/patients?limit=100')]);
      const docJson = await docRes.json();
      const patJson = await patRes.json();
      if (docJson.success) setDoctors(docJson.data || []);
      if (patJson.success) setPatients(patJson.data.patients || []);
    } catch (err) { console.error('Error:', err); }
  };

  useEffect(() => { fetchMeta(); }, []);
  useEffect(() => { fetchAppointments(); }, [fetchAppointments]);

  const missingPrerequisites = [
    patients.length === 0 ? { message: 'No patients available. Please register a patient first.', href: '/patients', linkLabel: 'Register Patient', module: 'patients' } : null,
    doctors.length === 0 ? { message: 'No doctors available. Please register a doctor first.', href: '/doctors', linkLabel: 'Register Doctor', module: 'doctors' } : null,
  ].filter(Boolean);

  const handleBook = async (e) => {
    e.preventDefault();
    setFormError('');
    if (missingPrerequisites.length > 0) {
      setFormError(missingPrerequisites[0].message);
      return;
    }
    if (!formData.patient_id) return setFormError('Please select a patient.');
    if (!formData.doctor_id) return setFormError('Please select a doctor.');
    if (!formData.appointment_date) return setFormError('Please select a valid appointment date.');
    setSubmitting(true);
    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, patient_id: parseInt(formData.patient_id, 10), doctor_id: parseInt(formData.doctor_id, 10) }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(extractFriendlyError(json, 'Failed to schedule appointment'));
      } else {
        setIsBookModalOpen(false);
        setFormData({ patient_id: '', doctor_id: '', appointment_date: selectedDate, slot_time: '10:00:00', booking_type: 'walk_in', reason: '' });
        fetchAppointments();
      }
    } catch (err) { setFormError(extractFriendlyError(err, 'Network error scheduling appointment.')); }
    finally { setSubmitting(false); }
  };

  const handleUpdateStatus = async (id, status) => {
    setActionError('');
    try {
      const res = await fetch(`/api/appointments/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(extractFriendlyError(json, 'Failed to update appointment status.'));
        return;
      }
      fetchAppointments();
    } catch (err) { setActionError(extractFriendlyError(err, 'Error updating appointment.')); }
  };

  const handleDeleteAppointment = async (id) => {
    if (!window.confirm('Are you sure you want to permanently delete this appointment record?')) return;
    setActionError('');
    try {
      const res = await fetch(`/api/appointments/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(extractFriendlyError(json, 'Failed to delete appointment'));
      } else {
        fetchAppointments();
      }
    } catch (err) {
      setActionError(extractFriendlyError(err, 'Error deleting appointment.'));
    }
  };

  const statusVariant = { completed: 'success', arrived: 'primary', cancelled: 'danger', no_show: 'warning' };

  const {
    page,
    setPage,
    limit,
    setLimit,
    total,
    totalPages,
    paginatedItems: paginatedAppointments,
  } = usePagination(appointments, 25);


  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Appointments & Scheduling"
          subtitle="Time slot reservation, conflict prevention, walk-in and phone bookings"
          breadcrumb={['Clinical', 'Appointments']}
          actions={<Button variant="primary" onClick={() => setIsBookModalOpen(true)}><Plus className="w-4 h-4" /> Book Appointment</Button>}
        />

        {actionError && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{actionError}</span></div>
            <button type="button" onClick={() => setActionError('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white dark:bg-[#102746] p-4 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>Date</label>
            <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Doctor</label>
            <SearchableSelect
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              placeholder="All Specialists"
              searchPlaceholder="Search specialists..."
            >
              <option value="">All Specialists</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name} ({d.specialty})</option>)}
            </SearchableSelect>
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)} className={inputCls}>
              <option value="">All Statuses</option>
              {['scheduled','confirmed','arrived','completed','cancelled','no_show'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <Button variant="outline" className="w-full" onClick={() => { setSelectedDate(new Date().toISOString().split('T')[0]); setSelectedDoctorId(''); setSelectedStatus(''); }}>Reset Filters</Button>
          </div>
        </div>

        {/* Table */}
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[900px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-[#0E1B33]/60">
                  {['Slot Time','Appt #','Patient','Specialist Doctor','Channel','Status','Actions'].map(h => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider ${h === 'Actions' ? 'text-right' : ''}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr><td colSpan="7" className="py-16 text-center"><LoadingSpinner size="lg" className="mx-auto" /></td></tr>
                ) : paginatedAppointments.length === 0 ? (
                  <tr><td colSpan="7"><EmptyState icon={Calendar} title="No appointments" description="Book an appointment using the button above." /></td></tr>
                ) : paginatedAppointments.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#087F8C] dark:text-[#087F8C]" />{apt.slot_time}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400 font-semibold text-xs">{apt.appointment_number}</td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-slate-900 dark:text-slate-100 block">{apt.patient_name}</span>
                      <span className="text-xs text-slate-400 dark:text-slate-500 font-mono block">{apt.mrn} • {apt.patient_phone}</span>
                      {apt.benefit_eligible && (
                        <Badge variant="success" className="mt-1">
                          {apt.patient_category === 'clinic_employee' ? 'Clinic Employee — Free Treatment' : `Employee Family (${apt.benefit_relationship_label || 'Dependent'}) — Free Treatment`}
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block">{apt.doctor_name}</span>
                      <span className="text-xs text-teal-700 dark:text-[#087F8C]">{apt.specialty} ({apt.room_number})</span>
                    </td>
                    <td className="px-4 py-3"><span className="capitalize px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium text-xs">{apt.booking_type?.replace('_', ' ')}</span></td>
                    <td className="px-4 py-3"><Badge variant={statusVariant[apt.status] || 'default'}>{apt.status}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {apt.status === 'scheduled' && (<>
                          <Button variant="primary" size="sm" onClick={() => handleUpdateStatus(apt.id, 'arrived')}>Mark Arrived</Button>
                          <Button variant="danger" size="sm" onClick={() => handleUpdateStatus(apt.id, 'cancelled')}>Cancel</Button>
                        </>)}
                        {apt.status === 'arrived' && <Button variant="outline" size="sm" onClick={() => handleUpdateStatus(apt.id, 'completed')}>Complete</Button>}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteAppointment(apt.id)}
                          title="Delete Appointment Record"
                          className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1"
                        >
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
            onLimitChange={setLimit}
            limits={[10, 25, 50, 100]}
          />
        </Card>

        {/* Book Modal */}
        <Modal isOpen={isBookModalOpen} onClose={() => setIsBookModalOpen(false)} title="Schedule Patient Consultation Slot" size="md"
          footer={<><Button variant="outline" onClick={() => setIsBookModalOpen(false)}>Cancel</Button><Button variant="primary" loading={submitting} disabled={missingPrerequisites.length > 0} onClick={handleBook}>Confirm Booking</Button></>}
        >
          <PrerequisiteAlert items={missingPrerequisites} />
          {formError && <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{formError}</span></div>}
          <form onSubmit={handleBook} className="space-y-4">
            <div>
              <label className={labelCls}>Select Patient <span className="text-rose-500">*</span></label>
              <SearchableSelect
                required
                value={formData.patient_id}
                onChange={(e) => setFormData(p => ({...p, patient_id: e.target.value}))}
                placeholder="— Choose Registered Patient —"
                searchPlaceholder="Search patients by name, MRN, phone..."
              >
                <option value="">— Choose Registered Patient —</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn} - {p.phone})</option>)}
              </SearchableSelect>
            </div>
            <div>
              <label className={labelCls}>Attending Doctor <span className="text-rose-500">*</span></label>
              <SearchableSelect
                required
                value={formData.doctor_id}
                onChange={(e) => setFormData(p => ({...p, doctor_id: e.target.value}))}
                placeholder="— Choose Doctor —"
                searchPlaceholder="Search doctors by name or specialty..."
              >
                <option value="">— Choose Doctor —</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name} ({d.specialty} — ${parseFloat(d.consultation_fee || 0).toFixed(2)})</option>)}
              </SearchableSelect>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Date <span className="text-rose-500">*</span></label><input type="date" required value={formData.appointment_date} onChange={(e) => setFormData(p => ({...p, appointment_date: e.target.value}))} className={inputCls} /></div>
              <div>
                <label className={labelCls}>Time Slot <span className="text-rose-500">*</span></label>
                <select required value={formData.slot_time} onChange={(e) => setFormData(p => ({...p, slot_time: e.target.value}))} className={inputCls}>
                  {[['09:00:00','09:00 AM'],['09:30:00','09:30 AM'],['10:00:00','10:00 AM'],['10:30:00','10:30 AM'],['11:00:00','11:00 AM'],['11:30:00','11:30 AM'],['12:00:00','12:00 PM'],['14:00:00','02:00 PM'],['14:30:00','02:30 PM'],['15:00:00','03:00 PM'],['15:30:00','03:30 PM'],['16:00:00','04:00 PM']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Booking Channel</label>
                <select value={formData.booking_type} onChange={(e) => setFormData(p => ({...p, booking_type: e.target.value}))} className={inputCls}>
                  <option value="walk_in">Walk-in</option>
                  <option value="telephone">Telephone</option>
                  <option value="front_desk">Front Desk</option>
                  <option value="follow_up">Follow-up</option>
                </select>
              </div>
              <div><label className={labelCls}>Reason / Symptoms</label><input type="text" value={formData.reason} onChange={(e) => setFormData(p => ({...p, reason: e.target.value}))} placeholder="e.g. Fever, Cough" className={inputCls} /></div>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}
