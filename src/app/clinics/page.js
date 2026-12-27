'use client';
import { useState, useEffect, useCallback } from 'react';
import {
  Building2, Plus, Edit, Trash2, Power, Phone, MapPin, Users, CheckCircle2, AlertCircle
} from 'lucide-react';
import { AppLayout, useBranchContext } from '@/components/layout/AppLayout';
import {
  Card, Badge, Button, PageHeader, SearchInput, EmptyState, LoadingSpinner, Pagination
} from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function ClinicsDirectoryPage() {
  const { refreshBranches } = useBranchContext();
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClinic, setEditingClinic] = useState(null);
  const [formData, setFormData] = useState({ name: '', code: '', address: '', phone: '', manager_name: '', status: 'active', queue_prefix: '', operating_hours: '09:00 - 17:00' });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchClinics = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await fetch(`/api/clinics?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setClinics(json.data || []);
        if (json.meta) {
          setTotal(json.meta.total ?? (json.data || []).length);
          setTotalPages(json.meta.totalPages ?? 1);
        } else {
          setTotal((json.data || []).length);
          setTotalPages(1);
        }
      } else {
        setError(json.message || 'Failed to load clinics directory');
      }
    } catch (err) {
      setError('Failed to load clinics directory: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, statusFilter]);

  useEffect(() => {
    fetchClinics();
  }, [fetchClinics]);

  const handleOpenAdd = () => {
    setEditingClinic(null);
    setFormData({ name: '', code: '', address: '', phone: '', manager_name: '', status: 'active', queue_prefix: '', operating_hours: '09:00 - 17:00' });
    setError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (clinic) => {
    let cfg = {};
    try {
      cfg = clinic.config_json ? (typeof clinic.config_json === 'string' ? JSON.parse(clinic.config_json) : clinic.config_json) : {};
    } catch {}
    setEditingClinic(clinic);
    setFormData({
      name: clinic.name || '',
      code: clinic.code || '',
      address: clinic.address || '',
      phone: clinic.phone || '',
      manager_name: clinic.manager_name || '',
      status: clinic.status === 'inactive' ? 'inactive' : 'active',
      queue_prefix: cfg.queue_prefix || '',
      operating_hours: cfg.operating_hours || '09:00 - 17:00',
    });
    setError('');
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const method = editingClinic ? 'PATCH' : 'POST';
      const bodyPayload = {
        name: formData.name,
        code: formData.code,
        address: formData.address,
        phone: formData.phone,
        manager_name: formData.manager_name,
        status: formData.status,
        config_json: {
          queue_prefix: formData.queue_prefix || formData.code,
          operating_hours: formData.operating_hours || '09:00 - 17:00',
        },
      };
      const payload = editingClinic ? { id: editingClinic.id, ...bodyPayload } : bodyPayload;
      const res = await fetch('/api/clinics', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to save clinic');
      } else {
        setIsModalOpen(false);
        setSuccessMsg(editingClinic ? 'Clinic updated successfully.' : 'Clinic added successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchClinics();
        refreshBranches();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (clinic) => {
    const nextStatus = clinic.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch('/api/clinics', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: clinic.id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update clinic status');
      } else {
        setSuccessMsg(`Clinic ${clinic.name} marked ${nextStatus}.`);
        setTimeout(() => setSuccessMsg(''), 3500);
        fetchClinics();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      const res = await fetch(`/api/clinics?id=${deleteTarget.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to delete clinic');
        setDeleteTarget(null);
      } else {
        setDeleteTarget(null);
        setSuccessMsg('Clinic permanently deleted.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchClinics();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Clinics Directory"
          subtitle="Manage registered clinic locations, contact details, and branch status"
          breadcrumb={['Clinics', 'Clinics Directory']}
          actions={
            <Button variant="primary" onClick={handleOpenAdd}>
              <Plus className="w-4 h-4 mr-1.5" /> Add Clinic
            </Button>
          }
        />

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && !isModalOpen && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between gap-2 font-medium">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
          <SearchInput
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search clinics by name, code, address, or phone..."
            className="flex-1 w-full"
          />
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C] w-full sm:w-auto"
            aria-label="Filter clinics by status"
          >
            <option value="ALL">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
          <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">
            {total} clinic{total !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Clinics Table */}
        <Card noPadding>
          <div className="overflow-x-auto rounded-[14px]">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-700 bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px]">
                  <th className="px-4 py-3.5 uppercase tracking-wider">Code</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider">Clinic Name</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider">Manager</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider">Address</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider">Phone</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider text-center">Staff / Docs</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider text-center">Status</th>
                  <th className="px-4 py-3.5 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="py-14 text-center">
                      <LoadingSpinner size="lg" className="mx-auto" />
                      <p className="text-xs text-slate-400 mt-2">Loading clinics directory...</p>
                    </td>
                  </tr>
                ) : clinics.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-12">
                      <EmptyState
                        icon={Building2}
                        title="No clinics found"
                        description="Add a clinic branch or adjust your search filter."
                      />
                    </td>
                  </tr>
                ) : (
                  clinics.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F3F7FF] dark:hover:bg-navy-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-[#087F8C] whitespace-nowrap">{c.code}</td>
                      <td className="px-4 py-3 font-semibold text-[#102746] dark:text-slate-100 whitespace-nowrap">{c.name}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">{c.manager_name || '—'}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {c.address ? <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />{c.address}</span> : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {c.phone ? <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />{c.phone}</span> : '—'}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                          <Users className="w-3.5 h-3.5 text-[#087F8C]" /> {c.staff_count || 0}u / {c.employee_count || 0}e / {c.doctor_count || 0}d
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={c.status === 'active' ? 'success' : 'danger'}>{c.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button variant="outline" size="xs" onClick={() => handleOpenEdit(c)} title="Edit clinic">
                            <Edit className="w-3 h-3 mr-1" /> Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => handleToggleStatus(c)}
                            title={c.status === 'active' ? 'Deactivate clinic' : 'Activate clinic'}
                          >
                            <Power className="w-3 h-3 mr-1" /> {c.status === 'active' ? 'Deactivate' : 'Activate'}
                          </Button>
                          {String(c.code || '').toUpperCase() !== 'MAIN' && (
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => setDeleteTarget(c)}
                              className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Permanently delete clinic"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

        {/* Add / Edit Clinic Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={() => { setIsModalOpen(false); setError(''); }}
          title={editingClinic ? 'Edit Clinic' : 'Add Clinic'}
          size="md"
          footer={
            <>
              <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={submitting} onClick={handleSave}>
                {editingClinic ? 'Update Clinic' : 'Save Clinic'}
              </Button>
            </>
          }
        >
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Clinic Name <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  className={inputCls}
                  placeholder="e.g. Main Dispensary Branch"
                />
              </div>
              <div>
                <label className={labelCls}>Clinic Code <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  required
                  value={formData.code}
                  onChange={(e) => setFormData((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  className={inputCls}
                  placeholder="e.g. MAIN-01"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Phone</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                  className={inputCls}
                  placeholder="e.g. 0301-4136522"
                />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
                  className={inputCls}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Address</label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
                className={inputCls}
                placeholder="Clinic street address"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Responsible Manager</label>
                <input
                  type="text"
                  value={formData.manager_name}
                  onChange={(e) => setFormData((p) => ({ ...p, manager_name: e.target.value }))}
                  className={inputCls}
                  placeholder="Manager full name"
                />
              </div>
              <div>
                <label className={labelCls}>Queue Prefix</label>
                <input
                  type="text"
                  value={formData.queue_prefix}
                  onChange={(e) => setFormData((p) => ({ ...p, queue_prefix: e.target.value.toUpperCase() }))}
                  className={inputCls}
                  placeholder="e.g. BR1"
                />
              </div>
              <div>
                <label className={labelCls}>Operating Hours</label>
                <input
                  type="text"
                  value={formData.operating_hours}
                  onChange={(e) => setFormData((p) => ({ ...p, operating_hours: e.target.value }))}
                  className={inputCls}
                  placeholder="09:00 - 17:00"
                />
              </div>
            </div>
          </form>
        </Modal>

        {/* Delete Confirmation Modal */}
        <Modal
          isOpen={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          title="Delete Clinic"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
              <Button variant="danger" loading={deleting} onClick={handleDelete}>Permanently Delete</Button>
            </>
          }
        >
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Are you sure you want to permanently delete <strong>{deleteTarget?.name}</strong> ({deleteTarget?.code})? This action cannot be undone.
          </p>
        </Modal>
      </div>
    </AppLayout>
  );
}
