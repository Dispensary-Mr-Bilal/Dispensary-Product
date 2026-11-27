'use client';
import { useState, useEffect } from 'react';
import { Stethoscope, UserPlus, Clock, AlertCircle } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, SearchableSelect } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const DEPARTMENTS = [
  'General OPD','Internal Medicine','Pediatrics','Cardiology',
  'Orthopedics','Dermatology','Gynecology & Obstetrics','ENT','Ophthalmology'
];

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isRosterModalOpen, setIsRosterModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '', qualification: 'MBBS, FCPS', department: 'General OPD',
    specialty: 'General Physician', consultation_fee: 30, room_number: 'Room 101',
    phone: '', email: '', is_active: 1,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
        fetchDoctors();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const setF = (k, v) => setFormData(p => ({ ...p, [k]: v }));

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Doctors, Specialties & Duty Rosters"
          subtitle="Clinical specialists, consultation fees, chamber rooms and scheduling"
          breadcrumb={['Clinical', 'Doctors']}
          actions={
            <Button variant="primary" onClick={() => setIsAddModalOpen(true)}>
              <UserPlus className="w-4 h-4" /> Register Doctor
            </Button>
          }
        />

        {/* Doctors Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3"><LoadingSpinner size="lg" /><p className="text-sm text-slate-500">Loading specialists...</p></div>
        ) : doctors.length === 0 ? (
          <EmptyState icon={Stethoscope} title="No doctors registered" description="Click 'Register Doctor' to add your first specialist." action={<Button variant="primary" onClick={() => setIsAddModalOpen(true)}><UserPlus className="w-4 h-4" /> Register Doctor</Button>} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {doctors.map((doc) => (
              <Card key={doc.id} className="hover:border-teal-300 dark:hover:border-teal-700 transition-all flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-[#087F8C]">
                        <Stethoscope className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">{doc.full_name}</h3>
                        <p className="text-xs text-teal-700 dark:text-[#087F8C] font-medium">{doc.specialty}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded font-bold">{doc.doctor_code}</span>
                  </div>
                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-navy-800 pt-3">
                    <div className="flex justify-between"><span className="text-slate-400 dark:text-slate-500">Department:</span><span className="font-medium text-slate-800 dark:text-slate-200">{doc.department}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400 dark:text-slate-500">Qualification:</span><span className="text-slate-700 dark:text-slate-300">{doc.qualification}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400 dark:text-slate-500">Chamber Room:</span><span className="font-semibold text-slate-800 dark:text-slate-200">{doc.room_number || 'TBA'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400 dark:text-slate-500">Fee:</span><span className="font-bold text-emerald-700 dark:text-emerald-400">Rs. {parseFloat(doc.consultation_fee || 0).toFixed(2)}</span></div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-navy-800">
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Weekly Roster</span>
                      <span className="text-[10px] text-[#087F8C] dark:text-[#087F8C] font-semibold">{doc.rosters?.length || 0} active days</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {doc.rosters?.map((r) => (
                        <span key={r.id} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[10px] font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600">{r.day_of_week.substring(0, 3)}</span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-navy-800 flex justify-between items-center">
                  <span className="text-slate-400 dark:text-slate-500 text-xs">{doc.total_consultations || 0} visits</span>
                  <Button variant="outline" size="sm" onClick={() => { setSelectedDoctor(doc); setIsRosterModalOpen(true); }}>
                    <Clock className="w-3.5 h-3.5" /> View Roster
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Add Doctor Modal */}
        <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Register Clinical Doctor / Specialist" size="md"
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
              <div><label className={labelCls}>Phone</label><input type="text" value={formData.phone} onChange={(e) => setF('phone', e.target.value)} placeholder="+1 (555) 0192" className={inputCls} /></div>
              <div><label className={labelCls}>Email</label><input type="email" value={formData.email} onChange={(e) => setF('email', e.target.value)} placeholder="doctor@clinic.com" className={inputCls} /></div>
            </div>
          </form>
        </Modal>

        {/* Roster Modal */}
        <Modal isOpen={isRosterModalOpen} onClose={() => { setIsRosterModalOpen(false); setSelectedDoctor(null); }} title={selectedDoctor ? `Duty Roster — ${selectedDoctor.full_name}` : ''} size="sm">
          {selectedDoctor && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 dark:bg-[#0E1B33] border border-slate-200 dark:border-navy-700 rounded-lg flex justify-between items-center">
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">{selectedDoctor.specialty}</span>
                  <span className="text-slate-500 dark:text-slate-400 block text-xs">{selectedDoctor.department}</span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">Rs. {parseFloat(selectedDoctor.consultation_fee || 0).toFixed(2)}</span>
                  <span className="text-slate-400 dark:text-slate-500 block text-xs">per consultation</span>
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-navy-700 rounded-lg overflow-hidden">
                {selectedDoctor.rosters?.length > 0 ? selectedDoctor.rosters.map((r) => (
                  <div key={r.id} className="p-3 bg-white dark:bg-[#102746] flex justify-between items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">{r.day_of_week}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${r.status === 'active' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'}`}>
                          {r.status === 'active' ? 'On Duty' : 'On Leave / Off'}
                        </span>
                      </div>
                      <span className="text-slate-500 dark:text-slate-400 block text-xs">{r.room_number || selectedDoctor.room_number}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="font-mono text-slate-700 dark:text-slate-300 font-semibold text-xs">{r.start_time} — {r.end_time}</span>
                        <span className="text-slate-400 dark:text-slate-500 block text-xs">Max: {r.max_patients} patients</span>
                      </div>
                      <Button
                        variant="ghost"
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
                        Toggle Status
                      </Button>
                    </div>
                  </div>
                )) : (
                  <p className="p-4 text-center text-slate-400 dark:text-slate-500 text-sm">No duty rosters scheduled.</p>
                )}
              </div>
            </div>
          )}
        </Modal>
      </div>
    </AppLayout>
  );
}
