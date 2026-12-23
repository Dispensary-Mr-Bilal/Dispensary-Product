'use client';
import { useState, useEffect, useMemo } from 'react';
import { Ticket, UserCheck, PhoneCall, CheckCircle2, AlertTriangle, Printer, Clock, Eye, ShieldCheck, FileText } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, StatCard, EmptyState, LoadingSpinner, SearchableSelect, SearchInput, Pagination, usePagination, PrerequisiteAlert } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { PrintPatientSlip, PrintVisitReceipt } from '@/components/print/PrintTemplates';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function ReceptionQueuePage() {
  const [queues, setQueues] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [printToken, setPrintToken] = useState(null);
  const [isReprintMode, setIsReprintMode] = useState(false);
  const [existingTokenConflict, setExistingTokenConflict] = useState(null);

  // Independent Generate Patient Slip modal & print state
  const [isSlipModalOpen, setIsSlipModalOpen] = useState(false);
  const [slipForm, setSlipForm] = useState({ patient_id: '', doctor_id: '' });
  const [slipSubmitting, setSlipSubmitting] = useState(false);
  const [slipError, setSlipError] = useState('');
  const [printSlipData, setPrintSlipData] = useState(null);
  const [isSlipReprint, setIsSlipReprint] = useState(false);
  const [formData, setFormData] = useState({ patient_id: '', doctor_id: '', department: 'General OPD', priority: 'normal' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');


  const fetchQueues = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/reception');
      const json = await res.json();
      if (json.success) setQueues(json.data || []);
    } catch (err) { console.error('Error:', err); }
    finally { setLoading(false); }
  };

  const fetchMeta = async () => {
    try {
      const [docRes, patRes] = await Promise.all([fetch('/api/doctors'), fetch('/api/patients?limit=100')]);
      const [dj, pj] = await Promise.all([docRes.json(), patRes.json()]);
      if (dj.success) setDoctors(dj.data || []);
      if (pj.success) setPatients(pj.data.patients || []);
    } catch (err) { console.error('Error:', err); }
  };

  useEffect(() => { fetchMeta(); fetchQueues(); }, []);

  const missingPrerequisites = [
    patients.length === 0 ? { message: 'No patients available. Please register a patient first.', href: '/patients', linkLabel: 'Register Patient', module: 'patients' } : null,
    doctors.length === 0 ? { message: 'No doctors available. Please register a doctor first.', href: '/doctors', linkLabel: 'Register Doctor', module: 'doctors' } : null,
  ].filter(Boolean);

  const handleCheckIn = async (e) => {
    e.preventDefault();
    setError('');
    setExistingTokenConflict(null);
    if (missingPrerequisites.length > 0) return setError(missingPrerequisites[0].message);
    if (!formData.patient_id) return setError('Please select a patient.');
    if (!formData.doctor_id) return setError('Please select a doctor.');
    setSubmitting(true);
    try {
      const res = await fetch('/api/reception', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, patient_id: parseInt(formData.patient_id, 10), doctor_id: parseInt(formData.doctor_id, 10) }),
      });
      const json = await res.json();
      if (res.status === 409 && json?.errors?.existingQueue) {
        setExistingTokenConflict(json.errors.existingQueue);
        setError(json.message || 'Patient already has an active token for this doctor today.');
        return;
      }
      if (!res.ok || !json.success) {
        setError(extractFriendlyError(json, 'Check-in failed'));
      } else {
        setIsCheckInOpen(false);
        const selPat = patients.find(p => p.id === parseInt(formData.patient_id, 10));
        const selDoc = doctors.find(d => d.id === parseInt(formData.doctor_id, 10));
        const receipt = json.data.receipt || {
          id: json.data.id,
          token_number: json.data.tokenNumber,
          patient_name: `${selPat?.first_name || ''} ${selPat?.last_name || ''}`.trim(),
          mrn: selPat?.mrn,
          patient_phone: selPat?.phone,
          gender: selPat?.gender,
          doctor_name: selDoc?.full_name,
          specialty: selDoc?.specialty,
          room_number: selDoc?.room_number,
          consultation_fee: selDoc?.consultation_fee,
          department: formData.department,
          priority: formData.priority,
          queue_date: new Date().toISOString().split('T')[0],
          created_at: new Date().toISOString(),
          benefit_eligible: selPat?.benefit_eligible,
          benefit: selPat?.benefit,
          benefit_relationship_label: selPat?.benefit_relationship_label,
          benefit_employee_code: selPat?.benefit_employee_code,
          benefit_employee_name: selPat?.benefit_employee_name,
        };
        setIsReprintMode(false);
        setPrintToken(receipt);
        setFormData({ patient_id: '', doctor_id: '', department: 'General OPD', priority: 'normal' });
        fetchQueues();
      }
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  const handleQueueAction = async (id, action) => {
    try {
      await fetch(`/api/reception/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      fetchQueues();
    } catch (err) { console.error('Error:', err); }
  };

  const handleOpenRowPatientSlip = async (q) => {
    try {
      const res = await fetch(`/api/patients/${q.patient_id}?slip=1&queueId=${q.id}`);
      const json = await res.json();
      if (res.ok && json.success && json.data?.slip) {
        setIsSlipReprint(true);
        setPrintSlipData(json.data.slip);
      } else {
        setError(json.message || 'Unable to load patient clinical slip');
      }
    } catch (err) {
      setError(err.message || 'Network error loading patient slip');
    }
  };

  const handleGenerateSlipSubmit = async (e) => {
    e.preventDefault();
    setSlipError('');
    if (!slipForm.patient_id) {
      setSlipError('Please select a registered patient.');
      return;
    }
    setSlipSubmitting(true);
    try {
      const res = await fetch(`/api/patients/${parseInt(slipForm.patient_id, 10)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_slip',
          doctor_id: slipForm.doctor_id ? parseInt(slipForm.doctor_id, 10) : null,
          mode: 'generate',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data?.slip) {
        setSlipError(extractFriendlyError(json, 'Failed to generate patient clinical slip'));
        return;
      }
      setIsSlipModalOpen(false);
      setIsSlipReprint(!json.data.createdNewVisit);
      setPrintSlipData(json.data.slip);
      setSlipForm({ patient_id: '', doctor_id: '' });
    } catch (err) {
      setSlipError(err.message || 'Error generating patient slip');
    } finally {
      setSlipSubmitting(false);
    }
  };

  const waitingList = queues.filter(q => q.status === 'waiting' || q.status === 'calling');
  const withDoctorList = queues.filter(q => q.status === 'with_doctor');
  const completedList = queues.filter(q => q.status === 'completed');

  const filteredQueues = useMemo(() => {
    return queues.filter(q => {
      const query = search.toLowerCase();
      const matchSearch = !search ||
        (q.token_number && q.token_number.toLowerCase().includes(query)) ||
        (q.patient_name && q.patient_name.toLowerCase().includes(query)) ||
        (q.mrn && q.mrn.toLowerCase().includes(query)) ||
        (q.doctor_name && q.doctor_name.toLowerCase().includes(query));

      const matchStatus = statusFilter === 'ALL' || q.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [queues, search, statusFilter]);

  const {
    page,
    setPage,
    limit,
    setLimit,
    total,
    totalPages,
    paginatedItems: paginatedQueues,
  } = usePagination(filteredQueues, 25);


  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          stacked
          title="Token & Reception Queue"
          subtitle="Automated token generation, patient prioritization and queue transitions"
          breadcrumb={['Clinical', 'Reception']}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="primary" onClick={() => { setError(''); setExistingTokenConflict(null); setIsCheckInOpen(true); }}>
                <Ticket className="w-4 h-4 mr-1.5" /> Generate Token
              </Button>
              <Button variant="outline" onClick={() => { setSlipError(''); setIsSlipModalOpen(true); }}>
                <FileText className="w-4 h-4 mr-1.5 text-[#1E2460] dark:text-[#087F8C]" /> Generate Patient Slip
              </Button>
            </div>
          }
        />

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Waiting" value={waitingList.length} icon={Clock} color="amber" subtext="Patients in queue" />
          <StatCard label="With Doctor" value={withDoctorList.length} icon={UserCheck} color="teal" subtext="In consultation" />
          <StatCard label="Completed" value={completedList.length} icon={CheckCircle2} color="emerald" subtext="Seen today" />
        </div>

        {/* Live Chamber Display */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 text-white rounded-2xl p-6 border border-slate-800 shadow-xl">
          <div className="flex justify-between items-center mb-4 border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-teal-300">Live Doctor Chamber Display</h2>
            </div>
            <span className="text-xs text-slate-400 font-mono">{new Date().toLocaleDateString()}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {withDoctorList.length > 0 ? withDoctorList.map((q) => (
              <div key={q.id} className="bg-slate-800/90 rounded-xl p-4 border border-[#087F8C]/40 shadow-inner">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-[#087F8C] font-semibold">{q.room_number || 'Chamber'}</span>
                  <Badge variant="primary">With Doctor</Badge>
                </div>
                <div className="text-[22px] font-black text-white font-mono">{q.token_number}</div>
                <p className="text-xs font-bold text-slate-200 mt-1 truncate">{q.patient_name}</p>
                <p className="text-xs text-[#087F8C] truncate">{q.doctor_name}</p>
              </div>
            )) : (
              <div className="col-span-full py-4 text-center text-xs text-slate-400">No patient currently in consultation. Waiting tokens appear here when called.</div>
            )}
          </div>
        </div>


        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search queue by token #, patient name, MRN, doctor..."
            className="flex-1 w-full"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
            aria-label="Filter by queue status"
          >
            <option value="ALL">All Queue Statuses</option>
            <option value="waiting">Waiting</option>
            <option value="calling">Calling</option>
            <option value="with_doctor">With Doctor</option>
            <option value="completed">Completed</option>
            <option value="hold">On Hold</option>
          </select>
        </div>

        {/* Queue Table */}
        <Card title={`Active Queue (${queues.length} total today)`} noPadding>
          <div className="overflow-x-auto rounded-[14px]">
            <table className="w-full text-left text-xs min-w-[880px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-700 bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px]">
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[90px]">Token #</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[180px]">Patient</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[180px]">Doctor & Room</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[100px]">Priority</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[110px]">Status</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[100px]">Wait Time</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[140px] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr><td colSpan="7" className="py-16 text-center"><LoadingSpinner size="lg" className="mx-auto" /></td></tr>
                ) : paginatedQueues.length === 0 ? (
                  <tr><td colSpan="7"><EmptyState icon={Ticket} title="No patients in queue" description="Check-in a patient to issue their first token." /></td></tr>
                ) : paginatedQueues.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors h-[52px]">
                    <td className="px-3.5 py-2.5 font-mono text-base font-extrabold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{q.token_number}</td>
                    <td className="px-3.5 py-2.5">
                      <span className="font-bold text-slate-900 dark:text-slate-100 block">{q.patient_name}</span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{q.mrn} • {q.gender}</span>
                      {q.benefit_eligible && (
                        <span className="inline-flex items-center gap-1 mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                          <ShieldCheck className="w-3 h-3" />
                          {q.patient_category === 'clinic_employee' ? 'Employee Free' : `Family Free (${q.benefit_relationship_label || 'Dependent'})`}
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block text-xs">{q.doctor_name}</span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">{q.department} ({q.room_number})</span>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <Badge variant={q.priority === 'emergency' ? 'danger' : q.priority === 'elderly' ? 'primary' : q.priority === 'vip' ? 'primary' : 'default'}>
                        {q.priority}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <Badge variant={q.status === 'with_doctor' ? 'primary' : q.status === 'calling' ? 'warning' : q.status === 'completed' ? 'success' : q.status === 'hold' ? 'danger' : 'default'}>
                        {q.status?.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-600 dark:text-slate-400 text-xs whitespace-nowrap">{q.wait_time_minutes ? `${q.wait_time_minutes} min` : '—'}</td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {q.status === 'waiting' && <Button variant="primary" size="sm" onClick={() => handleQueueAction(q.id, 'call')}><PhoneCall className="w-3 h-3" /> Call</Button>}
                        {q.status === 'calling' && (<><Button variant="primary" size="sm" onClick={() => handleQueueAction(q.id, 'with_doctor')}>In Chamber</Button><Button variant="outline" size="sm" onClick={() => handleQueueAction(q.id, 'hold')}>Hold</Button></>)}
                        {q.status === 'with_doctor' && <Button variant="outline" size="sm" onClick={() => handleQueueAction(q.id, 'complete')}><CheckCircle2 className="w-3 h-3 text-emerald-600" /> Complete</Button>}
                        {q.status === 'hold' && <Button variant="outline" size="sm" onClick={() => handleQueueAction(q.id, 'recall')}>Recall</Button>}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => { setIsReprintMode(true); setPrintToken(q); }}
                          title="View or Reprint Saved Token Slip"
                        >
                          <Printer className="w-3 h-3 mr-1" /> Token
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenRowPatientSlip(q)}
                          title="Print or Reprint Clinical Patient Slip for this Visit"
                        >
                          <FileText className="w-3 h-3 mr-1 text-[#1E2460] dark:text-[#087F8C]" /> Slip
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

        {/* Check-in & Generate Token Modal */}
        <Modal isOpen={isCheckInOpen} onClose={() => { setIsCheckInOpen(false); setError(''); setExistingTokenConflict(null); }} title="Generate Queue Token" size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setIsCheckInOpen(false)}>Cancel</Button>
              {existingTokenConflict ? (
                <Button
                  variant="primary"
                  onClick={() => {
                    const existing = existingTokenConflict;
                    setIsCheckInOpen(false);
                    setIsReprintMode(true);
                    setPrintToken(existing);
                  }}
                >
                  <Printer className="w-3.5 h-3.5 mr-1" /> Reprint Token ({existingTokenConflict.token_number})
                </Button>
              ) : (
                <Button variant="primary" loading={submitting} disabled={missingPrerequisites.length > 0} onClick={handleCheckIn}>
                  Issue Token Slip
                </Button>
              )}
            </>
          }
        >
          <PrerequisiteAlert items={missingPrerequisites} />
          {error && <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /><span>{error}</span></div>}
          <form onSubmit={handleCheckIn} className="space-y-4">
            <div>
              <label className={labelCls}>Select Patient <span className="text-rose-500">*</span></label>
              <SearchableSelect
                required
                value={formData.patient_id}
                onChange={(e) => setFormData(p => ({...p, patient_id: e.target.value}))}
                placeholder="— Choose Patient —"
                searchPlaceholder="Search patients by name or MRN..."
              >
                <option value="">— Choose Patient —</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name} ({p.mrn}){p.benefit_eligible ? ` • ${p.patient_category === 'clinic_employee' ? 'Employee Free' : 'Family Free'}` : ''}
                  </option>
                ))}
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
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name} ({d.specialty})</option>)}
              </SearchableSelect>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Department</label><input type="text" value={formData.department} onChange={(e) => setFormData(p => ({...p, department: e.target.value}))} className={inputCls} /></div>
              <div>
                <label className={labelCls}>Priority</label>
                <select value={formData.priority} onChange={(e) => setFormData(p => ({...p, priority: e.target.value}))} className={inputCls}>
                  <option value="normal">Normal</option>
                  <option value="emergency">Emergency</option>
                  <option value="elderly">Elderly / Disabled</option>
                  <option value="vip">VIP</option>
                </select>
              </div>
            </div>
          </form>
        </Modal>

        {/* Token & Patient Visit Receipt Print Modal */}
        <Modal
          isOpen={!!printToken}
          onClose={() => setPrintToken(null)}
          title={isReprintMode ? 'Queue Token & Visit Receipt (Reprint)' : 'Queue Token & Visit Receipt'}
          size="md"
        >
          <PrintVisitReceipt
            visit={printToken}
            isReprint={isReprintMode}
            onClose={() => setPrintToken(null)}
          />
        </Modal>

        {/* Standalone Generate Clinical Patient Slip Selector Modal */}
        <Modal
          isOpen={isSlipModalOpen}
          onClose={() => { setIsSlipModalOpen(false); setSlipError(''); }}
          title="Generate Clinical Patient Slip"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setIsSlipModalOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={slipSubmitting} disabled={patients.length === 0} onClick={handleGenerateSlipSubmit}>
                <FileText className="w-3.5 h-3.5 mr-1" /> Generate Slip (No Token)
              </Button>
            </>
          }
        >
          {patients.length === 0 && (
            <PrerequisiteAlert items={[{ message: 'No patients available. Please register a patient first.', href: '/patients', linkLabel: 'Register Patient', module: 'patients' }]} />
          )}
          {slipError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" /><span>{slipError}</span>
            </div>
          )}
          <form onSubmit={handleGenerateSlipSubmit} className="space-y-4">
            <div>
              <label className={labelCls}>Select Registered Patient <span className="text-rose-500">*</span></label>
              <SearchableSelect
                required
                value={slipForm.patient_id}
                onChange={(e) => setSlipForm((p) => ({ ...p, patient_id: e.target.value }))}
                placeholder="— Choose Patient —"
                searchPlaceholder="Search patients by name or MRN..."
              >
                <option value="">— Choose Patient —</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name} ({p.mrn}){p.benefit_eligible ? ` • ${p.patient_category === 'clinic_employee' ? 'Employee Free' : 'Family Free'}` : ''}
                  </option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className={labelCls}>Attending Doctor (Optional)</label>
              <SearchableSelect
                value={slipForm.doctor_id}
                onChange={(e) => setSlipForm((p) => ({ ...p, doctor_id: e.target.value }))}
                placeholder="— Auto-match active visit or primary doctor —"
                searchPlaceholder="Search doctors by name or specialty..."
              >
                <option value="">— Auto-match active visit or primary doctor —</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name} ({d.specialty})</option>)}
              </SearchableSelect>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Prepares the clinical OPD slip using existing patient/visit data without generating a queue token or invoice.
            </p>
          </form>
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
      </div>
    </AppLayout>
  );
}
