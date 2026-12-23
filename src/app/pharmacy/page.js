'use client';
import { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Pill, Plus, ShoppingBag, AlertTriangle, Layers, CheckCircle2,
  Search, Printer, Trash2, Edit, Power, Calendar, RefreshCw
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect, Pagination, usePagination, formatPKR, PrerequisiteAlert } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

const ALLOWED_TABS = ['inventory', 'batches', 'dispense', 'low_stock', 'adjustments'];

function normalizePharmacyTab(rawTab) {
  if (!rawTab) return 'inventory';
  if (rawTab === 'catalog' || rawTab === 'inventory') return 'inventory';
  return ALLOWED_TABS.includes(rawTab) ? rawTab : 'inventory';
}

function getBatchExpiryState(expiryDate, currentQty) {
  if (!expiryDate) return 'valid';
  const todayStr = new Date().toISOString().split('T')[0];
  if (expiryDate < todayStr) return 'expired';
  if (Number(currentQty || 0) <= 0) return 'depleted';
  const in90Days = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  if (expiryDate <= in90Days) return 'expiring_soon';
  return 'valid';
}

function PharmacyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = normalizePharmacyTab(searchParams.get('tab'));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleTabChange = useCallback((nextTab) => {
    setError('');
    const target = normalizePharmacyTab(nextTab);
    const url = target === 'inventory' ? '/pharmacy' : `/pharmacy?tab=${target}`;
    router.push(url, { scroll: false });
  }, [router]);

  const [medicines, setMedicines] = useState([]);
  const [batches, setBatches] = useState([]);
  const [dispenseHistory, setDispenseHistory] = useState([]);
  const [patients, setPatients] = useState([]);
  const [adjustments, setAdjustments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [dispenseLoading, setDispenseLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [batchSearch, setBatchSearch] = useState('');
  const [batchStatusFilter, setBatchStatusFilter] = useState('ALL');

  // Modals
  const [isAddMedModalOpen, setIsAddMedModalOpen] = useState(false);
  const [isEditMedModalOpen, setIsEditMedModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [isAddBatchModalOpen, setIsAddBatchModalOpen] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);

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
    manufacturer: '',
    min_reorder_level: 20,
  });

  // Edit Medicine Form
  const [editMedForm, setEditMedForm] = useState({
    id: null,
    brand_name: '',
    generic_name: '',
    category: 'Tablet',
    strength: '',
    unit: 'Pcs',
    manufacturer: '',
    min_reorder_level: 20,
    status: 'active',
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

  // Dispense Counter Form
  const [dispenseForm, setDispenseForm] = useState({
    patient_id: '',
    items: [],
  });

  const [dispenseItem, setDispenseItem] = useState({
    medicine_id: '',
    batch_id: '',
    batch_number: '',
    quantity: 1,
    unit_price: 0,
    brand_name: '',
    available_qty: 0,
    expiry_date: '',
  });

  // Permanent Delete Modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [medToDelete, setMedToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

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

  const fetchBatches = useCallback(async () => {
    try {
      setBatchesLoading(true);
      const res = await fetch('/api/pharmacy/batches');
      const json = await res.json();
      if (json.success) setBatches(json.data || []);
    } catch (err) {
      console.error('Error fetching pharmacy batches:', err);
    } finally {
      setBatchesLoading(false);
    }
  }, []);

  const fetchDispenseHistory = useCallback(async () => {
    try {
      setDispenseLoading(true);
      const res = await fetch('/api/pharmacy/dispense?limit=100');
      const json = await res.json();
      if (json.success) setDispenseHistory(json.data || []);
    } catch (err) {
      console.error('Error fetching dispense history:', err);
    } finally {
      setDispenseLoading(false);
    }
  }, []);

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
    fetchMedicines();
  }, [fetchMedicines]);

  useEffect(() => {
    if (activeTab === 'batches') {
      fetchBatches();
    } else if (activeTab === 'dispense') {
      fetchPatients();
      fetchDispenseHistory();
    } else if (activeTab === 'adjustments') {
      fetchAdjustments();
    }
  }, [activeTab, fetchBatches, fetchPatients, fetchDispenseHistory, fetchAdjustments]);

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
      setSuccessMsg(json.message || 'Medicine permanently deleted.');
      fetchMedicines();
    } catch (err) {
      setDeleteError(err.message || 'Network error deleting medicine.');
    } finally {
      setDeleting(false);
    }
  };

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
          manufacturer: '',
          min_reorder_level: 20,
        });
        setSuccessMsg(`Medicine ${json.data?.itemCode || ''} registered successfully.`);
        fetchMedicines();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEditMedicine = (med) => {
    setError('');
    setEditingMedicine(med);
    setEditMedForm({
      id: med.id,
      brand_name: med.brand_name || '',
      generic_name: med.generic_name || '',
      category: med.category || 'Tablet',
      strength: med.strength || '',
      unit: med.unit || 'Pcs',
      manufacturer: med.manufacturer || '',
      min_reorder_level: Number(med.min_reorder_level ?? 20),
      status: med.status || 'active',
    });
    setIsEditMedModalOpen(true);
  };

  const handleUpdateMedicine = async (e) => {
    e.preventDefault();
    if (!editMedForm.id) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/pharmacy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editMedForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update medicine');
      } else {
        setIsEditMedModalOpen(false);
        setEditingMedicine(null);
        setSuccessMsg('Medicine updated successfully.');
        fetchMedicines();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleMedicineStatus = async (med) => {
    setError('');
    const nextStatus = med.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch('/api/pharmacy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: med.id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update medicine status');
      } else {
        setSuccessMsg(`Medicine "${med.brand_name}" marked as ${nextStatus}.`);
        fetchMedicines();
      }
    } catch (err) {
      setError('Status update error: ' + err.message);
    }
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    setError('');
    if (!batchForm.medicine_id) {
      setError('Please select a medicine.');
      return;
    }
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
        setError(extractFriendlyError(json, 'Failed to add batch'));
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
        setSuccessMsg('Stock batch received and stock ledger updated.');
        fetchMedicines();
        fetchBatches();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const handleAddDispenseItem = () => {
    setError('');
    if (!dispenseItem.medicine_id || !dispenseItem.batch_id) {
      setError('Please select both a medicine and an available batch.');
      return;
    }
    if (dispenseItem.expiry_date && dispenseItem.expiry_date < todayStr) {
      setError(`Cannot dispense expired batch ${dispenseItem.batch_number} (expired ${dispenseItem.expiry_date}). Select a valid FEFO batch.`);
      return;
    }
    if (dispenseItem.quantity <= 0 || dispenseItem.quantity > dispenseItem.available_qty) {
      setError(`Invalid quantity. Available stock in selected batch: ${dispenseItem.available_qty}`);
      return;
    }

    setDispenseForm((prev) => ({
      ...prev,
      items: [...prev.items, { ...dispenseItem }],
    }));
    setDispenseItem({
      medicine_id: '',
      batch_id: '',
      batch_number: '',
      quantity: 1,
      unit_price: 0,
      brand_name: '',
      available_qty: 0,
      expiry_date: '',
    });
  };

  const handleRemoveDispenseItem = (idx) => {
    setDispenseForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleExecuteDispense = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!dispenseForm.patient_id) {
      setError('Please select a patient before dispensing.');
      return;
    }
    if (dispenseForm.items.length === 0) {
      setError('Add at least one medicine item to the dispense queue.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/pharmacy/dispense', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: parseInt(dispenseForm.patient_id, 10),
          items: dispenseForm.items.map((it) => ({
            medicine_id: parseInt(it.medicine_id, 10),
            batch_id: parseInt(it.batch_id, 10),
            quantity: parseInt(it.quantity, 10),
            unit_price: parseFloat(it.unit_price),
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(extractFriendlyError(json, 'Dispensing failed'));
      } else {
        setSuccessMsg(
          json.data.isFreeTreatment
            ? `Dispensed under Employee Free Treatment! Invoice ${json.data.invoiceNumber} — Original: Rs. ${parseFloat(json.data.subtotal || 0).toFixed(2)}, Patient Payable: Rs. 0.00`
            : `Dispensed successfully! Invoiced under ${json.data.invoiceNumber} (Rs. ${parseFloat(json.data.grandTotal || 0).toFixed(2)})`
        );
        setDispenseForm({ patient_id: '', items: [] });
        fetchMedicines();
        fetchBatches();
        fetchDispenseHistory();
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
    if (!adjForm.batch_id) {
      setError('Please select a stock batch.');
      return;
    }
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
        setError(extractFriendlyError(json, 'Inventory adjustment failed'));
      } else {
        setSuccessMsg(`Adjustment ${json.data?.adjustmentNumber || ''} posted! Journal ${json.data?.journalEntry || ''} recorded.`);
        setIsAdjustModalOpen(false);
        setAdjForm({ medicine_id: '', batch_id: '', adjustment_type: 'damaged_writeoff', quantity: 1, reason: '', reference_doc: '' });
        fetchMedicines();
        fetchBatches();
        fetchAdjustments();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const lowStockCount = useMemo(
    () => medicines.filter((m) => Number(m.total_stock || 0) <= Number(m.min_reorder_level || 0)).length,
    [medicines]
  );

  const tabs = [
    { id: 'inventory', label: 'Medicine Catalog' },
    { id: 'batches', label: 'Stock Batches', badge: batches.length || undefined },
    { id: 'dispense', label: 'Dispense Counter' },
    { id: 'low_stock', label: 'Low Stock Alerts', badge: lowStockCount || undefined },
    { id: 'adjustments', label: 'Inventory Adjustments', badge: adjustments.length || undefined },
  ];

  const displayedMedicines = useMemo(() => {
    let list = activeTab === 'low_stock'
      ? medicines.filter((m) => Number(m.total_stock || 0) <= Number(m.min_reorder_level || 0))
      : medicines;
    if (categoryFilter !== 'ALL') {
      list = list.filter((m) => m.category === categoryFilter);
    }
    return list;
  }, [medicines, activeTab, categoryFilter]);

  const filteredBatches = useMemo(() => {
    return batches.filter((b) => {
      const q = batchSearch.toLowerCase();
      const matchesSearch = !batchSearch ||
        (b.batch_number && b.batch_number.toLowerCase().includes(q)) ||
        (b.brand_name && b.brand_name.toLowerCase().includes(q)) ||
        (b.generic_name && b.generic_name.toLowerCase().includes(q));
      const expState = getBatchExpiryState(b.expiry_date, b.current_qty);
      const matchesStatus =
        batchStatusFilter === 'ALL' ||
        (batchStatusFilter === 'available' && Number(b.current_qty) > 0 && expState !== 'expired') ||
        (batchStatusFilter === 'expiring_soon' && expState === 'expiring_soon') ||
        (batchStatusFilter === 'expired' && expState === 'expired') ||
        (batchStatusFilter === 'depleted' && Number(b.current_qty) <= 0);
      return matchesSearch && matchesStatus;
    });
  }, [batches, batchSearch, batchStatusFilter]);

  const medPagination = usePagination(displayedMedicines, 25);
  const batchPagination = usePagination(filteredBatches, 25);
  const dispensePagination = usePagination(dispenseHistory, 25);
  const adjPagination = usePagination(adjustments, 25);

  const dispenseCartTotal = useMemo(
    () => dispenseForm.items.reduce((sum, it) => sum + Number(it.quantity || 0) * Number(it.unit_price || 0), 0),
    [dispenseForm.items]
  );

  const headerMeta = {
    inventory: {
      title: 'Pharmacy — Medicine Catalog',
      subtitle: 'Master formulary, generic/brand configuration, FEFO stock summary and status control',
      breadcrumb: 'Clinical / Pharmacy / Medicine Catalog',
    },
    batches: {
      title: 'Pharmacy — Stock Batches (FEFO)',
      subtitle: 'Lot/batch inventory, expiry tracking, purchase & selling rates and batch valuation',
      breadcrumb: 'Clinical / Pharmacy / Stock Batches',
    },
    dispense: {
      title: 'Pharmacy — Dispense Counter (POS)',
      subtitle: 'FEFO batch allocation, expired-stock blocking, invoice generation & stock ledger posting',
      breadcrumb: 'Clinical / Pharmacy / Dispense Counter',
    },
    low_stock: {
      title: 'Pharmacy — Low Stock Alerts',
      subtitle: 'Medicines at or below minimum reorder thresholds requiring batch replenishment',
      breadcrumb: 'Clinical / Pharmacy / Low Stock',
    },
    adjustments: {
      title: 'Pharmacy — Inventory Adjustments & Write-Offs',
      subtitle: 'Physical stock variances, damaged/expired write-offs, supplier returns & GL journals',
      breadcrumb: 'Clinical / Pharmacy / Adjustments',
    },
  }[activeTab] || {
    title: 'Pharmacy & Medicine Inventory',
    subtitle: 'FEFO batch allocation, expiry tracking, prescription dispensing and real stock ledger',
    breadcrumb: 'Clinical / Pharmacy',
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          stacked
          title={headerMeta.title}
          subtitle={headerMeta.subtitle}
          breadcrumb={headerMeta.breadcrumb}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="outline" size="md" onClick={() => { setError(''); setIsAddBatchModalOpen(true); }}>
                <Layers className="w-4 h-4 mr-1.5 text-blue-500" /> Stock Batch Receipt
              </Button>
              {activeTab !== 'dispense' && (
                <Button variant="primary" size="md" onClick={() => handleTabChange('dispense')}>
                  <ShoppingBag className="w-4 h-4 mr-1.5" /> Open Dispense Counter
                </Button>
              )}
              <Button variant="secondary" size="md" onClick={() => { setError(''); setIsAddMedModalOpen(true); }}>
                <Plus className="w-4 h-4 mr-1.5" /> New Medicine Master
              </Button>
              <Button variant="outline" size="md" onClick={() => { setError(''); setIsAdjustModalOpen(true); }}>
                <AlertTriangle className="w-4 h-4 mr-1.5 text-amber-500" /> Inventory Adjustment
              </Button>
            </div>
          }
        />

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between gap-2 font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button type="button" onClick={() => setSuccessMsg('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {error && !isAddMedModalOpen && !isEditMedModalOpen && !isAddBatchModalOpen && !isAdjustModalOpen && !deleteModalOpen && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-2 font-medium">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />

        {/* 1. Medicine Catalog & Low Stock Alerts Tab */}
        {(activeTab === 'inventory' || activeTab === 'low_stock') && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by brand, generic, or item code..."
                  className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#087F8C] text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition-colors"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by dosage category"
                className="h-9 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              >
                <option value="ALL">All Categories</option>
                <option value="Tablet">Tablet</option>
                <option value="Syrup">Syrup</option>
                <option value="Capsule">Capsule</option>
                <option value="Injection">Injection</option>
                <option value="Drops">Drops</option>
                <option value="Ointment">Ointment</option>
                <option value="Inhaler">Inhaler</option>
              </select>
            </div>

            {loading ? (
              <div className="py-12 flex justify-center">
                <LoadingSpinner text="Loading pharmacy stock records..." />
              </div>
            ) : medPagination.paginatedItems.length === 0 ? (
              <Card>
                <EmptyState
                  icon={Pill}
                  title={activeTab === 'low_stock' ? 'No low stock alerts' : 'No medicines found'}
                  description={activeTab === 'low_stock'
                    ? 'All active medicines have sufficient stock levels above their reorder thresholds.'
                    : "No medicines match the search criteria. Click 'New Medicine Master' to add one."}
                  action={
                    activeTab === 'inventory' && (
                      <Button variant="primary" size="sm" onClick={() => setIsAddMedModalOpen(true)}>
                        <Plus className="w-4 h-4 mr-1.5" /> New Medicine Master
                      </Button>
                    )
                  }
                />
              </Card>
            ) : (
              <Card noPadding>
                <div className="overflow-x-auto rounded-[14px]">
                  <table className="w-full text-left text-xs min-w-[1060px]">
                    <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Item Code & Brand</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Generic Name & Strength</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px]">Category</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right">Available Stock</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px] text-center">Batches (FEFO)</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right">Valuation</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px] text-center">Status</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[170px] text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {medPagination.paginatedItems.map((med) => {
                        const isLowStock = Number(med.total_stock) <= Number(med.min_reorder_level || 0);
                        const isActive = med.status !== 'inactive';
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
                              <Badge variant={isActive ? 'success' : 'danger'}>
                                {isActive ? 'Active' : 'Inactive'}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => {
                                    setBatchForm({ ...batchForm, medicine_id: String(med.id) });
                                    setIsAddBatchModalOpen(true);
                                  }}
                                  title="Add inventory batch"
                                >
                                  <Plus className="w-3 h-3 mr-0.5" /> Batch
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleOpenEditMedicine(med)}
                                  title="Edit Medicine"
                                  aria-label="Edit Medicine"
                                  className="h-7 w-7 p-0 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleMedicineStatus(med)}
                                  title={isActive ? 'Deactivate Medicine' : 'Activate Medicine'}
                                  aria-label={isActive ? 'Deactivate Medicine' : 'Activate Medicine'}
                                  className={`h-7 w-7 p-0 rounded-lg ${isActive ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40' : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}`}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => {
                                    setAdjForm({ ...adjForm, medicine_id: String(med.id), batch_id: String(med.batches?.[0]?.id || '') });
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
        )}

        {/* 2. Stock Batches Tab */}
        {activeTab === 'batches' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={batchSearch}
                  onChange={(e) => setBatchSearch(e.target.value)}
                  placeholder="Search batches by batch number, brand, or generic name..."
                  className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#087F8C] text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition-colors"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={batchStatusFilter}
                  onChange={(e) => setBatchStatusFilter(e.target.value)}
                  aria-label="Filter batches by expiry or availability"
                  className="h-9 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
                >
                  <option value="ALL">All Batches</option>
                  <option value="available">Available (Non-Expired)</option>
                  <option value="expiring_soon">Expiring Within 90 Days</option>
                  <option value="expired">Expired</option>
                  <option value="depleted">Depleted (0 Qty)</option>
                </select>
                <Button variant="outline" size="sm" onClick={fetchBatches} title="Refresh batches">
                  <RefreshCw className={`w-3.5 h-3.5 ${batchesLoading ? 'animate-spin' : ''}`} />
                </Button>
              </div>
            </div>

            {batchesLoading ? (
              <div className="py-12 flex justify-center">
                <LoadingSpinner text="Loading stock batches..." />
              </div>
            ) : batchPagination.paginatedItems.length === 0 ? (
              <Card>
                <EmptyState
                  icon={Layers}
                  title="No stock batches found"
                  description="Receive stock against a medicine master record to track FEFO batches and expiry dates."
                  action={
                    <Button variant="primary" size="sm" onClick={() => setIsAddBatchModalOpen(true)}>
                      <Plus className="w-4 h-4 mr-1.5" /> Stock Batch Receipt
                    </Button>
                  }
                />
              </Card>
            ) : (
              <Card noPadding>
                <div className="overflow-x-auto rounded-[14px]">
                  <table className="w-full text-left text-xs min-w-[1000px]">
                    <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                      <tr>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Batch #</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Medicine</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Expiry Date</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right font-mono">Available Qty</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Purchase Rate</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Selling Price</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px] text-center">Status</th>
                        <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {batchPagination.paginatedItems.map((b) => {
                        const expState = getBatchExpiryState(b.expiry_date, b.current_qty);
                        return (
                          <tr key={b.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                            <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">
                              {b.batch_number}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="font-semibold text-slate-900 dark:text-slate-100 block">{b.brand_name}</span>
                              <span className="text-[10px] text-slate-400">{b.generic_name}</span>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5 font-mono">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                <span className={expState === 'expired' ? 'text-rose-600 font-bold' : expState === 'expiring_soon' ? 'text-amber-600 font-bold' : ''}>
                                  {b.expiry_date}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                              <span className="font-bold text-slate-900 dark:text-slate-100">{b.current_qty}</span>
                              <span className="text-slate-400"> / {b.initial_qty} {b.unit}</span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                              {formatPKR(b.purchase_rate || 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              {formatPKR(b.selling_price || 0)}
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <Badge variant={expState === 'expired' ? 'danger' : expState === 'expiring_soon' ? 'warning' : expState === 'depleted' ? 'default' : 'success'}>
                                {expState === 'expired' ? 'Expired' : expState === 'expiring_soon' ? 'Expiring Soon' : expState === 'depleted' ? 'Depleted' : 'Available'}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => {
                                    setBatchForm({
                                      ...batchForm,
                                      medicine_id: String(b.medicine_id),
                                      batch_number: b.batch_number,
                                      expiry_date: b.expiry_date,
                                      purchase_rate: Number(b.purchase_rate || 0),
                                      selling_price: Number(b.selling_price || 0),
                                    });
                                    setIsAddBatchModalOpen(true);
                                  }}
                                >
                                  + Restock
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => {
                                    setAdjForm({ ...adjForm, medicine_id: String(b.medicine_id), batch_id: String(b.id) });
                                    setIsAdjustModalOpen(true);
                                  }}
                                >
                                  Adjust
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  page={batchPagination.page}
                  totalPages={batchPagination.totalPages}
                  total={batchPagination.total}
                  limit={batchPagination.limit}
                  onPageChange={batchPagination.setPage}
                  onLimitChange={batchPagination.setLimit}
                  limits={[10, 25, 50, 100]}
                />
              </Card>
            )}
          </div>
        )}

        {/* 3. Dispense Counter Tab (Interactive POS Workspace + Recent Ledger) */}
        {activeTab === 'dispense' && (
          <div className="space-y-6">
            <Card title="Counter Medicine Dispensing & Pharmacy POS" subtitle="Enforces FEFO order, blocks expired or insufficient stock, updates stock ledger & posts revenue/COGS journals">
              {(() => {
                const selectedMed = medicines.find((m) => String(m.id) === String(dispenseItem.medicine_id));
                const medHasValidStock = !dispenseItem.medicine_id || ((selectedMed?.batches || []).some((b) => b.current_qty > 0 && (!b.expiry_date || b.expiry_date >= todayStr)));
                const dispensePrereqs = [
                  patients.length === 0 ? { message: 'No patients available. Please register a patient first.', href: '/patients', linkLabel: 'Register Patient', module: 'patients' } : null,
                  medicines.length === 0 ? { message: 'No medicines available. Please add medicines before proceeding.', href: '/pharmacy', linkLabel: 'Add Medicine', module: 'pharmacy' } : null,
                  medicines.length > 0 && !medHasValidStock ? { message: 'No eligible stock is available for this medicine.', href: '/pharmacy?tab=batches', linkLabel: 'Receive Stock Batch', module: 'pharmacy' } : null,
                ].filter(Boolean);
                return <PrerequisiteAlert items={dispensePrereqs} />;
              })()}
              <form onSubmit={handleExecuteDispense} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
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
                        <option key={p.id} value={p.id}>
                          {p.first_name} {p.last_name} ({p.mrn}){p.benefit_eligible ? ' • Free Treatment' : ''}
                        </option>
                      ))}
                    </SearchableSelect>
                  </div>
                  {(() => {
                    const selPat = patients.find((p) => String(p.id) === String(dispenseForm.patient_id));
                    if (!selPat?.benefit_eligible) return null;
                    return (
                      <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-bold block">
                            {selPat.patient_category === 'clinic_employee' ? 'Clinic Employee Free Treatment' : `Employee Family Free Treatment (${selPat.benefit_relationship_label || 'Dependent'})`}
                          </span>
                          <span className="text-[10px] text-teal-700 dark:text-teal-300">
                            {selPat.benefit_employee_name} ({selPat.benefit_employee_code})
                          </span>
                        </div>
                        <Badge variant="success">Payable: Rs. 0.00</Badge>
                      </div>
                    );
                  })()}
                </div>

                {/* Dispense Line Builder */}
                <div className="p-3.5 bg-slate-50 dark:bg-[#0E1B33]/40 rounded-xl border border-slate-200 dark:border-navy-700 space-y-2.5">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">Select Medicine & Valid Non-Expired Batch (FEFO)</span>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <div className="sm:col-span-2">
                      <SearchableSelect
                        value={dispenseItem.medicine_id}
                        onChange={(e) => {
                          const medId = parseInt(e.target.value, 10);
                          const m = medicines.find((item) => item.id === medId);
                          const validBatches = (m?.batches || []).filter((b) => b.current_qty > 0 && (!b.expiry_date || b.expiry_date >= todayStr));
                          const firstBatch = validBatches[0] || m?.batches?.[0];
                          setDispenseItem({
                            medicine_id: medId || '',
                            brand_name: m?.brand_name || '',
                            batch_id: firstBatch?.id || '',
                            batch_number: firstBatch?.batch_number || '',
                            unit_price: parseFloat(firstBatch?.selling_price || 0),
                            available_qty: firstBatch?.current_qty || 0,
                            expiry_date: firstBatch?.expiry_date || '',
                            quantity: 1,
                          });
                        }}
                        placeholder="-- Choose Medicine --"
                        searchPlaceholder="Search medicines..."
                      >
                        <option value="">-- Choose Medicine --</option>
                        {medicines.filter((m) => m.status !== 'inactive').map((m) => (
                          <option key={m.id} value={m.id}>{m.brand_name} (Stock: {m.total_stock})</option>
                        ))}
                      </SearchableSelect>
                    </div>

                    <div>
                      <SearchableSelect
                        value={dispenseItem.batch_id}
                        onChange={(e) => {
                          const bId = parseInt(e.target.value, 10);
                          const m = medicines.find((item) => item.id === dispenseItem.medicine_id);
                          const b = m?.batches?.find((batch) => batch.id === bId);
                          setDispenseItem({
                            ...dispenseItem,
                            batch_id: bId || '',
                            batch_number: b?.batch_number || '',
                            unit_price: parseFloat(b?.selling_price || 0),
                            available_qty: b?.current_qty || 0,
                            expiry_date: b?.expiry_date || '',
                          });
                        }}
                        placeholder="-- Choose Batch --"
                        searchPlaceholder="Search batches..."
                      >
                        <option value="">-- Choose Batch --</option>
                        {(medicines.find((m) => m.id === dispenseItem.medicine_id)?.batches || []).map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.batch_number} (Avail: {b.current_qty} | Exp: {b.expiry_date})
                          </option>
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
                        className="w-24 px-2.5 h-10 border border-slate-300 dark:border-navy-700 rounded-xl text-xs bg-white dark:bg-[#071629] text-slate-900 dark:text-slate-100"
                        placeholder="Qty"
                      />
                      <Button type="button" variant="secondary" size="md" onClick={handleAddDispenseItem}>
                        <Plus className="w-3.5 h-3.5 mr-1" /> Add
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Dispense Cart Table */}
                {dispenseForm.items.length > 0 && (
                  <div className="overflow-x-auto rounded-[14px] border border-slate-200 dark:border-navy-700">
                    <table className="w-full text-left text-xs min-w-[700px]">
                      <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33] text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-navy-700">
                        <tr>
                          <th className="py-2.5 px-3 uppercase tracking-wider">Medicine</th>
                          <th className="py-2.5 px-3 uppercase tracking-wider">Batch #</th>
                          <th className="py-2.5 px-3 uppercase tracking-wider text-center">Qty</th>
                          <th className="py-2.5 px-3 uppercase tracking-wider text-right font-mono">Unit Price</th>
                          <th className="py-2.5 px-3 uppercase tracking-wider text-right font-mono">Line Total</th>
                          <th className="py-2.5 px-3 uppercase tracking-wider text-center">Remove</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dispenseForm.items.map((it, idx) => (
                          <tr key={idx} className="h-[46px]">
                            <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">{it.brand_name}</td>
                            <td className="py-2 px-3 font-mono text-slate-500 dark:text-slate-400">{it.batch_number || it.batch_id}</td>
                            <td className="py-2 px-3 text-center font-bold">{it.quantity}</td>
                            <td className="py-2 px-3 text-right font-mono">{formatPKR(it.unit_price)}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {formatPKR(it.quantity * it.unit_price)}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <Button type="button" variant="ghost" size="sm" onClick={() => handleRemoveDispenseItem(idx)} className="h-7 w-7 p-0 text-rose-500">
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 dark:border-navy-800">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {(() => {
                      const selPat = patients.find((p) => String(p.id) === String(dispenseForm.patient_id));
                      if (selPat?.benefit_eligible) {
                        return (
                          <span>
                            Catalog Total: <span className="line-through text-slate-400 font-mono mx-1">{formatPKR(dispenseCartTotal)}</span>
                            <span className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 ml-1">Patient Payable: Rs. 0.00 (Free Treatment)</span>
                          </span>
                        );
                      }
                      return (
                        <span>
                          Cart Total: <span className="text-sm font-bold font-mono text-[#087F8C] ml-1">{formatPKR(dispenseCartTotal)}</span>
                        </span>
                      );
                    })()}
                  </div>
                  <div className="flex items-center gap-2">
                    {dispenseForm.items.length > 0 && (
                      <Button type="button" variant="outline" size="md" onClick={() => setDispenseForm({ patient_id: '', items: [] })}>
                        Clear Cart
                      </Button>
                    )}
                    <Button type="submit" variant="primary" size="md" loading={submitting} disabled={patients.length === 0 || medicines.length === 0}>
                      <ShoppingBag className="w-4 h-4 mr-1.5" /> Dispense & Generate Pharmacy Invoice
                    </Button>
                  </div>
                </div>
              </form>
            </Card>

            {/* Recent Dispense History Ledger */}
            <Card title="Recent Dispense Ledger" subtitle="Real-time history of dispensed items posted to stock ledger" noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[920px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Timestamp</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Medicine</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Batch #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[80px] text-center">Qty Out</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Unit Rate</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-right font-mono">Total</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Remarks</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Dispensed By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {dispenseLoading ? (
                      <tr><td colSpan="8" className="py-8 text-center"><LoadingSpinner text="Loading dispense history..." /></td></tr>
                    ) : dispensePagination.paginatedItems.length === 0 ? (
                      <tr><td colSpan="8" className="py-8 text-center text-slate-400">No medicine dispenses recorded yet.</td></tr>
                    ) : dispensePagination.paginatedItems.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[50px]">
                        <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">{String(d.created_at || '').slice(0, 19).replace('T', ' ')}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">{d.brand_name}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">{d.batch_number || '-'}</td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-rose-600 whitespace-nowrap">{Math.abs(Number(d.quantity_change || 0))}</td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">{formatPKR(d.unit_rate || 0)}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">{formatPKR(d.total_amount || 0)}</td>
                        <td className="py-2.5 px-3 text-slate-500 max-w-[180px] truncate">{d.remarks || '-'}</td>
                        <td className="py-2.5 px-3 font-medium whitespace-nowrap">{d.dispensed_by || 'System'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={dispensePagination.page}
                totalPages={dispensePagination.totalPages}
                total={dispensePagination.total}
                limit={dispensePagination.limit}
                onPageChange={dispensePagination.setPage}
                onLimitChange={dispensePagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* 4. Adjustments History Tab */}
        {activeTab === 'adjustments' && (
          <Card noPadding>
            <div className="overflow-x-auto rounded-[14px]">
              <table className="w-full text-left text-xs min-w-[960px]">
                <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Adj #</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Medicine / Batch</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[150px]">Type</th>
                    <th className="py-3.5 px-3 uppercase tracking-wider min-w-[80px] text-center">Qty Change</th>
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
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <Badge variant={a.adjustment_type === 'positive_adj' || a.adjustment_type === 'patient_return' ? 'success' : 'warning'}>
                          {a.adjustment_type}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold whitespace-nowrap">{a.quantity_change}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">{formatPKR(a.total_value || 0)}</td>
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

        {/* Modal 1: Add Medicine */}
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
                  placeholder="e.g. GSK, Abbott, Pfizer"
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

        {/* Modal 2: Edit Medicine */}
        <Modal
          isOpen={isEditMedModalOpen}
          onClose={() => { setIsEditMedModalOpen(false); setEditingMedicine(null); }}
          title={editingMedicine ? `Edit Medicine — ${editingMedicine.brand_name}` : 'Edit Medicine'}
          subtitle="Updates master formulary details in Railway MySQL"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleUpdateMedicine} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Brand Name *</label>
                <input
                  type="text"
                  required
                  value={editMedForm.brand_name}
                  onChange={(e) => setEditMedForm({ ...editMedForm, brand_name: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Generic Name *</label>
                <input
                  type="text"
                  required
                  value={editMedForm.generic_name}
                  onChange={(e) => setEditMedForm({ ...editMedForm, generic_name: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Category *</label>
                <select
                  value={editMedForm.category}
                  onChange={(e) => setEditMedForm({ ...editMedForm, category: e.target.value })}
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
                  value={editMedForm.strength}
                  onChange={(e) => setEditMedForm({ ...editMedForm, strength: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Dispensing Unit</label>
                <input
                  type="text"
                  value={editMedForm.unit}
                  onChange={(e) => setEditMedForm({ ...editMedForm, unit: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Manufacturer</label>
                <input
                  type="text"
                  value={editMedForm.manufacturer}
                  onChange={(e) => setEditMedForm({ ...editMedForm, manufacturer: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Min Reorder Level</label>
                <input
                  type="number"
                  min="0"
                  value={editMedForm.min_reorder_level}
                  onChange={(e) => setEditMedForm({ ...editMedForm, min_reorder_level: parseInt(e.target.value, 10) || 0 })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select
                  value={editMedForm.status}
                  onChange={(e) => setEditMedForm({ ...editMedForm, status: e.target.value })}
                  className={inputCls}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsEditMedModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>Save Changes</Button>
            </div>
          </form>
        </Modal>

        {/* Modal 3: Add Stock Batch Receipt */}
        <Modal
          isOpen={isAddBatchModalOpen}
          onClose={() => setIsAddBatchModalOpen(false)}
          title="Stock Receipt / Add Medicine Batch"
          subtitle="Records batch number, expiry date, purchase rate, selling price and stock ledger movement"
          size="lg"
        >
          <PrerequisiteAlert
            items={[
              medicines.length === 0 ? { message: 'No medicines available. Please add medicines before proceeding.', href: '/pharmacy', linkLabel: 'New Medicine Master', module: 'pharmacy' } : null,
            ]}
          />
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

        {/* Modal 4: Inventory Adjustment & Write-Off */}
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
                {batches.filter((b) => !adjForm.medicine_id || String(b.medicine_id) === String(adjForm.medicine_id)).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batch_number} — {b.brand_name} (Avail: {b.current_qty} | Cost: Rs. {parseFloat(b.purchase_rate || 0).toFixed(2)})
                  </option>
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
                  <option value="negative_adj">Negative Count Adjustment</option>
                  <option value="positive_adj">Positive Count Adjustment</option>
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

        {/* Modal 5: Permanent Deletion */}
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

export default function PharmacyPage() {
  return (
    <Suspense fallback={<AppLayout><div className="py-20 flex justify-center"><LoadingSpinner text="Loading Pharmacy & Stock module..." /></div></AppLayout>}>
      <PharmacyContent />
    </Suspense>
  );
}
