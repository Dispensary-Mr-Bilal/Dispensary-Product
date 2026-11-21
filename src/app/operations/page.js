'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  Activity, Plus, Syringe, CheckCircle2, 
  AlertCircle, DollarSign, Clock 
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#10234F] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#08C5CF]/30 focus:border-[#08C5CF] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#10234F] dark:text-slate-300 mb-1.5';

export default function OperationsPage() {
  const [services, setServices] = useState([]);
  const [requests, setRequests] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('requests');

  // Modals
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isAddServiceModalOpen, setIsAddServiceModalOpen] = useState(false);

  // New Service Form
  const [serviceForm, setServiceForm] = useState({
    service_code: '',
    service_name: '',
    department: 'CLINIC',
    charge: '0.00',
    description: '',
  });

  // Request Form
  const [reqForm, setReqForm] = useState({
    patient_id: '',
    service_id: '',
    department: 'Nursing',
    notes: 'Standard procedure administration',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchOperationsData = useCallback(async () => {
    try {
      setLoading(true);
      const [srvRes, reqRes, patRes] = await Promise.all([
        fetch('/api/operations/services'),
        fetch('/api/operations/requests'),
        fetch('/api/patients?limit=100'),
      ]);
      const [srvJson, reqJson, patJson] = await Promise.all([
        srvRes.json(),
        reqJson.json(),
        patJson.json(),
      ]);
      if (srvJson.success) setServices(srvJson.data || []);
      if (reqJson.success) setRequests(reqJson.data || []);
      if (patJson.success) setPatients(patJson.data.patients || []);
    } catch (err) {
      console.error('Error fetching operations data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOperationsData();
  }, [fetchOperationsData]);

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...reqForm,
          patient_id: parseInt(reqForm.patient_id, 10),
          service_id: parseInt(reqForm.service_id, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to submit procedure request');
      } else {
        setSuccessMsg(`Procedure scheduled under ${json.data.requestNumber} and billed under ${json.data.invoiceNumber}`);
        setIsRequestModalOpen(false);
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateService = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/operations/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_code: serviceForm.service_code.trim(),
          service_name: serviceForm.service_name.trim(),
          department: serviceForm.department.trim(),
          charge: parseFloat(serviceForm.charge || 0),
          description: serviceForm.description.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to add service');
      } else {
        setIsAddServiceModalOpen(false);
        setServiceForm({
          service_code: '',
          service_name: '',
          department: 'CLINIC',
          charge: '0.00',
          description: '',
        });
        fetchOperationsData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      await fetch('/api/operations/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      fetchOperationsData();
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const tabs = [
    { id: 'requests', label: 'Procedure Service Requests', badge: requests.length || undefined },
    { id: 'services', label: 'Clinical Services Catalogue', badge: services.length || undefined },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Clinic Operations & Service Procedures"
          subtitle="Nursing procedures, injection administration, wound dressings, nebulization and vaccine tracking"
          breadcrumb="Clinical / Operations"
          actions={
            <div className="flex items-center gap-2">
              <Button variant="outline" size="md" onClick={() => setIsAddServiceModalOpen(true)}>
                <Plus className="w-4 h-4 mr-1.5 text-[#08C5CF]" /> Add Service
              </Button>
              <Button variant="primary" size="md" onClick={() => setIsRequestModalOpen(true)}>
                <Syringe className="w-4 h-4 mr-1.5" /> Request Clinical Procedure
              </Button>
            </div>
          }
        />

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {/* Tab 1: Requests */}
        {activeTab === 'requests' && (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">Request #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Patient Information</th>
                    <th className="py-3 px-4">Procedure Service</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4 text-right">Fee ($)</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan="8" className="text-center py-10">
                        <LoadingSpinner text="Loading service requests..." />
                      </td>
                    </tr>
                  ) : requests.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-6">
                        <EmptyState
                          icon={Activity}
                          title="No procedure requests active"
                          description="Click 'Request Clinical Procedure' to queue dressing, injection, or vaccination."
                          action={
                            <Button variant="primary" size="sm" onClick={() => setIsRequestModalOpen(true)}>
                              <Syringe className="w-4 h-4 mr-1.5" /> Request Procedure
                            </Button>
                          }
                        />
                      </td>
                    </tr>
                  ) : (
                    requests.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#08C5CF]">{r.request_number}</td>
                        <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-mono text-[11px]">{new Date(r.created_at).toLocaleDateString()}</td>
                        <td className="py-2.5 px-4">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 block">{r.patient_name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{r.mrn}</span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">{r.service_name}</td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{r.department}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-slate-100">${parseFloat(r.charge).toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-center">
                          <Badge variant={
                            r.status === 'completed' ? 'success' :
                            r.status === 'in_progress' ? 'primary' : 'warning'
                          }>
                            {r.status.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {r.status === 'requested' && (
                              <Button variant="primary" size="sm" onClick={() => handleUpdateStatus(r.id, 'in_progress')}>
                                Start
                              </Button>
                            )}
                            {r.status === 'in_progress' && (
                              <Button variant="outline" size="sm" onClick={() => handleUpdateStatus(r.id, 'completed')}>
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600 dark:text-emerald-400" /> Complete
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Tab 2: Services Catalogue */}
        {activeTab === 'services' && (
          services.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No clinical services configured yet"
              description="Configure your clinic's outpatient consultation and nursing procedure catalogue."
              action={
                <Button variant="primary" size="md" onClick={() => setIsAddServiceModalOpen(true)}>
                  <Plus className="w-4 h-4 mr-1.5" /> Add First Service
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {services.map((s) => (
                <Card key={s.id} className="hover:border-teal-300 dark:hover:border-teal-700 transition-colors">
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-mono text-[10px] bg-slate-100 dark:bg-[#0E1B33] text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded font-bold">
                      {s.service_code}
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">${parseFloat(s.charge).toFixed(2)}</span>
                  </div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">{s.service_name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{s.description || 'Clinical nursing procedure'}</p>
                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-navy-800 flex justify-between items-center text-xs">
                    <span className="text-slate-400 dark:text-slate-500">Department:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{s.department}</span>
                  </div>
                </Card>
              ))}
            </div>
          )
        )}

        {/* 1. Request Procedure Modal */}
        <Modal
          isOpen={isRequestModalOpen}
          onClose={() => setIsRequestModalOpen(false)}
          title="Schedule Clinical Nursing Procedure"
          subtitle="Directs patient to procedure room and automatically generates procedure billing"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateRequest} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Patient *</label>
              <select
                required
                value={reqForm.patient_id}
                onChange={(e) => setReqForm({ ...reqForm, patient_id: e.target.value })}
                className={inputCls}
              >
                <option value="">-- Choose Patient --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn})</option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Select Service Procedure *</label>
              <select
                required
                value={reqForm.service_id}
                onChange={(e) => setReqForm({ ...reqForm, service_id: e.target.value })}
                className={`${inputCls} font-semibold`}
              >
                <option value="">-- Choose Procedure --</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>{s.service_name} (${parseFloat(s.charge).toFixed(2)} - {s.department})</option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Clinical Instructions & Notes</label>
              <textarea
                rows={2}
                value={reqForm.notes}
                onChange={(e) => setReqForm({ ...reqForm, notes: e.target.value })}
                className={inputCls}
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsRequestModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Queue Procedure & Generate Bill
              </Button>
            </div>
          </form>
        </Modal>

        {/* 2. Add Service Modal */}
        <Modal
          isOpen={isAddServiceModalOpen}
          onClose={() => setIsAddServiceModalOpen(false)}
          title="Add New Clinical Service Procedure"
          subtitle="Configure a consultation service, nursing procedure, or clinical assessment"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateService} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Service Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. SRV-OPD-GEN"
                  value={serviceForm.service_code}
                  onChange={(e) => setServiceForm({ ...serviceForm, service_code: e.target.value.toUpperCase() })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Department *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CLINIC"
                  value={serviceForm.department}
                  onChange={(e) => setServiceForm({ ...serviceForm, department: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Service Procedure Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. General OPD Medical Consultation"
                value={serviceForm.service_name}
                onChange={(e) => setServiceForm({ ...serviceForm, service_name: e.target.value })}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Standard Charge / Fee ($) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={serviceForm.charge}
                onChange={(e) => setServiceForm({ ...serviceForm, charge: e.target.value })}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Clinical Description</label>
              <textarea
                rows={2}
                placeholder="Description of the clinical service procedure..."
                value={serviceForm.description}
                onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                className={inputCls}
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsAddServiceModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Clinical Service
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}
