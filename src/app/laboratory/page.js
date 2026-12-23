'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  FlaskConical, CheckCircle2, AlertTriangle, 
  ShieldCheck, Printer, TestTube2, AlertCircle, Plus, Trash2, Power
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect, SearchInput, Pagination, usePagination, formatPKR, PrerequisiteAlert } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { PrintLabReport } from '@/components/print/PrintTemplates';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';

export default function LaboratoryPage() {
  const [orders, setOrders] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('orders');
  const [orderSearch, setOrderSearch] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');


  // Modals
  const [selectedOrderForAction, setSelectedOrderForAction] = useState(null);
  const [isResultModalOpen, setIsResultModalOpen] = useState(false);
  const [selectedPrintOrder, setSelectedPrintOrder] = useState(null);
  const [isAddTestModalOpen, setIsAddTestModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState(null);
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const [patientsList, setPatientsList] = useState([]);
  const [doctorsList, setDoctorsList] = useState([]);
  const [orderMetaLoading, setOrderMetaLoading] = useState(false);
  const [orderForm, setOrderForm] = useState({ patient_id: '', doctor_id: '', priority: 'routine', test_ids: [] });

  // New Test Form State
  const [testForm, setTestForm] = useState({
    test_code: '',
    test_name: '',
    category: 'Hematology',
    sample_type: 'Whole Blood (EDTA)',
    price: '0.00',
    turnaround_hours: '24',
    normal_range: '',
    units: '',
  });

  // Result entry state
  const [resultsData, setResultsData] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Permanent Delete Modal state for Catalog Test
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [testToDelete, setTestToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDeleteTest = async () => {
    if (!testToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/laboratory/catalog?id=${testToDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.message || json.error || 'Failed to permanently delete lab test.');
        return;
      }
      setDeleteModalOpen(false);
      setTestToDelete(null);
      fetchCatalog();
    } catch (err) {
      setDeleteError(err.message || 'Network error deleting lab test.');
    } finally {
      setDeleting(false);
    }
  };

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/laboratory/orders');
      const json = await res.json();
      if (json.success) setOrders(json.data || []);
    } catch (err) {
      console.error('Error fetching lab orders:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/laboratory/catalog?includeInactive=1');
      const json = await res.json();
      if (json.success) setCatalog(json.data || []);
    } catch (err) {
      console.error('Error fetching lab catalog:', err);
    }
  }, []);

  const openNewOrderModal = async () => {
    setError('');
    setOrderForm({ patient_id: '', doctor_id: '', priority: 'routine', test_ids: [] });
    setOrderMetaLoading(true);
    setIsNewOrderModalOpen(true);
    try {
      const [patRes, docRes] = await Promise.all([fetch('/api/patients?limit=200'), fetch('/api/doctors?limit=200')]);
      const [patJson, docJson] = await Promise.all([patRes.json(), docRes.json()]);
      if (patJson.success) setPatientsList(Array.isArray(patJson.data) ? patJson.data : (patJson.data?.patients || []));
      if (docJson.success) setDoctorsList(Array.isArray(docJson.data) ? docJson.data : (docJson.data?.doctors || []));
    } catch (err) {
      console.error('Failed loading patient/doctor options:', err);
    } finally {
      setOrderMetaLoading(false);
    }
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!orderForm.patient_id) {
      setError('Please select a patient.');
      return;
    }
    if (orderForm.test_ids.length === 0) {
      setError('Please select at least one active diagnostic test.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/laboratory/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: parseInt(orderForm.patient_id, 10),
          doctor_id: orderForm.doctor_id ? parseInt(orderForm.doctor_id, 10) : null,
          priority: orderForm.priority,
          test_ids: orderForm.test_ids,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(extractFriendlyError(json, 'Failed to create laboratory order'));
      } else {
        setIsNewOrderModalOpen(false);
        fetchOrders();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchCatalog();
  }, [fetchOrders, fetchCatalog]);

  const handleCollectSample = async (orderId) => {
    setError('');
    try {
      const res = await fetch(`/api/laboratory/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'collect_sample' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to collect sample');
        return;
      }
      fetchOrders();
    } catch (err) {
      setError('Error collecting sample: ' + err.message);
    }
  };

  const handleOpenEnterResults = (order) => {
    setSelectedOrderForAction(order);
    setResultsData(
      order.items?.map((it) => ({
        itemId: it.id,
        test_name: it.test_name,
        result_value: it.result_value || '',
        flag: it.flag || 'normal',
        reference_range: it.reference_range || it.default_normal_range || '',
        unit: it.unit || it.default_units || '',
        notes: it.notes || '',
      })) || []
    );
    setIsResultModalOpen(true);
  };

  const handleSaveResults = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch(`/api/laboratory/orders/${selectedOrderForAction.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'enter_results', results: resultsData }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to record results');
      } else {
        setIsResultModalOpen(false);
        fetchOrders();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (orderId) => {
    setError('');
    try {
      const res = await fetch(`/api/laboratory/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Verification failed: check authorization');
        return;
      }
      fetchOrders();
    } catch (err) {
      setError('Error verifying order: ' + err.message);
    }
  };

  const handleRelease = async (orderId) => {
    setError('');
    try {
      const res = await fetch(`/api/laboratory/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'release' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Release failed: check authorization');
        return;
      }
      fetchOrders();
    } catch (err) {
      setError('Error releasing report: ' + err.message);
    }
  };

  const resetTestModal = () => {
    setIsAddTestModalOpen(false);
    setEditingTest(null);
    setTestForm({
      test_code: '',
      test_name: '',
      category: 'Hematology',
      sample_type: 'Whole Blood (EDTA)',
      price: '0.00',
      turnaround_hours: '24',
      normal_range: '',
      units: '',
    });
  };

  const handleSaveTest = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        test_name: testForm.test_name.trim(),
        category: testForm.category.trim(),
        sample_type: testForm.sample_type.trim(),
        price: parseFloat(testForm.price || 0),
        turnaround_hours: parseInt(testForm.turnaround_hours || 24, 10),
        normal_range: testForm.normal_range.trim() || null,
        units: testForm.units.trim() || null,
      };
      const res = await fetch('/api/laboratory/catalog', {
        method: editingTest ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingTest ? { id: editingTest.id, ...payload } : { test_code: testForm.test_code.trim(), ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to ${editingTest ? 'update' : 'add'} test to catalogue`);
      } else {
        resetTestModal();
        fetchCatalog();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleTestActive = async (test) => {
    setError('');
    try {
      const res = await fetch('/api/laboratory/catalog', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: test.id, is_active: test.is_active ? 0 : 1 }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update test status');
        return;
      }
      fetchCatalog();
    } catch (err) {
      setError(err.message);
    }
  };


  const filteredOrders = useMemo(() => {
    return orders.filter(ord => {
      const q = orderSearch.toLowerCase();
      return !orderSearch ||
        (ord.order_number && ord.order_number.toLowerCase().includes(q)) ||
        (ord.patient_name && ord.patient_name.toLowerCase().includes(q)) ||
        (ord.mrn && ord.mrn.toLowerCase().includes(q)) ||
        (ord.status && ord.status.toLowerCase().includes(q));
    });
  }, [orders, orderSearch]);

  const filteredCatalog = useMemo(() => {
    return catalog.filter(t => {
      const q = catalogSearch.toLowerCase();
      return !catalogSearch ||
        (t.test_code && t.test_code.toLowerCase().includes(q)) ||
        (t.test_name && t.test_name.toLowerCase().includes(q)) ||
        (t.category && t.category.toLowerCase().includes(q)) ||
        (t.sample_type && t.sample_type.toLowerCase().includes(q));
    });
  }, [catalog, catalogSearch]);

  const orderPagination = usePagination(filteredOrders, 25);
  const catalogPagination = usePagination(filteredCatalog, 25);

  const tabs = [
    { id: 'orders', label: 'Diagnostic Orders', badge: orders.length || undefined },
    { id: 'catalog', label: 'Test Catalogue', badge: catalog.length || undefined },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          stacked
          title="Laboratory & Diagnostic Investigations"
          subtitle="Workflow C: Sample accessioning, observation result entry, verification and authorized release"
          breadcrumb="Clinical / Laboratory"
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="outline" size="md" onClick={openNewOrderModal}>
                <FlaskConical className="w-4 h-4 mr-1.5 text-[#087F8C]" /> New Lab Order
              </Button>
              <Button variant="primary" size="md" onClick={() => { setEditingTest(null); setError(''); setIsAddTestModalOpen(true); }}>
                <Plus className="w-4 h-4 mr-1.5" /> Add Lab Test
              </Button>
            </div>
          }
        />

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {error && !isResultModalOpen && !isAddTestModalOpen && !isNewOrderModalOpen && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {activeTab === 'orders' ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search diagnostic orders by order #, patient name, MRN, status..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[960px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Order #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">Date</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Patient Information</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[220px]">Investigative Tests Ordered</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px] text-right">Workflow Stages</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="6" className="text-center py-10">
                          <LoadingSpinner text="Loading diagnostic test orders..." />
                        </td>
                      </tr>
                    ) : orderPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-6">
                          <EmptyState
                            icon={FlaskConical}
                            title="No laboratory orders requested yet"
                            description="Clinical doctors can order investigations from consultations or direct admissions."
                          />
                        </td>
                      </tr>
                    ) : (
                      orderPagination.paginatedItems.map((ord) => (
                        <tr key={ord.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                          <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{ord.order_number}</td>
                          <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 font-mono text-[11px] whitespace-nowrap">{new Date(ord.order_date).toLocaleDateString()}</td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 block">{ord.patient_name}</span>
                            <span className="text-[10px] text-slate-400 font-mono block">{ord.mrn}</span>
                            {ord.benefit_eligible && (
                              <Badge variant="success" className="mt-1">
                                {ord.patient_category === 'clinic_employee' ? 'Clinic Employee — Free Treatment' : `Employee Family (${ord.benefit_relationship_label || 'Dependent'}) — Free Treatment`}
                              </Badge>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap gap-1">
                              {ord.items && ord.items.map((it, idx) => (
                                <span key={idx} className="bg-slate-100 dark:bg-[#0E1B33] text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded text-[10px] border border-slate-200 dark:border-navy-700 font-medium">
                                  {it.test_name}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <Badge variant={
                              ord.status === 'released' ? 'success' :
                              ord.status === 'verified' ? 'primary' :
                              ord.status === 'in_process' ? 'warning' : 'neutral'
                            }>
                              {ord.status.replace(/_/g, ' ')}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {ord.status === 'requested' && (
                                <Button variant="primary" size="sm" onClick={() => handleCollectSample(ord.id)}>
                                  <TestTube2 className="w-3.5 h-3.5 mr-1" /> Collect Sample
                                </Button>
                              )}
                              {(ord.status === 'sample_collected' || ord.status === 'in_process') && (
                                <Button variant="outline" size="sm" onClick={() => handleOpenEnterResults(ord)}>
                                  Enter Results
                                </Button>
                              )}
                              {ord.status === 'in_process' && (
                                <Button variant="secondary" size="sm" onClick={() => handleVerify(ord.id)}>
                                  <ShieldCheck className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Verify
                                </Button>
                              )}
                              {ord.status === 'verified' && (
                                <Button variant="primary" size="sm" onClick={() => handleRelease(ord.id)}>
                                  Release Report
                                </Button>
                              )}
                              {ord.status === 'released' && (
                                <Button variant="outline" size="sm" onClick={() => setSelectedPrintOrder(ord)}>
                                  <Printer className="w-3.5 h-3.5 mr-1 text-[#087F8C]" /> Print Report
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
                page={orderPagination.page}
                totalPages={orderPagination.totalPages}
                total={orderPagination.total}
                limit={orderPagination.limit}
                onPageChange={orderPagination.setPage}
                onLimitChange={orderPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Search test catalogue by code, test name, category, sample type..."
                className="flex-1 w-full"
              />
              <Button variant="primary" size="sm" onClick={() => { setEditingTest(null); setError(''); setIsAddTestModalOpen(true); }}>
                <Plus className="w-4 h-4 mr-1.5" /> Add Lab Test
              </Button>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[960px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Test Code</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Investigation Name</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Category</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Sample Type</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px] font-mono">Reference Range</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Turnaround</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right font-mono">Price</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px]">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {catalogPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="py-8">
                          <EmptyState
                            icon={FlaskConical}
                            title="No laboratory tests found"
                            description="Configure your laboratory diagnostic investigation catalogue and pricing."
                          />
                        </td>
                      </tr>
                    ) : (
                      catalogPagination.paginatedItems.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                          <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">
                            {t.test_code}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                            {t.test_name}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <Badge variant="primary">{t.category}</Badge>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {t.sample_type}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                            {t.normal_range || 'Standard'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {t.turnaround_hours} hours
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 font-mono whitespace-nowrap">
                            {formatPKR(parseFloat(t.price || 0))}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <Badge variant={t.is_active ? 'success' : 'neutral'}>{t.is_active ? 'Active' : 'Inactive'}</Badge>
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => {
                                  setEditingTest(t);
                                  setError('');
                                  setTestForm({
                                    test_code: t.test_code,
                                    test_name: t.test_name,
                                    category: t.category,
                                    sample_type: t.sample_type,
                                    price: t.price,
                                    turnaround_hours: t.turnaround_hours,
                                    normal_range: t.normal_range || '',
                                    units: t.units || '',
                                  });
                                  setIsAddTestModalOpen(true);
                                }}
                                title="Edit Test Definition"
                              >
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleToggleTestActive(t)}
                                title={t.is_active ? 'Deactivate Test' : 'Reactivate Test'}
                                aria-label={t.is_active ? 'Deactivate Test' : 'Reactivate Test'}
                                className={`h-7 w-7 p-0 rounded-lg ${t.is_active ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40' : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}`}
                              >
                                <Power className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setTestToDelete(t);
                                  setDeleteError('');
                                  setDeleteModalOpen(true);
                                }}
                                title="Permanently Delete Test"
                                aria-label="Permanently Delete Test"
                                className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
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

              <Pagination
                page={catalogPagination.page}
                totalPages={catalogPagination.totalPages}
                total={catalogPagination.total}
                limit={catalogPagination.limit}
                onPageChange={catalogPagination.setPage}
                onLimitChange={catalogPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* 1. Enter Results Modal */}
        <Modal
          isOpen={isResultModalOpen}
          onClose={() => setIsResultModalOpen(false)}
          title="Clinical Laboratory Result Entry"
          subtitle="Record observed values, flags (Normal / Abnormal / Critical) and biological reference ranges"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveResults} className="space-y-4 text-xs">
            <div className="space-y-3">
              {resultsData.map((resItem, idx) => (
                <div key={resItem.itemId} className="p-3 bg-slate-50 dark:bg-[#0E1B33]/40 rounded-lg border border-slate-200 dark:border-navy-700 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">{resItem.test_name}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">Ref: {resItem.reference_range} ({resItem.unit})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Observed Result Value *</label>
                      <input
                        type="text"
                        required
                        value={resItem.result_value}
                        onChange={(e) => {
                          const updated = [...resultsData];
                          updated[idx].result_value = e.target.value;
                          setResultsData(updated);
                        }}
                        placeholder="e.g. 14.2 or Negative"
                        className={`${inputCls} font-bold`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Clinical Flag</label>
                      <select
                        value={resItem.flag}
                        onChange={(e) => {
                          const updated = [...resultsData];
                          updated[idx].flag = e.target.value;
                          setResultsData(updated);
                        }}
                        className={`${inputCls} font-semibold`}
                      >
                        <option value="normal">Normal</option>
                        <option value="abnormal">Abnormal</option>
                        <option value="critical">Critical High / Low</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Technologist Notes</label>
                      <input
                        type="text"
                        value={resItem.notes}
                        onChange={(e) => {
                          const updated = [...resultsData];
                          updated[idx].notes = e.target.value;
                          setResultsData(updated);
                        }}
                        placeholder="Optional remarks"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsResultModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Results & Submit for Verification
              </Button>
            </div>
          </form>
        </Modal>

        {/* 2. Print Diagnostic Report Modal */}
        <Modal
          isOpen={!!selectedPrintOrder}
          onClose={() => setSelectedPrintOrder(null)}
          title="Printable Laboratory Investigation Report"
          subtitle="Official released pathology diagnostic report"
          size="lg"
        >
          {selectedPrintOrder && (
            <PrintLabReport
              order={selectedPrintOrder}
              onClose={() => setSelectedPrintOrder(null)}
            />
          )}
        </Modal>

        {/* 3. Add / Edit Lab Test Modal */}
        <Modal
          isOpen={isAddTestModalOpen}
          onClose={resetTestModal}
          title={editingTest ? `Edit Lab Test: ${editingTest.test_code}` : 'Add New Diagnostic Lab Test'}
          subtitle="Configure investigative pathology test details, biological ranges and billing"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveTest} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Test Code *</label>
                <input
                  type="text"
                  required
                  disabled={!!editingTest}
                  placeholder="e.g. LAB-CBC"
                  value={testForm.test_code}
                  onChange={(e) => setTestForm({ ...testForm, test_code: e.target.value.toUpperCase() })}
                  className={`${inputCls} ${editingTest ? 'opacity-60 cursor-not-allowed' : ''}`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Category *</label>
                <select
                  value={testForm.category}
                  onChange={(e) => setTestForm({ ...testForm, category: e.target.value })}
                  className={inputCls}
                >
                  <option value="Hematology">Hematology</option>
                  <option value="Biochemistry">Biochemistry</option>
                  <option value="Urinalysis">Urinalysis</option>
                  <option value="Serology">Serology</option>
                  <option value="Microbiology">Microbiology</option>
                  <option value="Immunology">Immunology</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Test Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Complete Blood Count (CBC)"
                value={testForm.test_name}
                onChange={(e) => setTestForm({ ...testForm, test_name: e.target.value })}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Sample Type *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Whole Blood (EDTA)"
                  value={testForm.sample_type}
                  onChange={(e) => setTestForm({ ...testForm, sample_type: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Base Price (Rs.)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={testForm.price}
                  onChange={(e) => setTestForm({ ...testForm, price: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Turnaround (Hours)</label>
                <input
                  type="number"
                  min="1"
                  value={testForm.turnaround_hours}
                  onChange={(e) => setTestForm({ ...testForm, turnaround_hours: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Normal / Reference Range</label>
                <input
                  type="text"
                  placeholder="e.g. 4.5 - 11.0 x10^3 (or leave blank)"
                  value={testForm.normal_range}
                  onChange={(e) => setTestForm({ ...testForm, normal_range: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Measurement Units</label>
                <input
                  type="text"
                  placeholder="e.g. /uL, mg/dL (or leave blank)"
                  value={testForm.units}
                  onChange={(e) => setTestForm({ ...testForm, units: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={resetTestModal}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                {editingTest ? 'Update Lab Test' : 'Save Lab Test'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* 4. New Lab Order Modal */}
        <Modal
          isOpen={isNewOrderModalOpen}
          onClose={() => setIsNewOrderModalOpen(false)}
          title="Order Diagnostic Lab Investigations"
          subtitle="Request pathology or diagnostic tests directly for a registered patient"
          size="md"
        >
          {!orderMetaLoading && (
            <PrerequisiteAlert
              items={[
                patientsList.length === 0 ? { message: 'No patients available. Please register a patient first.', href: '/patients', linkLabel: 'Register Patient', module: 'patients' } : null,
                catalog.filter((t) => t.is_active).length === 0 ? { message: 'No active lab tests configured in catalogue.', href: '/laboratory', linkLabel: 'Add Lab Test', module: 'laboratory' } : null,
              ]}
            />
          )}
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <form onSubmit={handleCreateOrder} className="space-y-4 text-xs">
            <div>
              <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Patient *</label>
              <SearchableSelect
                value={orderForm.patient_id}
                onChange={(e) => setOrderForm({ ...orderForm, patient_id: e.target.value })}
                placeholder="-- Select Patient --"
              >
                <option value="">-- Select Patient --</option>
                {patientsList.map((p) => (
                  <option key={p.id} value={p.id}>{p.mrn} — {p.first_name} {p.last_name}</option>
                ))}
              </SearchableSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Ordering Doctor (Optional)</label>
                <SearchableSelect
                  value={orderForm.doctor_id}
                  onChange={(e) => setOrderForm({ ...orderForm, doctor_id: e.target.value })}
                  placeholder="-- Select Doctor --"
                >
                  <option value="">-- Direct / Walk-in --</option>
                  {doctorsList.map((d) => (
                    <option key={d.id} value={d.id}>{d.full_name || `${d.first_name} ${d.last_name}`} ({d.specialization})</option>
                  ))}
                </SearchableSelect>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Priority</label>
                <select
                  value={orderForm.priority}
                  onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })}
                  className={inputCls}
                >
                  <option value="routine">Routine</option>
                  <option value="urgent">Urgent</option>
                  <option value="stat">STAT (Emergency)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Select Active Tests * ({orderForm.test_ids.length} selected)</label>
              <div className="max-h-48 overflow-y-auto border border-[#E2EDF8] dark:border-navy-700 rounded-xl p-2 space-y-1.5 bg-slate-50/50 dark:bg-[#071629]">
                {catalog.filter((t) => t.is_active).length === 0 ? (
                  <div className="text-slate-400 p-2 text-center">No active lab tests configured in catalogue.</div>
                ) : catalog.filter((t) => t.is_active).map((t) => {
                  const checked = orderForm.test_ids.includes(t.id);
                  return (
                    <label key={t.id} className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-white dark:hover:bg-navy-800 cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-navy-700">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...orderForm.test_ids, t.id]
                              : orderForm.test_ids.filter((id) => id !== t.id);
                            setOrderForm({ ...orderForm, test_ids: next });
                          }}
                          className="rounded border-slate-300 text-[#087F8C] focus:ring-[#087F8C]"
                        />
                        <span className="font-mono text-[11px] font-bold text-[#087F8C]">{t.test_code}</span>
                        <span className="font-medium text-slate-800 dark:text-slate-200">{t.test_name}</span>
                      </div>
                      <span className="font-mono text-[11px] text-emerald-600 font-semibold">{formatPKR(parseFloat(t.price || 0))}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsNewOrderModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting} disabled={!orderMetaLoading && (patientsList.length === 0 || catalog.filter((t) => t.is_active).length === 0)}>Submit Lab Order</Button>
            </div>
          </form>
        </Modal>

        {/* Permanent Deletion Modal for Lab Tests */}
        <Modal
          isOpen={deleteModalOpen}
          onClose={() => { setDeleteModalOpen(false); setTestToDelete(null); }}
          title="Permanently Delete Lab Test"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteModalOpen(false); setTestToDelete(null); }}>Cancel</Button>
              <Button variant="danger" loading={deleting} onClick={handleDeleteTest}>Delete Permanently</Button>
            </>
          }
        >
          {deleteError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{deleteError}</span>
            </div>
          )}
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
            <p>Are you sure you want to permanently delete lab test <strong className="text-slate-900 dark:text-white">{testToDelete?.test_name}</strong> ({testToDelete?.test_code})?</p>
            <p className="text-rose-600 dark:text-rose-400 font-medium text-[11px]">
              Notice: Hard deletion is strictly blocked with HTTP 409 Conflict if clinical patient orders exist for this investigation.
            </p>
          </div>
        </Modal>
      </div>
    </AppLayout>
  );
}
