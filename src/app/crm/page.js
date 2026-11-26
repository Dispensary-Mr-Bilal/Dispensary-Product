'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  HeartHandshake, MessageSquare, Star, 
  CheckCircle2, Clock, Calendar, ShieldAlert, AlertCircle 
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function CRMPage() {
  const [data, setData] = useState({ feedbacks: [], complaints: [], followups: [], communications: [] });
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('complaints');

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
        setError(json.message || 'Failed to submit complaint');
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
    try {
      await fetch('/api/crm', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticket_id: ticketId,
          status: 'resolved',
          resolution_notes: resolutionNotes || 'Resolved with patient follow-up',
        }),
      });
      setSelectedTicket(null);
      setResolutionNotes('');
      fetchCRMData();
    } catch (err) {
      console.error('Resolution error:', err);
    }
  };

  const tabs = [
    { id: 'complaints', label: 'Complaint Tickets', badge: data.complaints?.length || undefined },
    { id: 'feedbacks', label: 'Patient Feedbacks', badge: data.feedbacks?.length || undefined },
    { id: 'followups', label: 'Clinical Follow-up Queue', badge: data.followups?.length || undefined },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="CRM, Patient Feedback & Grievance Tickets"
          subtitle="Workflow H: Patient satisfaction ratings, formal complaint resolution tracking and doctor follow-up schedules"
          breadcrumb="Operations / CRM"
          actions={
            <div className="flex items-center gap-2">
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

        {/* Tab 1: Complaints */}
        {activeTab === 'complaints' && (
          <div className="space-y-4">
            {loading ? (
              <div className="py-12 flex justify-center">
                <LoadingSpinner text="Loading tickets..." />
              </div>
            ) : data.complaints?.length === 0 ? (
              <Card>
                <EmptyState
                  icon={ShieldAlert}
                  title="No active complaints filed"
                  description="Click 'Open Complaint Ticket' to log patient service grievances."
                  action={
                    <Button variant="primary" size="sm" onClick={() => setIsComplaintModalOpen(true)}>
                      <ShieldAlert className="w-4 h-4 mr-1" /> Open Complaint Ticket
                    </Button>
                  }
                />
              </Card>
            ) : (
              data.complaints?.map((c) => (
                <Card key={c.id} className="hover:border-slate-300 dark:hover:border-slate-600 transition-colors">
                  <div className="flex justify-between items-start mb-2 border-b border-slate-100 dark:border-navy-800 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm">{c.ticket_number}</span>
                      <Badge variant={c.priority === 'urgent' ? 'danger' : 'warning'}>{c.priority}</Badge>
                    </div>
                    <Badge variant={c.status === 'resolved' ? 'success' : 'default'}>{c.status}</Badge>
                  </div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">{c.subject}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">{c.description}</p>
                  <div className="pt-2 border-t border-slate-100 dark:border-navy-800 flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
                    <span>Patient: <strong className="text-slate-800 dark:text-slate-200">{c.patient_name}</strong> ({c.patient_phone})</span>
                    {c.status !== 'resolved' ? (
                      <Button variant="primary" size="sm" onClick={() => setSelectedTicket(c)}>
                        Resolve Ticket
                      </Button>
                    ) : (
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Resolved: {c.resolution_notes}
                      </span>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {/* Tab 2: Feedbacks */}
        {activeTab === 'feedbacks' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.feedbacks?.length === 0 ? (
              <div className="col-span-full">
                <Card>
                  <EmptyState icon={Star} title="No feedback logged" description="Patient reviews and satisfaction ratings will appear here." />
                </Card>
              </div>
            ) : (
              data.feedbacks?.map((f) => (
                <Card key={f.id}>
                  <div className="flex justify-between items-center mb-2">
                    <div className="flex text-amber-400">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`w-4 h-4 ${i < f.rating ? 'fill-current' : 'text-slate-200 dark:text-slate-700'}`} />
                      ))}
                    </div>
                    <Badge variant="default">{f.category}</Badge>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 italic mb-3">&quot;{f.comments || 'No comment text provided'}&quot;</p>
                  <div className="pt-2 border-t border-slate-100 dark:border-navy-800 flex justify-between items-center text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{f.patient_name}</span>
                    <span className="font-mono">{f.feedback_date}</span>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Clinical Follow-up Queue */}
        {activeTab === 'followups' && (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">Scheduled Date</th>
                    <th className="py-3 px-4">Patient Name</th>
                    <th className="py-3 px-4">Contact Phone</th>
                    <th className="py-3 px-4">Doctor</th>
                    <th className="py-3 px-4">Doctor Advice / Follow-up Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.followups?.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-6">
                        <EmptyState icon={Clock} title="No scheduled follow-ups" description="Patient follow-up advice recorded during consultations will show here." />
                      </td>
                    </tr>
                  ) : (
                    data.followups?.map((f) => (
                      <tr key={f.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{f.follow_up_date}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{f.patient_name} ({f.mrn})</td>
                        <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">{f.patient_phone}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">{f.doctor_name}</td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{f.follow_up_instructions || 'Routine review'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* 1. Open Complaint Modal */}
        <Modal
          isOpen={isComplaintModalOpen}
          onClose={() => setIsComplaintModalOpen(false)}
          title="Open Patient Grievance / Complaint Ticket"
          subtitle="Tracks clinical or service complaints until formal resolution"
          size="md"
        >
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
