'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  HeartHandshake, MessageSquare, Star, 
  CheckCircle2, Clock, Calendar, ShieldAlert, AlertCircle 
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect, SearchInput, Pagination, usePagination, PrerequisiteAlert } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function CRMPage() {
  const [data, setData] = useState({ feedbacks: [], complaints: [], followups: [], communications: [] });
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('complaints');
  const [ticketSearch, setTicketSearch] = useState('');
  const [fbSearch, setFbSearch] = useState('');
  const [fuSearch, setFuSearch] = useState('');


  // Modals
  const [isComplaintModalOpen, setIsComplaintModalOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');

  // Complaint Form
  const [complaintForm, setComplaintForm] = useState({
    patient_id: '',
    subject: '',
    description: '',
    priority: 'medium',
  });

  // Feedback Form
  const [feedbackForm, setFeedbackForm] = useState({
    patient_id: '',
    rating: 5,
    category: 'doctor',
    comments: 'Excellent consultation care and friendly staff',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleLogFollowupContact = async (followup) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_communication',
          patient_id: followup.patient_id,
          communication_type: 'Follow-up Reminder',
          message_template: followup.follow_up_instructions || 'Scheduled clinical follow-up reminder',
          recipient: followup.patient_phone || followup.mrn,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to log patient follow-up communication');
      } else {
        setSuccessMsg(`Follow-up reminder logged for ${followup.patient_name} (${followup.patient_phone || followup.mrn}).`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchCRMData();
      }
    } catch (err) {
      setError('Failed to log patient communication: ' + err.message);
    }
  };

  const fetchCRMData = useCallback(async () => {
    try {
      setLoading(true);
      const [crmRes, patRes] = await Promise.all([
        fetch('/api/crm?type=all'),
        fetch('/api/patients?limit=100'),
      ]);
      const [crmJson, patJson] = await Promise.all([
        crmRes.json(),
        patRes.json(),
      ]);
      if (crmJson.success) setData(crmJson.data || {});
      if (patJson.success) setPatients(patJson.data.patients || []);
    } catch (err) {
      console.error('Error fetching CRM data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCRMData();
  }, [fetchCRMData]);

  const handleCreateComplaint = async (e) => {
    e.preventDefault();
    setError('');
    if (patients.length === 0) return setError('No patients available. Please register a patient first.');
    if (!complaintForm.patient_id) return setError('Please select a patient.');
    setSubmitting(true);
    try {
      const res = await fetch('/api/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complaint',
          ...complaintForm,
          patient_id: parseInt(complaintForm.patient_id, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(extractFriendlyError(json, 'Failed to submit complaint'));
      } else {
        setIsComplaintModalOpen(false);
        fetchCRMData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFeedback = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'feedback',
          ...feedbackForm,
          patient_id: parseInt(feedbackForm.patient_id, 10),
          rating: parseInt(feedbackForm.rating, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to submit feedback');
      } else {
        setIsFeedbackModalOpen(false);
        fetchCRMData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveTicket = async (ticketId) => {
    setError('');
    try {
      const res = await fetch('/api/crm', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticket_id: ticketId,
          status: 'resolved',
          resolution_notes: resolutionNotes || 'Resolved with patient follow-up',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to resolve complaint ticket');
        return;
      }
      setSelectedTicket(null);
      setResolutionNotes('');
      setSuccessMsg('Complaint ticket resolved successfully.');
      setTimeout(() => setSuccessMsg(''), 4000);
      fetchCRMData();
    } catch (err) {
      setError('Resolution error: ' + err.message);
    }
  };


  const filteredComplaints = useMemo(() => {
    const list = data.complaints || [];
    return list.filter(c => {
      const q = ticketSearch.toLowerCase();
      return !ticketSearch ||
        (c.ticket_number && c.ticket_number.toLowerCase().includes(q)) ||
        (c.subject && c.subject.toLowerCase().includes(q)) ||
        (c.patient_name && c.patient_name.toLowerCase().includes(q)) ||
        (c.description && c.description.toLowerCase().includes(q));
    });
  }, [data.complaints, ticketSearch]);

  const filteredFeedbacks = useMemo(() => {
    const list = data.feedbacks || [];
    return list.filter(f => {
      const q = fbSearch.toLowerCase();
      return !fbSearch ||
        (f.patient_name && f.patient_name.toLowerCase().includes(q)) ||
        (f.comments && f.comments.toLowerCase().includes(q)) ||
        (f.category && f.category.toLowerCase().includes(q));
    });
  }, [data.feedbacks, fbSearch]);

  const filteredFollowups = useMemo(() => {
    const list = data.followups || [];
    return list.filter(fu => {
      const q = fuSearch.toLowerCase();
      return !fuSearch ||
        (fu.patient_name && fu.patient_name.toLowerCase().includes(q)) ||
        (fu.mrn && fu.mrn.toLowerCase().includes(q)) ||
        (fu.doctor_name && fu.doctor_name.toLowerCase().includes(q));
    });
  }, [data.followups, fuSearch]);

  const ticketPagination = usePagination(filteredComplaints, 25);
  const fbPagination = usePagination(filteredFeedbacks, 25);
  const fuPagination = usePagination(filteredFollowups, 25);

  const tabs = [
    { id: 'complaints', label: 'Complaint Tickets', badge: data.complaints?.length || undefined },
    { id: 'feedbacks', label: 'Patient Feedbacks', badge: data.feedbacks?.length || undefined },
    { id: 'followups', label: 'Clinical Follow-up Queue', badge: data.followups?.length || undefined },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          stacked
          title="CRM, Patient Feedback & Grievance Tickets"
          subtitle="Workflow H: Patient satisfaction ratings, formal complaint resolution tracking and doctor follow-up schedules"
          breadcrumb="Operations / CRM"
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="outline" size="md" onClick={() => setIsFeedbackModalOpen(true)}>
                <Star className="w-4 h-4 mr-1 text-amber-500" /> Log Patient Rating
              </Button>
              <Button variant="primary" size="md" onClick={() => setIsComplaintModalOpen(true)}>
                <ShieldAlert className="w-4 h-4 mr-1" /> Open Complaint Ticket
              </Button>
            </div>
          }
        />

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab 1: Complaints */}
        {activeTab === 'complaints' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                placeholder="Search complaint tickets by #, subject, patient name, description..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[880px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Ticket #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Subject & Grievance</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">Priority</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient Name & Phone</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="6" className="py-12 text-center">
                          <LoadingSpinner text="Loading tickets..." />
                        </td>
                      </tr>
                    ) : ticketPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-6">
                          <EmptyState
                            icon={ShieldAlert}
                            title="No complaint tickets found"
                            description="Click 'Open Complaint Ticket' to log patient service grievances."
                            action={
                              <Button variant="primary" size="sm" onClick={() => setIsComplaintModalOpen(true)}>
                                <ShieldAlert className="w-4 h-4 mr-1" /> Open Complaint Ticket
                              </Button>
                            }
                          />
                        </td>
                      </tr>
                    ) : (
                      ticketPagination.paginatedItems.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">
                            {c.ticket_number}
                          </td>
                          <td className="py-2.5 px-4 max-w-sm">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 block truncate">{c.subject}</span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">{c.description}</span>
                          </td>
                          <td className="py-2.5 px-4">
                            <Badge variant={c.priority === 'urgent' ? 'danger' : 'warning'}>{c.priority}</Badge>
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-medium text-slate-800 dark:text-slate-200 block">{c.patient_name}</span>
                            <span className="text-[10px] text-slate-400">{c.patient_phone}</span>
                          </td>
                          <td className="py-2.5 px-4">
                            <Badge variant={c.status === 'resolved' ? 'success' : 'default'}>{c.status}</Badge>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {c.status !== 'resolved' ? (
                              <Button variant="primary" size="sm" onClick={() => setSelectedTicket(c)}>
                                Resolve
                              </Button>
                            ) : (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Resolved
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={ticketPagination.page}
                totalPages={ticketPagination.totalPages}
                total={ticketPagination.total}
                limit={ticketPagination.limit}
                onPageChange={ticketPagination.setPage}
                onLimitChange={ticketPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 2: Feedbacks */}
        {activeTab === 'feedbacks' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={fbSearch}
                onChange={(e) => setFbSearch(e.target.value)}
                placeholder="Search patient feedbacks by name, category, or review text..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[850px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient Name</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Rating</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Category</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[220px]">Review Comments</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right">Date</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {fbPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-8">
                          <EmptyState icon={Star} title="No feedback logged" description="Patient reviews and satisfaction ratings will appear here." />
                        </td>
                      </tr>
                    ) : (
                      fbPagination.paginatedItems.map((f) => (
                        <tr key={f.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                            {f.patient_name}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex text-amber-400">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star key={i} className={`w-3.5 h-3.5 ${i < f.rating ? 'fill-current' : 'text-slate-200 dark:text-slate-700'}`} />
                              ))}
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <Badge variant="default">{f.category}</Badge>
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 italic">
                            &quot;{f.comments || 'No comment text provided'}&quot;
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-500 dark:text-slate-400">
                            {f.feedback_date}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <Button variant="outline" size="xs" onClick={() => window.print()} title="Print Feedback Review">
                              Print
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={fbPagination.page}
                totalPages={fbPagination.totalPages}
                total={fbPagination.total}
                limit={fbPagination.limit}
                onPageChange={fbPagination.setPage}
                onLimitChange={fbPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 3: Clinical Follow-up Queue */}
        {activeTab === 'followups' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={fuSearch}
                onChange={(e) => setFuSearch(e.target.value)}
                placeholder="Search follow-ups by patient, MRN, or doctor..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[880px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Scheduled Date</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient Name</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Contact Phone</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Doctor</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Doctor Advice / Follow-up Notes</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {fuPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-6">
                          <EmptyState icon={Clock} title="No scheduled follow-ups" description="Patient follow-up advice recorded during consultations will show here." />
                        </td>
                      </tr>
                    ) : (
                      fuPagination.paginatedItems.map((f) => (
                        <tr key={f.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{f.follow_up_date}</td>
                          <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{f.patient_name} ({f.mrn})</td>
                          <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">{f.patient_phone}</td>
                          <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">{f.doctor_name}</td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{f.follow_up_instructions || 'Routine review'}</td>
                          <td className="py-2.5 px-4 text-right">
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => handleLogFollowupContact(f)}
                              title="Log Follow-up Reminder"
                            >
                              Contact
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={fuPagination.page}
                totalPages={fuPagination.totalPages}
                total={fuPagination.total}
                limit={fuPagination.limit}
                onPageChange={fuPagination.setPage}
                onLimitChange={fuPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* 1. Open Complaint Modal */}
        <Modal
          isOpen={isComplaintModalOpen}
          onClose={() => setIsComplaintModalOpen(false)}
          title="Open Patient Grievance / Complaint Ticket"
          subtitle="Tracks clinical or service complaints until formal resolution"
          size="md"
        >
          <PrerequisiteAlert
            items={[
              patients.length === 0 ? { message: 'No patients available. Please register a patient first.', href: '/patients', linkLabel: 'Register Patient', module: 'patients' } : null,
            ]}
          />
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateComplaint} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Patient *</label>
              <SearchableSelect
                required
                value={complaintForm.patient_id}
                onChange={(e) => setComplaintForm({ ...complaintForm, patient_id: e.target.value })}
                placeholder="-- Choose Patient --"
                searchPlaceholder="Search patients by name or MRN..."
              >
                <option value="">-- Choose Patient --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn})</option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label className={labelCls}>Subject / Issue Summary *</label>
              <input
                type="text"
                required
                value={complaintForm.subject}
                onChange={(e) => setComplaintForm({ ...complaintForm, subject: e.target.value })}
                placeholder="e.g. Excessive waiting time at pharmacy"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Urgency Priority</label>
              <select
                value={complaintForm.priority}
                onChange={(e) => setComplaintForm({ ...complaintForm, priority: e.target.value })}
                className={`${inputCls} font-semibold`}
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Detailed Description *</label>
              <textarea
                required
                rows={3}
                value={complaintForm.description}
                onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })}
                className={inputCls}
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsComplaintModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Log Ticket
              </Button>
            </div>
          </form>
        </Modal>

        {/* 2. Resolve Ticket Modal */}
        <Modal
          isOpen={!!selectedTicket}
          onClose={() => setSelectedTicket(null)}
          title={selectedTicket ? `Resolve Ticket - ${selectedTicket.ticket_number}` : ''}
          subtitle="Document resolution action taken with patient"
          size="md"
        >
          {selectedTicket && (
            <div className="space-y-4 text-xs">
              <div className="p-3 bg-slate-50 dark:bg-[#0E1B33]/40 border border-slate-200 dark:border-navy-700 rounded-lg space-y-1">
                <p className="text-slate-900 dark:text-slate-100"><strong>Subject:</strong> {selectedTicket.subject}</p>
                <p className="text-slate-600 dark:text-slate-400">{selectedTicket.description}</p>
              </div>

              <div>
                <label className={labelCls}>Resolution Actions & Notes *</label>
                <textarea
                  required
                  rows={3}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="e.g. Contacted patient via phone, apologized for delay, provided dedicated dispenser..."
                  className={inputCls}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
                <Button variant="outline" size="sm" onClick={() => setSelectedTicket(null)}>Cancel</Button>
                <Button variant="primary" size="sm" onClick={() => handleResolveTicket(selectedTicket.id)}>
                  Mark Ticket Resolved
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </AppLayout>
  );
}
