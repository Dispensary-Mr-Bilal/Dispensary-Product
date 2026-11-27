'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  FlaskConical, CheckCircle2, AlertTriangle, 
  ShieldCheck, Printer, TestTube2, AlertCircle, Plus
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { PrintLabReport } from '@/components/print/PrintTemplates';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';

export default function LaboratoryPage() {
  const [orders, setOrders] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('orders');

  // Modals
  const [selectedOrderForAction, setSelectedOrderForAction] = useState(null);
  const [isResultModalOpen, setIsResultModalOpen] = useState(false);
  const [selectedPrintOrder, setSelectedPrintOrder] = useState(null);
  const [isAddTestModalOpen, setIsAddTestModalOpen] = useState(false);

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
      const res = await fetch('/api/laboratory/catalog');
      const json = await res.json();
      if (json.success) setCatalog(json.data || []);
    } catch (err) {
      console.error('Error fetching lab catalog:', err);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    fetchCatalog();
  }, [fetchOrders, fetchCatalog]);

  const handleCollectSample = async (orderId) => {
    try {
      await fetch(`/api/laboratory/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'collect_sample' }),
      });
      fetchOrders();
    } catch (err) {
      console.error('Error collecting sample:', err);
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
    try {
      await fetch(`/api/laboratory/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify' }),
      });
      fetchOrders();
    } catch (err) {
      console.error('Error verifying order:', err);
    }
  };

  const handleRelease = async (orderId) => {
    try {
      await fetch(`/api/laboratory/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'release' }),
      });
      fetchOrders();
    } catch (err) {
      console.error('Error releasing report:', err);
    }
  };

  const handleCreateTest = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/laboratory/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          test_code: testForm.test_code.trim(),
          test_name: testForm.test_name.trim(),
          category: testForm.category.trim(),
          sample_type: testForm.sample_type.trim(),
          price: parseFloat(testForm.price || 0),
          turnaround_hours: parseInt(testForm.turnaround_hours || 24, 10),
          normal_range: testForm.normal_range.trim() || null,
          units: testForm.units.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to add test to catalogue');
      } else {
        setIsAddTestModalOpen(false);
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
        fetchCatalog();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const tabs = [
    { id: 'orders', label: 'Diagnostic Orders', badge: orders.length || undefined },
    { id: 'catalog', label: 'Test Catalogue', badge: catalog.length || undefined },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Laboratory & Diagnostic Investigations"
          subtitle="Workflow C: Sample accessioning, observation result entry, verification and authorized release"
          breadcrumb="Clinical / Laboratory"
          actions={
            <Button variant="primary" size="md" onClick={() => setIsAddTestModalOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Add Lab Test
            </Button>
          }
        />

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {activeTab === 'orders' ? (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Patient Information</th>
                    <th className="py-3 px-4">Investigative Tests Ordered</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Workflow Stages</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="text-center py-10">
                        <LoadingSpinner text="Loading diagnostic test orders..." />
                      </td>
                    </tr>
                  ) : orders.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-6">
                        <EmptyState
                          icon={FlaskConical}
                          title="No laboratory orders requested yet"
                          description="Orders are created during physician consultations or requested directly."
                        />
                      </td>
                    </tr>
                  ) : (
                    orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{ord.order_number}</td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 font-mono">{ord.order_date}</td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 block">{ord.patient_name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{ord.mrn} • {ord.patient_phone}</span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {ord.items?.map((it) => (
                              <span key={it.id} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0E1B33] text-[10px] font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-navy-700">
                                {it.test_name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={
                            ord.status === 'released' ? 'success' :
                            ord.status === 'verified' ? 'primary' :
                            ord.status === 'in_process' ? 'primary' :
                            ord.status === 'sample_collected' ? 'warning' : 'default'
                          }>
                            {ord.status.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right">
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
                                <Printer className="w-3.5 h-3.5 mr-1 text-[#087F8C] dark:text-[#087F8C]" /> Print Report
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
        ) : catalog.length === 0 ? (
          <EmptyState
            icon={FlaskConical}
            title="No laboratory tests configured yet"
            description="Configure your laboratory's diagnostic investigation catalogue, sample types, reference ranges, and pricing."
            action={
              <Button variant="primary" size="md" onClick={() => setIsAddTestModalOpen(true)}>
                <Plus className="w-4 h-4 mr-1.5" /> Add First Lab Test
              </Button>
            }
          />
        ) : (
          /* Test Catalogue */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {catalog.map((t) => (
              <Card key={t.id} className="hover:border-teal-300 dark:hover:border-teal-700 transition-colors">
                <div className="flex justify-between items-start mb-2">
                  <span className="font-mono font-bold text-xs bg-slate-100 dark:bg-[#0E1B33] text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded">
                    {t.test_code}
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">Rs. {parseFloat(t.price).toFixed(2)}</span>
                </div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">{t.test_name}</h3>
                <div className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-navy-800">
                  <p>Category: <strong className="text-slate-700 dark:text-slate-300">{t.category}</strong></p>
                  <p>Sample: <strong className="text-slate-700 dark:text-slate-300">{t.sample_type}</strong></p>
                  <p>Normal: <span className="text-slate-600 dark:text-slate-400 font-mono">{t.normal_range}</span></p>
                  <p>TAT: <strong>{t.turnaround_hours} hours</strong></p>
                </div>
              </Card>
            ))}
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

        {/* 3. Add Lab Test Modal */}
        <Modal
          isOpen={isAddTestModalOpen}
          onClose={() => setIsAddTestModalOpen(false)}
          title="Add New Diagnostic Lab Test"
          subtitle="Configure a new investigative pathology test for orders, biological ranges and billing"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateTest} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5">Test Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. LAB-CBC"
                  value={testForm.test_code}
                  onChange={(e) => setTestForm({ ...testForm, test_code: e.target.value.toUpperCase() })}
                  className={inputCls}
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
              <Button variant="outline" size="sm" onClick={() => setIsAddTestModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Lab Test
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}
