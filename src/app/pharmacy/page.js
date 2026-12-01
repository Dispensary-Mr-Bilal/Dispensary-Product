'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  Pill, Plus, ShoppingBag, AlertTriangle, Layers, CheckCircle2, Search, Printer, Trash2
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect, Pagination, usePagination, formatPKR } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function PharmacyPage() {
  const [medicines, setMedicines] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('inventory');

  // Modals
  const [isAddMedModalOpen, setIsAddMedModalOpen] = useState(false);
  const [isAddBatchModalOpen, setIsAddBatchModalOpen] = useState(false);
  const [isDispenseModalOpen, setIsDispenseModalOpen] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustments, setAdjustments] = useState([]);
  const [adjForm, setAdjForm] = useState({
    medicine_id: '',
    batch_id: '',
    adjustment_type: 'damaged_writeoff',
    quantity: 1,
    reason: '',
    reference_doc: '',
  });

  // Add Medicine Form
  const [medForm, setMedForm] = useState({
    brand_name: '',
    generic_name: '',
    category: 'Tablet',
    strength: '500mg',
    unit: 'Pcs',
    manufacturer: 'GlaxoSmithKline',
    min_reorder_level: 20,
  });

  // Add Batch Form
  const [batchForm, setBatchForm] = useState({
    medicine_id: '',
    batch_number: '',
    expiry_date: '2027-12-31',
    purchase_rate: 1.5,
    selling_price: 2.25,
    quantity: 100,
  });

  // Dispense Form
  const [dispenseForm, setDispenseForm] = useState({
    patient_id: '',
    items: [],
  });

  const [dispenseItem, setDispenseItem] = useState({
    medicine_id: '',
    batch_id: '',
    quantity: 1,
    unit_price: 0,
    brand_name: '',
    available_qty: 0,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Permanent Delete Modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [medToDelete, setMedToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDeleteMedicine = async () => {
    if (!medToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/pharmacy?id=${medToDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.message || json.error || 'Failed to permanently delete medicine.');
        return;
      }
      setDeleteModalOpen(false);
      setMedToDelete(null);
      fetchMedicines();
    } catch (err) {
      setDeleteError(err.message || 'Network error deleting medicine.');
    } finally {
      setDeleting(false);
    }
  };

  const fetchMedicines = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/pharmacy?search=${encodeURIComponent(search)}`);
      const json = await res.json();
      if (json.success) setMedicines(json.data || []);
    } catch (err) {
      console.error('Error fetching pharmacy medicines:', err);
    } finally {
      setLoading(false);
    }
  }, [search]);

  const fetchPatients = useCallback(async () => {
    try {
      const res = await fetch('/api/patients?limit=100');
      const json = await res.json();
      if (json.success) setPatients(json.data.patients || []);
    } catch (err) {
      console.error('Error fetching patients:', err);
    }
  }, []);

  const fetchAdjustments = useCallback(async () => {
    try {
      const res = await fetch('/api/pharmacy/adjustments');
      const json = await res.json();
      if (json.success) setAdjustments(json.data || []);
    } catch (err) {
      console.error('Error fetching adjustments:', err);
    }
  }, []);

  useEffect(() => {
    fetchPatients();
    fetchAdjustments();
  }, [fetchPatients, fetchAdjustments]);

  useEffect(() => {
    fetchMedicines();
  }, [fetchMedicines]);

  const handleCreateMedicine = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/pharmacy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(medForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to add medicine');
      } else {
        setIsAddMedModalOpen(false);
        setMedForm({
          brand_name: '',
          generic_name: '',
          category: 'Tablet',
          strength: '500mg',
          unit: 'Pcs',
          manufacturer: 'GlaxoSmithKline',
          min_reorder_level: 20,
        });
        fetchMedicines();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/pharmacy/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...batchForm,
          medicine_id: parseInt(batchForm.medicine_id, 10),
          quantity: parseInt(batchForm.quantity, 10),
          purchase_rate: parseFloat(batchForm.purchase_rate),
          selling_price: parseFloat(batchForm.selling_price),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to add batch');
      } else {
        setIsAddBatchModalOpen(false);
        setBatchForm({
          medicine_id: '',
          batch_number: '',
          expiry_date: '2027-12-31',
          purchase_rate: 1.5,
          selling_price: 2.25,
          quantity: 100,
        });
        fetchMedicines();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddDispenseItem = () => {
    if (!dispenseItem.medicine_id || !dispenseItem.batch_id || dispenseItem.quantity <= 0) return;
    setDispenseForm((prev) => ({
      ...prev,
      items: [...prev.items, { ...dispenseItem }],
    }));
    setDispenseItem({
      medicine_id: '',
      batch_id: '',
      quantity: 1,
      unit_price: 0,
      brand_name: '',
      available_qty: 0,
    });
  };

  const handleExecuteDispense = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (dispenseForm.items.length === 0) {
      setError('Add at least one medicine item to dispense');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/pharmacy/dispense', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...dispenseForm,
          patient_id: parseInt(dispenseForm.patient_id, 10),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Dispensing failed');
      } else {
        setSuccessMsg(`Dispensed successfully! Invoiced under ${json.data.invoiceNumber} (Rs. ${parseFloat(json.data.grandTotal).toFixed(2)})`);
        setIsDispenseModalOpen(false);
        setDispenseForm({ patient_id: '', items: [] });
        fetchMedicines();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAdjustment = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/pharmacy/adjustments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batch_id: parseInt(adjForm.batch_id, 10),
          adjustment_type: adjForm.adjustment_type,
          quantity: parseInt(adjForm.quantity, 10),
          reason: adjForm.reason,
          reference_doc: adjForm.reference_doc || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Inventory adjustment failed');
      } else {
        setSuccessMsg(`Adjustment ${json.data?.adjustmentNumber || ''} posted! Journal ${json.data?.journalEntry || ''} recorded.`);
        setIsAdjustModalOpen(false);
        setAdjForm({ medicine_id: '', batch_id: '', adjustment_type: 'damaged_writeoff', quantity: 1, reason: '', reference_doc: '' });
        fetchMedicines();
        fetchAdjustments();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const tabs = [
    { id: 'inventory', label: 'Medicine Catalog & Stock' },
    { id: 'low_stock', label: 'Low Stock Alerts', badge: medicines.filter(m => m.total_stock <= m.min_reorder_level).length || undefined },
    { id: 'adjustments', label: 'Inventory Adjustments & Write-Offs', badge: adjustments.length || undefined },
  ];

  const displayedMedicines = activeTab === 'low_stock' 
    ? medicines.filter(m => m.total_stock <= m.min_reorder_level)
    : medicines;

  const medPagination = usePagination(displayedMedicines, 25);
  const adjPagination = usePagination(adjustments, 25);


  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Pharmacy & Medicine Inventory"
          subtitle="FEFO batch allocation, expiry tracking, prescription dispensing and real stock ledger"
          breadcrumb="Clinical / Pharmacy"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="md" onClick={() => setIsAddBatchModalOpen(true)}>
                <Layers className="w-4 h-4 mr-1.5 text-blue-500" /> Stock Batch Receipt
              </Button>
              <Button variant="primary" size="md" onClick={() => setIsDispenseModalOpen(true)}>
                <ShoppingBag className="w-4 h-4 mr-1.5" /> Dispense Medicines (POS)
              </Button>
              <Button variant="secondary" size="md" onClick={() => setIsAddMedModalOpen(true)}>
                <Plus className="w-4 h-4 mr-1.5" /> New Medicine Master
              </Button>
              <Button variant="outline" size="md" onClick={() => { setError(''); setIsAdjustModalOpen(true); }}>
                <AlertTriangle className="w-4 h-4 mr-1.5 text-amber-500" /> Inventory Adjustment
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

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
          
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by brand, generic, or item code..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-white dark:bg-[#0E1B33] border border-slate-200 dark:border-navy-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#087F8C] text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition-colors"
            />
          </div>
        </div>

        {/* Medicines Master & Batch Inventory List */}
        <div className="space-y-4">
          {loading ? (
            <div className="py-12 flex justify-center">
              <LoadingSpinner text="Loading pharmacy stock records..." />
            </div>
          ) : medPagination.paginatedItems.length === 0 ? (
            <Card>
              <EmptyState
                icon={Pill}
                title={activeTab === 'low_stock' ? "No low stock alerts" : "No medicines found"}
                description={activeTab === 'low_stock' ? "All active medicines have sufficient stock levels above their reorder thresholds." : "No medicines match the search criteria. Click 'New Medicine Master' to add one."}
                action={
                  <Button variant="primary" size="sm" onClick={() => setIsAddMedModalOpen(true)}>
                    <Plus className="w-4 h-4 mr-1.5" /> New Medicine Master
                  </Button>
                }
              />
            </Card>
          ) : (
            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[1020px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Item Code & Brand</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Generic Name & Strength</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">Category</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right">Available Stock</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px] text-center">Batches (FEFO)</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right">Valuation</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {medPagination.paginatedItems.map((med) => {
                      const isLowStock = Number(med.total_stock) <= Number(med.min_reorder_level || 0);
                      return (
                        <tr key={med.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 block">{med.brand_name}</span>
                            <span className="text-[10px] text-teal-700 dark:text-[#087F8C] font-mono">{med.item_code}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="text-slate-700 dark:text-slate-300 block">{med.generic_name}</span>
                            <span className="text-[10px] text-slate-400">{med.strength || '-'}</span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <Badge variant="default">{med.category}</Badge>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                            <span className={`font-bold ${isLowStock ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'}`}>
                              {med.total_stock} {med.unit}
                            </span>
                            {isLowStock && (
                              <span className="block text-[9px] text-amber-600 dark:text-amber-400 font-semibold uppercase">Low Stock</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {med.batches && med.batches.length > 0 ? (
                              <div className="flex flex-wrap items-center justify-center gap-1">
                                {med.batches.slice(0, 2).map((b) => (
                                  <span key={b.id} className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono" title={`Expires: ${b.expiry_date} | Qty: ${b.current_qty}`}>
                                    {b.batch_number} ({b.current_qty})
                                  </span>
                                ))}
                                {med.batches.length > 2 && (
                                  <span className="text-[10px] text-slate-400">+{med.batches.length - 2} more</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 text-[11px]">No batches</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {formatPKR(med.stock_valuation || 0)}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => {
                                  setBatchForm({ ...batchForm, medicine_id: med.id });
                                  setIsAddBatchModalOpen(true);
                                }}
                                title="Add inventory batch"
                              >
                                <Plus className="w-3 h-3 mr-0.5" /> Batch
                              </Button>
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => {
                                  setAdjForm({ ...adjForm, medicine_id: med.id, batch_id: med.batches?.[0]?.id || '' });
                                  setIsAdjustModalOpen(true);
                                }}
                                title="Inventory adjustment / write-off"
                              >
                                Adjust
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setMedToDelete(med);
                                  setDeleteError('');
                                  setDeleteModalOpen(true);
                                }}
                                title="Permanently Delete Medicine"
                                aria-label="Permanently Delete Medicine"
                                className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {displayedMedicines.length > 0 && activeTab !== 'adjustments' && (
            <Card noPadding>
              <Pagination
                page={medPagination.page}
                totalPages={medPagination.totalPages}
                total={medPagination.total}
                limit={medPagination.limit}
                onPageChange={medPagination.setPage}
                onLimitChange={medPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          )}
        </div>

        {/* 1. Add Medicine Modal */}
        <Modal
          isOpen={isAddMedModalOpen}
          onClose={() => setIsAddMedModalOpen(false)}
          title="Create Medicine Master Record"
          subtitle="Configure brand, generic salt name, strength and minimum reorder alert level"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateMedicine} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Brand Name *</label>
                <input
                  type="text"
                  required
                  value={medForm.brand_name}
                  onChange={(e) => setMedForm({ ...medForm, brand_name: e.target.value })}
                  placeholder="e.g. Augmentin"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Generic Name *</label>
                <input
                  type="text"
                  required
                  value={medForm.generic_name}
                  onChange={(e) => setMedForm({ ...medForm, generic_name: e.target.value })}
                  placeholder="e.g. Co-Amoxiclav"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Dosage Form / Category *</label>
                <select
                  value={medForm.category}
                  onChange={(e) => setMedForm({ ...medForm, category: e.target.value })}
                  className={inputCls}
                >
                  <option value="Tablet">Tablet</option>
                  <option value="Syrup">Syrup</option>
                  <option value="Capsule">Capsule</option>
                  <option value="Injection">Injection</option>
                  <option value="Drops">Drops</option>
                  <option value="Ointment">Ointment</option>
                  <option value="Inhaler">Inhaler</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Strength</label>
                <input
                  type="text"
                  value={medForm.strength}
                  onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })}
                  placeholder="e.g. 625mg or 125mg/5ml"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Dispensing Unit</label>
                <input
                  type="text"
                  value={medForm.unit}
                  onChange={(e) => setMedForm({ ...medForm, unit: e.target.value })}
                  placeholder="Pcs / Bottle / Ampoule"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Manufacturer / Pharma Company</label>
                <input
                  type="text"
                  value={medForm.manufacturer}
                  onChange={(e) => setMedForm({ ...medForm, manufacturer: e.target.value })}
                  placeholder="e.g. Pfizer, GSK, Abbott"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Minimum Reorder Alert Level</label>
                <input
                  type="number"
                  min="0"
                  value={medForm.min_reorder_level}
                  onChange={(e) => setMedForm({ ...medForm, min_reorder_level: parseInt(e.target.value, 10) || 0 })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsAddMedModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Medicine Master
              </Button>
            </div>
          </form>
        </Modal>

        {/* 2. Add Stock Batch Receipt Modal */}
        <Modal
          isOpen={isAddBatchModalOpen}
          onClose={() => setIsAddBatchModalOpen(false)}
          title="Stock Receipt / Add Medicine Batch"
          subtitle="Records batch number, expiry date, purchase rate, selling price and stock ledger movement"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleAddBatch} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Medicine *</label>
              <SearchableSelect
                required
                value={batchForm.medicine_id}
                onChange={(e) => setBatchForm({ ...batchForm, medicine_id: e.target.value })}
                placeholder="-- Choose Medicine --"
                searchPlaceholder="Search medicines by brand or generic name..."
              >
                <option value="">-- Choose Medicine --</option>
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>{m.brand_name} ({m.generic_name} - {m.strength})</option>
                ))}
              </SearchableSelect>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Batch / Lot Number *</label>
                <input
                  type="text"
                  required
                  value={batchForm.batch_number}
                  onChange={(e) => setBatchForm({ ...batchForm, batch_number: e.target.value })}
                  placeholder="e.g. BATCH-2026-X"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Expiry Date *</label>
                <input
                  type="date"
                  required
                  value={batchForm.expiry_date}
                  onChange={(e) => setBatchForm({ ...batchForm, expiry_date: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Received Quantity *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={batchForm.quantity}
                  onChange={(e) => setBatchForm({ ...batchForm, quantity: parseInt(e.target.value, 10) || 1 })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Purchase Rate (Rs.)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={batchForm.purchase_rate}
                  onChange={(e) => setBatchForm({ ...batchForm, purchase_rate: parseFloat(e.target.value) || 0 })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Selling Price (Rs.)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={batchForm.selling_price}
                  onChange={(e) => setBatchForm({ ...batchForm, selling_price: parseFloat(e.target.value) || 0 })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsAddBatchModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Stock In Batch & Update Ledger
              </Button>
            </div>
          </form>
        </Modal>

        {/* 3. Dispense Medicines Modal */}
        <Modal
          isOpen={isDispenseModalOpen}
          onClose={() => setIsDispenseModalOpen(false)}
          title="Medicine Dispensing & Pharmacy POS (Workflow B)"
          subtitle="Enforces First-Expired-First-Out, checks stock balances, updates ledger and generates pharmacy invoice"
          size="xl"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleExecuteDispense} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Patient *</label>
              <SearchableSelect
                required
                value={dispenseForm.patient_id}
                onChange={(e) => setDispenseForm({ ...dispenseForm, patient_id: e.target.value })}
                placeholder="-- Choose Patient for Dispense --"
                searchPlaceholder="Search patients by name or MRN..."
              >
                <option value="">-- Choose Patient for Dispense --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn})</option>
                ))}
              </SearchableSelect>
            </div>

            {/* Dispense Item Selector */}
            <div className="p-3 bg-slate-50 dark:bg-[#0E1B33]/40 rounded-xl border border-slate-200 dark:border-navy-700 space-y-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">Select Medicine & Active Batch</span>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="sm:col-span-2">
                  <SearchableSelect
                    value={dispenseItem.medicine_id}
                    onChange={(e) => {
                      const medId = parseInt(e.target.value, 10);
                      const m = medicines.find(item => item.id === medId);
                      const firstBatch = m?.batches?.[0];
                      setDispenseItem({
                        ...dispenseItem,
                        medicine_id: medId,
                        brand_name: m?.brand_name || '',
                        batch_id: firstBatch?.id || '',
                        unit_price: parseFloat(firstBatch?.selling_price || 0),
                        available_qty: firstBatch?.current_qty || 0,
                      });
                    }}
                    placeholder="-- Choose Medicine --"
                    searchPlaceholder="Search medicines..."
                  >
                    <option value="">-- Choose Medicine --</option>
                    {medicines.map((m) => (
                      <option key={m.id} value={m.id}>{m.brand_name} (Stock: {m.total_stock})</option>
                    ))}
                  </SearchableSelect>
                </div>

                <div>
                  <SearchableSelect
                    value={dispenseItem.batch_id}
                    onChange={(e) => {
                      const bId = parseInt(e.target.value, 10);
                      const m = medicines.find(item => item.id === dispenseItem.medicine_id);
                      const b = m?.batches?.find(batch => batch.id === bId);
                      setDispenseItem({
                        ...dispenseItem,
                        batch_id: bId,
                        unit_price: parseFloat(b?.selling_price || 0),
                        available_qty: b?.current_qty || 0,
                      });
                    }}
                    className="font-mono"
                    placeholder="-- Choose Batch --"
                    searchPlaceholder="Search batches..."
                  >
                    <option value="">-- Choose Batch --</option>
                    {medicines.find(m => m.id === dispenseItem.medicine_id)?.batches?.map(b => (
                      <option key={b.id} value={b.id}>{b.batch_number} (Avail: {b.current_qty} | Exp: {b.expiry_date})</option>
                    ))}
                  </SearchableSelect>
                </div>

                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    max={dispenseItem.available_qty || 999}
                    value={dispenseItem.quantity}
                    onChange={(e) => setDispenseItem({ ...dispenseItem, quantity: parseInt(e.target.value, 10) || 1 })}
                    className="w-20 px-2 py-1.5 border border-slate-300 dark:border-navy-700 rounded text-xs bg-white dark:bg-[#0E1B33] text-slate-900 dark:text-slate-100"
                    placeholder="Qty"
                  />
                  <Button type="button" variant="primary" size="sm" onClick={handleAddDispenseItem}>
                    Add
                  </Button>
                </div>
              </div>
            </div>

            {/* Added Dispense Items Table */}
            {dispenseForm.items.length > 0 && (
              <table className="w-full text-left text-xs border border-slate-200 dark:border-navy-700 rounded overflow-hidden">
                <thead className="bg-slate-100 dark:bg-[#0E1B33] text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-2 px-3">Medicine</th>
                    <th className="py-2 px-3">Batch ID</th>
                    <th className="py-2 px-3 text-center">Qty</th>
                    <th className="py-2 px-3 text-right">Price</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dispenseForm.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">{it.brand_name}</td>
                      <td className="py-2 px-3 font-mono text-slate-500 dark:text-slate-400">{it.batch_id}</td>
                      <td className="py-2 px-3 text-center font-bold text-slate-800 dark:text-slate-200">{it.quantity}</td>
                      <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">Rs. {parseFloat(it.unit_price).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">Rs. {(it.quantity * it.unit_price).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsDispenseModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Dispense & Generate Pharmacy Invoice
              </Button>
            </div>
          </form>
        </Modal>

        {/* Adjustments History Tab */}
        {activeTab === 'adjustments' && (
          <Card noPadding>
            <div className="overflow-x-auto rounded-[14px]">
              <table className="w-full text-left text-xs min-w-[960px]">
                <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Adj #</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Medicine / Batch</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[150px]">Type</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[80px] text-center">Qty</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right">Total Impact</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Reason</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adjustments.length === 0 ? (
                    <tr><td colSpan="7" className="py-6 text-center text-slate-400">No inventory adjustments or write-offs recorded yet.</td></tr>
                  ) : adjPagination.paginatedItems.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                      <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{a.adjustment_number}</td>
                      <td className="py-2.5 px-3">{a.brand_name || a.medicine_id} ({a.batch_number || a.batch_id})</td>
                      <td className="py-2.5 px-3 whitespace-nowrap"><Badge variant={a.adjustment_type === 'positive_adjustment' ? 'success' : 'warning'}>{a.adjustment_type}</Badge></td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold whitespace-nowrap">{a.quantity}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">Rs. {parseFloat(a.total_cost || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-slate-500 max-w-[200px] truncate">{a.reason}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <Button variant="outline" size="xs" onClick={() => window.print()} title="Print Adjustment Voucher">
                          <Printer className="w-3 h-3 mr-1" /> Voucher
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

              <Pagination
                page={adjPagination.page}
                totalPages={adjPagination.totalPages}
                total={adjPagination.total}
                limit={adjPagination.limit}
                onPageChange={adjPagination.setPage}
                onLimitChange={adjPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
          </Card>
        )}

        {/* 4. Inventory Adjustment & Write-Off Modal */}
        <Modal
          isOpen={isAdjustModalOpen}
          onClose={() => setIsAdjustModalOpen(false)}
          title="Inventory Adjustment & Write-Off"
          subtitle="Adjusts batch stock safely and posts balanced COGS / shrinkage GL journal"
          size="md"
        >
          {error && (
            <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
          )}
          <form onSubmit={handleCreateAdjustment} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Medicine *</label>
              <SearchableSelect
                value={adjForm.medicine_id}
                onChange={(e) => setAdjForm({ ...adjForm, medicine_id: e.target.value, batch_id: '' })}
                placeholder="-- Choose Medicine --"
              >
                <option value="">-- Choose Medicine --</option>
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>{m.brand_name} ({m.generic_name}) — Total: {m.total_stock}</option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className={labelCls}>Select Batch *</label>
              <SearchableSelect
                value={adjForm.batch_id}
                onChange={(e) => setAdjForm({ ...adjForm, batch_id: e.target.value })}
                placeholder="-- Choose Batch --"
              >
                <option value="">-- Choose Batch --</option>
                {(medicines.find((m) => String(m.id) === String(adjForm.medicine_id))?.batches || []).map((b) => (
                  <option key={b.id} value={b.id}>{b.batch_number} (Avail: {b.current_qty} | Cost: Rs. {parseFloat(b.purchase_rate || 0).toFixed(2)})</option>
                ))}
              </SearchableSelect>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Adjustment Type *</label>
                <select
                  value={adjForm.adjustment_type}
                  onChange={(e) => setAdjForm({ ...adjForm, adjustment_type: e.target.value })}
                  className={inputCls}
                >
                  <option value="damaged_writeoff">Damaged Write-Off</option>
                  <option value="expired_writeoff">Expired Write-Off</option>
                  <option value="negative_adjustment">Negative Count Adjustment</option>
                  <option value="positive_adjustment">Positive Count Adjustment</option>
                  <option value="supplier_return">Supplier Return</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Quantity *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjForm.quantity}
                  onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Reason *</label>
              <input
                type="text"
                required
                value={adjForm.reason}
                onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
                placeholder="e.g. Damaged blister pack / Physical count variance"
                className={inputCls}
              />
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsAdjustModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>Post Adjustment</Button>
            </div>
          </form>
        </Modal>

        {/* Permanent Deletion Modal */}
        <Modal
          isOpen={deleteModalOpen}
          onClose={() => { setDeleteModalOpen(false); setMedToDelete(null); }}
          title="Permanently Delete Medicine"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteModalOpen(false); setMedToDelete(null); }}>Cancel</Button>
              <Button variant="danger" loading={deleting} onClick={handleDeleteMedicine}>Delete Permanently</Button>
            </>
          }
        >
          {deleteError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{deleteError}</span>
            </div>
          )}
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
            <p>Are you sure you want to permanently delete <strong className="text-slate-900 dark:text-white">{medToDelete?.brand_name}</strong> ({medToDelete?.item_code})?</p>
            <p className="text-rose-600 dark:text-rose-400 font-medium text-[11px]">
              Notice: Hard deletion is only permitted for medicines without linked batches, prescriptions, or purchase orders. Linked medicines will be rejected with HTTP 409 Conflict.
            </p>
          </div>
        </Modal>
      </div>
    </AppLayout>
  );
}
