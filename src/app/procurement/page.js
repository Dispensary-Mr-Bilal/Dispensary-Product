'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShoppingCart, Plus, Package, Truck, Layers, CheckCircle2,
  AlertCircle, Search, Eye, Edit, DollarSign, Printer, Phone, Mail, Trash2, Power, RotateCcw
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner,
  Tabs, SearchableSelect, SearchInput, Pagination, usePagination, formatPKR, PrerequisiteAlert
} from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function ProcurementPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [grns, setGrns] = useState([]);
  const [storeItems, setStoreItems] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('orders');

  // Search states for tabs
  const [poSearch, setPoSearch] = useState('');
  const [grnSearch, setGrnSearch] = useState('');
  const [supSearch, setSupSearch] = useState('');
  const [storeSearch, setStoreSearch] = useState('');
  const [paySearch, setPaySearch] = useState('');

  // Modals
  const [isAddSupplierOpen, setIsAddSupplierOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [isCreatePOOpen, setIsCreatePOOpen] = useState(false);
  const [isGRNOpen, setIsGRNOpen] = useState(false);
  const [isSupPayOpen, setIsSupPayOpen] = useState(false);
  const [isNewStoreOpen, setIsNewStoreOpen] = useState(false);
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [storeForm, setStoreForm] = useState({ item_name: '', category: 'Medical Consumables', current_qty: 50, unit: 'Pcs', min_reorder_level: 20 });
  const [issueForm, setIssueForm] = useState({ store_item_id: '', item_name: '', department: 'OPD', requested_by: '', quantity: 1, notes: '' });
  const [supplierPayments, setSupplierPayments] = useState([]);
  const [supPayForm, setSupPayForm] = useState({
    supplier_id: '',
    amount: '',
    payment_method: 'bank_transfer',
    reference_number: '',
    notes: '',
  });

  // Supplier form
  const [supForm, setSupForm] = useState({
    supplier_name: '',
    contact_person: '',
    phone: '',
    email: '',
    address: '',
    tax_number: '',
  });

  // PO form
  const [poForm, setPoForm] = useState({
    supplier_id: '',
    order_date: new Date().toISOString().split('T')[0],
    expected_date: '2026-12-31',
    tax_amount: 0,
    items: [],
  });
  const [poItem, setPoItem] = useState({
    item_type: 'medicine',
    item_id: '',
    item_name: '',
    quantity: 100,
    unit_price: 1.5,
  });

  // GRN form
  const [grnForm, setGrnForm] = useState({
    purchase_order_id: '',
    supplier_id: '',
    invoice_ref: '',
    items: [],
  });
  const [grnItem, setGrnItem] = useState({
    item_id: '',
    item_name: '',
    batch_number: 'BATCH-2026-A1',
    expiry_date: '2028-12-31',
    quantity_received: 100,
    unit_cost: 1.5,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Permanent Delete Modal state for Suppliers
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [supplierToDelete, setSupplierToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDeleteSupplier = async () => {
    if (!supplierToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/procurement/suppliers?id=${supplierToDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.message || json.error || 'Failed to permanently delete supplier.');
        return;
      }
      setDeleteModalOpen(false);
      setSupplierToDelete(null);
      fetchProcurementData();
    } catch (err) {
      setDeleteError(err.message || 'Network error deleting supplier.');
    } finally {
      setDeleting(false);
    }
  };

  const fetchProcurementData = useCallback(async () => {
    try {
      setLoading(true);
      const responses = await Promise.all([
        fetch('/api/procurement/suppliers?includeInactive=1'),
        fetch('/api/procurement/orders'),
        fetch('/api/procurement/grn'),
        fetch('/api/procurement/stores'),
        fetch('/api/pharmacy'),
        fetch('/api/procurement/suppliers/payments'),
      ]);
      const [supJson, poJson, grnJson, strJson, medJson, spJson] = await Promise.all([
        ...responses.map((res) => res.json()),
      ]);
      if (supJson.success) setSuppliers(supJson.data || []);
      if (poJson.success) setPurchaseOrders(poJson.data || []);
      if (grnJson.success) setGrns(grnJson.data || []);
      if (strJson.success) setStoreItems(strJson.data || []);
      if (medJson.success) setMedicines(medJson.data || []);
      if (spJson.success) setSupplierPayments(spJson.data || []);
    } catch (err) {
      console.error('Error fetching procurement:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProcurementData();
  }, [fetchProcurementData]);

  const resetSupplierModal = () => {
    setIsAddSupplierOpen(false);
    setEditingSupplier(null);
    setSupForm({
      supplier_name: '',
      contact_person: '',
      phone: '',
      email: '',
      address: '',
      tax_number: '',
    });
  };

  const handleSaveSupplier = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/procurement/suppliers', {
        method: editingSupplier ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingSupplier ? { id: editingSupplier.id, ...supForm } : supForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to ${editingSupplier ? 'update' : 'add'} supplier`);
      } else {
        resetSupplierModal();
        setSuccessMsg(editingSupplier ? 'Supplier updated successfully.' : 'Supplier registered successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchProcurementData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSupplierActive = async (sup) => {
    setError('');
    try {
      const res = await fetch('/api/procurement/suppliers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: sup.id, is_active: sup.is_active ? 0 : 1 }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to update supplier status');
        return;
      }
      setSuccessMsg(`Supplier ${sup.supplier_name} ${sup.is_active ? 'deactivated' : 'reactivated'}.`);
      setTimeout(() => setSuccessMsg(''), 4000);
      fetchProcurementData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePOStatus = async (poId, status) => {
    setError('');
    try {
      const res = await fetch('/api/procurement/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: poId, status }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || `Failed to mark PO as ${status}`);
        return;
      }
      setSuccessMsg(`Purchase order status updated to ${status}.`);
      setTimeout(() => setSuccessMsg(''), 4000);
      fetchProcurementData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReverseSupplierPayment = async (paymentId) => {
    setError('');
    try {
      const res = await fetch('/api/procurement/suppliers/payments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: paymentId, action: 'reverse', reason: 'Authorized reversal from Procurement UI' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to reverse supplier payment');
        return;
      }
      setSuccessMsg(`Supplier payment reversed via ${json.data?.reversalJournal || 'reversing journal'}.`);
      setTimeout(() => setSuccessMsg(''), 4000);
      fetchProcurementData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateStoreItem = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/procurement/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          item_name: storeForm.item_name.trim(),
          category: storeForm.category.trim(),
          current_qty: parseInt(storeForm.current_qty || 0, 10),
          unit: storeForm.unit.trim() || 'Pcs',
          min_reorder_level: parseInt(storeForm.min_reorder_level || 20, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to add store consumable item');
      } else {
        setIsNewStoreOpen(false);
        setStoreForm({ item_name: '', category: 'Medical Consumables', current_qty: 50, unit: 'Pcs', min_reorder_level: 20 });
        setSuccessMsg(`Store item ${json.data?.itemCode || ''} registered.`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchProcurementData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueStoreItem = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/procurement/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'issue',
          department: issueForm.department.trim(),
          requested_by: issueForm.requested_by.trim(),
          notes: issueForm.notes.trim() || null,
          items: [{
            store_item_id: parseInt(issueForm.store_item_id, 10),
            item_name: issueForm.item_name,
            quantity: parseInt(issueForm.quantity || 1, 10),
          }],
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to issue store consumable');
      } else {
        setIsIssueModalOpen(false);
        setIssueForm({ store_item_id: '', item_name: '', department: 'OPD', requested_by: '', quantity: 1, notes: '' });
        setSuccessMsg(`Consumables issued (${json.data?.issueNumber || ''}).`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchProcurementData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddPOItem = () => {
    if (!poItem.item_name || poItem.quantity <= 0) return;
    setPoForm((prev) => ({ ...prev, items: [...prev.items, { ...poItem }] }));
    setPoItem({ item_type: 'medicine', item_id: '', item_name: '', quantity: 100, unit_price: 1.5 });
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    setError('');
    if (poForm.items.length === 0) {
      setError('Please add at least one line item to the purchase order');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/procurement/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...poForm,
          supplier_id: parseInt(poForm.supplier_id, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to create PO');
      } else {
        setIsCreatePOOpen(false);
        setPoForm({ supplier_id: '', order_date: new Date().toISOString().split('T')[0], expected_date: '2026-12-31', tax_amount: 0, items: [] });
        setSuccessMsg('Purchase order issued successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchProcurementData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddGRNItem = () => {
    if (!grnItem.item_name || grnItem.quantity_received <= 0) return;
    setGrnForm((prev) => ({ ...prev, items: [...prev.items, { ...grnItem }] }));
    setGrnItem({ item_id: '', item_name: '', batch_number: 'BATCH-2026-B1', expiry_date: '2028-12-31', quantity_received: 100, unit_cost: 1.5 });
  };

  const handleCreateGRN = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (grnForm.items.length === 0) {
      setError('Add at least one received batch item');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/procurement/grn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...grnForm,
          supplier_id: parseInt(grnForm.supplier_id, 10),
          purchase_order_id: grnForm.purchase_order_id ? parseInt(grnForm.purchase_order_id, 10) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to process GRN');
      } else {
        setSuccessMsg(`Goods Receipt verified under ${json.data.grnNumber}! Stock updated and AP Journal ${json.data.journalEntry} posted.`);
        setTimeout(() => setSuccessMsg(''), 4000);
        setIsGRNOpen(false);
        setGrnForm({ purchase_order_id: '', supplier_id: '', invoice_ref: '', items: [] });
        fetchProcurementData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSupplierPayment = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/procurement/suppliers/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...supPayForm,
          supplier_id: parseInt(supPayForm.supplier_id, 10),
          amount: parseFloat(supPayForm.amount),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Supplier payment failed');
      } else {
        setSuccessMsg(`Supplier payment ${json.data?.paymentNumber || ''} posted! Remaining balance: ${formatPKR(parseFloat(json.data?.newSupplierBalance || 0))}`);
        setTimeout(() => setSuccessMsg(''), 4000);
        setIsSupPayOpen(false);
        setSupPayForm({ supplier_id: '', amount: '', payment_method: 'bank_transfer', reference_number: '', notes: '' });
        fetchProcurementData();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered lists
  const filteredPOs = useMemo(() => {
    return purchaseOrders.filter(po => {
      const q = poSearch.toLowerCase();
      return !poSearch ||
        (po.po_number && po.po_number.toLowerCase().includes(q)) ||
        (po.supplier_name && po.supplier_name.toLowerCase().includes(q));
    });
  }, [purchaseOrders, poSearch]);

  const filteredGRNs = useMemo(() => {
    return grns.filter(g => {
      const q = grnSearch.toLowerCase();
      return !grnSearch ||
        (g.grn_number && g.grn_number.toLowerCase().includes(q)) ||
        (g.supplier_name && g.supplier_name.toLowerCase().includes(q)) ||
        (g.po_number && g.po_number.toLowerCase().includes(q));
    });
  }, [grns, grnSearch]);

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter(s => {
      const q = supSearch.toLowerCase();
      return !supSearch ||
        (s.supplier_name && s.supplier_name.toLowerCase().includes(q)) ||
        (s.supplier_code && s.supplier_code.toLowerCase().includes(q)) ||
        (s.contact_person && s.contact_person.toLowerCase().includes(q)) ||
        (s.phone && s.phone.toLowerCase().includes(q));
    });
  }, [suppliers, supSearch]);

  const filteredStores = useMemo(() => {
    return storeItems.filter(st => {
      const q = storeSearch.toLowerCase();
      return !storeSearch ||
        (st.item_name && st.item_name.toLowerCase().includes(q)) ||
        (st.item_code && st.item_code.toLowerCase().includes(q)) ||
        (st.category && st.category.toLowerCase().includes(q));
    });
  }, [storeItems, storeSearch]);

  const filteredPayments = useMemo(() => {
    return supplierPayments.filter(sp => {
      const q = paySearch.toLowerCase();
      return !paySearch ||
        (sp.payment_number && sp.payment_number.toLowerCase().includes(q)) ||
        (sp.supplier_name && String(sp.supplier_name).toLowerCase().includes(q)) ||
        (sp.reference_number && sp.reference_number.toLowerCase().includes(q));
    });
  }, [supplierPayments, paySearch]);

  // Pagination hooks
  const poPagination = usePagination(filteredPOs, 25);
  const grnPagination = usePagination(filteredGRNs, 25);
  const supPagination = usePagination(filteredSuppliers, 25);
  const storePagination = usePagination(filteredStores, 25);
  const payPagination = usePagination(filteredPayments, 25);

  const tabs = [
    { id: 'orders', label: 'Purchase Orders', badge: purchaseOrders.length || undefined },
    { id: 'grn', label: 'Goods Receipt Notes (GRN)', badge: grns.length || undefined },
    { id: 'suppliers', label: 'Suppliers Master', badge: suppliers.length || undefined },
    { id: 'payments', label: 'Supplier Payments', badge: supplierPayments.length || undefined },
    { id: 'stores', label: 'Consumables & Store Items', badge: storeItems.length || undefined },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          stacked
          title="Procurement, Suppliers & Stores"
          subtitle="Workflow D: Purchase requests, vendor orders, Goods Receipt Notes (GRN), inventory stock-in and accounts payable"
          breadcrumb={['Operations', 'Procurement']}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="outline" size="md" onClick={() => { setEditingSupplier(null); setError(''); setSupForm({ supplier_name: '', contact_person: '', phone: '', email: '', address: '', tax_number: '' }); setIsAddSupplierOpen(true); }}>
                <Plus className="w-4 h-4 mr-1 text-slate-500" /> New Supplier
              </Button>
              <Button variant="outline" size="md" onClick={() => { setError(''); setIsSupPayOpen(true); }}>
                <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600" /> Pay Supplier
              </Button>
              <Button variant="secondary" size="md" onClick={() => setIsCreatePOOpen(true)}>
                <ShoppingCart className="w-4 h-4 mr-1" /> Create Purchase Order
              </Button>
              <Button variant="primary" size="md" onClick={() => setIsGRNOpen(true)}>
                <Truck className="w-4 h-4 mr-1" /> Process Goods Receipt (GRN)
              </Button>
            </div>
          }
        />

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && !isAddSupplierOpen && !isCreatePOOpen && !isGRNOpen && !isSupPayOpen && !isNewStoreOpen && !isIssueModalOpen && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between gap-2 font-medium shadow-sm">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {/* Tab 1: Purchase Orders */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={poSearch}
                onChange={(e) => setPoSearch(e.target.value)}
                placeholder="Search POs by Number, Supplier..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[960px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">PO #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Order Date</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Supplier Vendor</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Items Summary</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right font-mono">Grand Total</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px] text-center">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                      <tr>
                        <td colSpan="7" className="text-center py-10">
                          <LoadingSpinner text="Loading purchase orders..." />
                        </td>
                      </tr>
                    ) : poPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-6">
                          <EmptyState
                            icon={ShoppingCart}
                            title="No purchase orders recorded yet"
                            description="Click 'Create Purchase Order' to issue a PO to a supplier."
                          />
                        </td>
                      </tr>
                    ) : (
                      poPagination.paginatedItems.map((po) => (
                        <tr key={po.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                          <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{po.po_number}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">{po.order_date}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">{po.supplier_name}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="text-slate-600 dark:text-slate-400">{po.items?.length || 0} line items</span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-slate-100 font-mono whitespace-nowrap">
                            {formatPKR(parseFloat(po.grand_total || 0))}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <Badge variant={po.status === 'received' ? 'success' : po.status === 'cancelled' ? 'danger' : 'primary'}>
                              {po.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {po.status !== 'received' && po.status !== 'cancelled' && (
                                <>
                                  {po.status !== 'approved' && (
                                    <Button variant="primary" size="xs" onClick={() => handlePOStatus(po.id, 'approved')} title="Approve Purchase Order">
                                      Approve
                                    </Button>
                                  )}
                                  <Button variant="outline" size="xs" className="text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => handlePOStatus(po.id, 'cancelled')} title="Cancel Purchase Order">
                                    Cancel
                                  </Button>
                                </>
                              )}
                              <Button variant="outline" size="xs" onClick={() => window.print()} title="Print PO Voucher">
                                <Printer className="w-3 h-3 mr-1" /> Print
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
                page={poPagination.page}
                totalPages={poPagination.totalPages}
                total={poPagination.total}
                limit={poPagination.limit}
                onPageChange={poPagination.setPage}
                onLimitChange={poPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 2: GRNs */}
        {activeTab === 'grn' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={grnSearch}
                onChange={(e) => setGrnSearch(e.target.value)}
                placeholder="Search Goods Receipt Notes by GRN #, Supplier, PO #..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[960px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">GRN #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Received Date</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Supplier</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">PO Reference</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[110px]">Invoice Ref</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right font-mono">Total Cost</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-center">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {grnPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-6">
                          <EmptyState icon={Truck} title="No Goods Receipt Notes processed yet" description="Process a GRN to record incoming shipments and post accounts payable." />
                        </td>
                      </tr>
                    ) : (
                      grnPagination.paginatedItems.map((g) => (
                        <tr key={g.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                          <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{g.grn_number}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">{g.received_date}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">{g.supplier_name}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">{g.po_number || 'Direct GRN'}</td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">{g.invoice_ref || '-'}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-slate-100 font-mono whitespace-nowrap">
                            {formatPKR(parseFloat(g.grand_total || 0))}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <Badge variant="success">Stocked & Posted</Badge>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <Button variant="outline" size="xs" onClick={() => window.print()} title="Print GRN Voucher">
                              <Printer className="w-3 h-3 mr-1" /> Print
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={grnPagination.page}
                totalPages={grnPagination.totalPages}
                total={grnPagination.total}
                limit={grnPagination.limit}
                onPageChange={grnPagination.setPage}
                onLimitChange={grnPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 3: Suppliers */}
        {activeTab === 'suppliers' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={supSearch}
                onChange={(e) => setSupSearch(e.target.value)}
                placeholder="Search suppliers by name, code, contact person..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[960px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Supplier</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[140px]">Contact Person</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[170px]">Phone & Email</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px]">Address</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px] text-right font-mono">Payable Balance</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px]">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px] text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {supPagination.paginatedItems.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-8">
                          <EmptyState icon={Package} title="No suppliers registered" description="Click 'New Supplier' to register a pharmaceutical distributor." />
                        </td>
                      </tr>
                    ) : (
                      supPagination.paginatedItems.map((s) => {
                        const bal = parseFloat(s.balance || 0);
                        return (
                          <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[9.5px] bg-slate-100 dark:bg-slate-800 text-teal-800 dark:text-teal-300 px-1.5 py-0.5 rounded font-bold">
                                  {s.supplier_code}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs">{s.supplier_name}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-medium">
                              {s.contact_person || 'Representative'}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                                {s.phone && <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-slate-400" />{s.phone}</div>}
                                {s.email && <div className="flex items-center gap-1"><Mail className="w-3 h-3 text-slate-400" />{s.email}</div>}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 text-xs truncate max-w-[160px]">
                              {s.address || '-'}
                            </td>
                            <td className={`py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap ${bal > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'}`}>
                              {formatPKR(bal)}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <Badge variant={s.is_active ? 'success' : 'neutral'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setSupPayForm({
                                      supplier_id: String(s.id),
                                      amount: bal > 0 ? bal.toFixed(2) : '',
                                      payment_method: 'bank_transfer',
                                      reference_number: '',
                                      notes: '',
                                    });
                                    setIsSupPayOpen(true);
                                  }}
                                  title="Pay supplier balance"
                                >
                                  <DollarSign className="w-3.5 h-3.5 mr-0.5 text-emerald-600" /> Pay
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setPoForm(prev => ({ ...prev, supplier_id: String(s.id) }));
                                    setIsCreatePOOpen(true);
                                  }}
                                  title="Create purchase order for this supplier"
                                >
                                  <ShoppingCart className="w-3.5 h-3.5 mr-0.5" /> Order
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditingSupplier(s);
                                    setError('');
                                    setSupForm({
                                      supplier_name: s.supplier_name || '',
                                      contact_person: s.contact_person || '',
                                      phone: s.phone || '',
                                      email: s.email || '',
                                      address: s.address || '',
                                      tax_number: s.tax_number || '',
                                    });
                                    setIsAddSupplierOpen(true);
                                  }}
                                  title="Edit Supplier"
                                  aria-label="Edit Supplier"
                                  className="h-7 w-7 p-0 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 rounded-lg"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleSupplierActive(s)}
                                  title={s.is_active ? 'Deactivate Supplier' : 'Reactivate Supplier'}
                                  aria-label={s.is_active ? 'Deactivate Supplier' : 'Reactivate Supplier'}
                                  className={`h-7 w-7 p-0 rounded-lg ${s.is_active ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40' : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}`}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSupplierToDelete(s);
                                    setDeleteError('');
                                    setDeleteModalOpen(true);
                                  }}
                                  title="Permanently Delete Supplier"
                                  aria-label="Permanently Delete Supplier"
                                  className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={supPagination.page}
                totalPages={supPagination.totalPages}
                total={supPagination.total}
                limit={supPagination.limit}
                onPageChange={supPagination.setPage}
                onLimitChange={supPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 4: Supplier Payments */}
        {activeTab === 'payments' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                placeholder="Search payments by voucher #, supplier, or reference..."
                className="flex-1 w-full"
              />
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[850px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Voucher #</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[180px]">Supplier</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Method</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Reference</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right font-mono">Amount</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px]">Status</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[160px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payPagination.paginatedItems.length === 0 ? (
                      <tr><td colSpan="7" className="py-8 text-center text-slate-400">No supplier settlements recorded yet.</td></tr>
                    ) : payPagination.paginatedItems.map((sp) => (
                      <tr key={sp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                        <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{sp.payment_number}</td>
                        <td className="py-2.5 px-3 font-semibold">{sp.supplier_name || sp.supplier_id}</td>
                        <td className="py-2.5 px-3 capitalize whitespace-nowrap">{sp.payment_method ? sp.payment_method.replace(/_/g, ' ') : '-'}</td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">{sp.reference_number || '-'}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                          {formatPKR(parseFloat(sp.amount || 0))}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <Badge variant={sp.status === 'reversed' ? 'danger' : 'success'}>{sp.status || 'posted'}</Badge>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {sp.status !== 'reversed' && (
                              <Button variant="outline" size="xs" className="text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => handleReverseSupplierPayment(sp.id)} title="Reverse Payment & Restore AP">
                                <RotateCcw className="w-3 h-3 mr-1" /> Reverse
                              </Button>
                            )}
                            <Button variant="outline" size="sm" onClick={() => window.print()}>
                              <Printer className="w-3.5 h-3.5 mr-1" /> Slip
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={payPagination.page}
                totalPages={payPagination.totalPages}
                total={payPagination.total}
                limit={payPagination.limit}
                onPageChange={payPagination.setPage}
                onLimitChange={payPagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* Tab 5: Stores & Consumables */}
        {activeTab === 'stores' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
              <SearchInput
                value={storeSearch}
                onChange={(e) => setStoreSearch(e.target.value)}
                placeholder="Search consumables by item code, name, category..."
                className="flex-1 w-full"
              />
              <Button variant="primary" size="sm" onClick={() => { setError(''); setIsNewStoreOpen(true); }}>
                <Plus className="w-3.5 h-3.5 mr-1" /> New Store Item
              </Button>
            </div>

            <Card noPadding>
              <div className="overflow-x-auto rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[850px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px] border-b border-slate-200 dark:border-navy-700">
                    <tr>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[120px]">Item Tag</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[200px]">Description</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px]">Category</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[130px] text-right font-mono">Current Quantity</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[90px] text-right">Unit</th>
                      <th className="py-3.5 px-3 uppercase tracking-wider min-w-[100px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {storePagination.paginatedItems.length === 0 ? (
                      <tr><td colSpan="6" className="py-8 text-center text-slate-400">No store consumables registered.</td></tr>
                    ) : storePagination.paginatedItems.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[52px]">
                        <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">{st.item_code}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">{st.item_name}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <Badge variant="default">{st.category}</Badge>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-700 dark:text-[#087F8C] whitespace-nowrap">
                          {st.current_qty}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-500 whitespace-nowrap">{st.unit}</td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => {
                              setError('');
                              setIssueForm({ store_item_id: String(st.id), item_name: st.item_name, department: 'OPD', requested_by: '', quantity: 1, notes: '' });
                              setIsIssueModalOpen(true);
                            }}
                            title="Issue Consumable to Department"
                          >
                            Issue
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={storePagination.page}
                totalPages={storePagination.totalPages}
                total={storePagination.total}
                limit={storePagination.limit}
                onPageChange={storePagination.setPage}
                onLimitChange={storePagination.setLimit}
                limits={[10, 25, 50, 100]}
              />
            </Card>
          </div>
        )}

        {/* 1. New / Edit Supplier Modal */}
        <Modal
          isOpen={isAddSupplierOpen}
          onClose={resetSupplierModal}
          title={editingSupplier ? `Edit Supplier: ${editingSupplier.supplier_code}` : 'Register Medicine / Equipment Supplier'}
          subtitle="Vendor master record and accounts payable balance ledger"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveSupplier} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Supplier Company Name *</label>
              <input
                type="text"
                required
                value={supForm.supplier_name}
                onChange={(e) => setSupForm({ ...supForm, supplier_name: e.target.value })}
                placeholder="e.g. Apex Medical Distributors"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Contact Person</label>
              <input
                type="text"
                value={supForm.contact_person}
                onChange={(e) => setSupForm({ ...supForm, contact_person: e.target.value })}
                placeholder="e.g. David Vance"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Phone *</label>
                <input
                  type="text"
                  required
                  value={supForm.phone}
                  onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
                  placeholder="+92 300 1234567"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <input
                  type="email"
                  value={supForm.email}
                  onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                  placeholder="orders@apexmed.com"
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Address</label>
                <input
                  type="text"
                  value={supForm.address}
                  onChange={(e) => setSupForm({ ...supForm, address: e.target.value })}
                  placeholder="Office / Warehouse address"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>NTN / Tax #</label>
                <input
                  type="text"
                  value={supForm.tax_number}
                  onChange={(e) => setSupForm({ ...supForm, tax_number: e.target.value })}
                  placeholder="Optional tax registration"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={resetSupplierModal}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                {editingSupplier ? 'Update Supplier' : 'Save Supplier Master'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* 2. Process Goods Receipt (GRN) Modal */}
        <Modal
          isOpen={isGRNOpen}
          onClose={() => setIsGRNOpen(false)}
          title="Process Goods Receipt Note (GRN - Workflow D)"
          subtitle="Receives physical stock, creates pharmacy batches, updates stock ledger and posts Accounts Payable journal"
          size="lg"
        >
          <PrerequisiteAlert
            items={[
              suppliers.length === 0 ? { message: 'No suppliers available. Please add a supplier first.', href: '/procurement', linkLabel: 'New Supplier', module: 'procurement' } : null,
              medicines.length === 0 ? { message: 'No medicines available. Please add medicines before proceeding.', href: '/pharmacy', linkLabel: 'Add Medicine', module: 'pharmacy' } : null,
            ]}
          />
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateGRN} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Select Supplier *</label>
                <SearchableSelect
                  required
                  value={grnForm.supplier_id}
                  onChange={(e) => setGrnForm({ ...grnForm, supplier_id: e.target.value })}
                  placeholder="-- Choose Supplier --"
                  searchPlaceholder="Search suppliers by name..."
                >
                  <option value="">-- Choose Supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.supplier_name}</option>
                  ))}
                </SearchableSelect>
              </div>
              <div>
                <label className={labelCls}>Vendor Invoice / Delivery Note Ref</label>
                <input
                  type="text"
                  value={grnForm.invoice_ref}
                  onChange={(e) => setGrnForm({ ...grnForm, invoice_ref: e.target.value })}
                  placeholder="e.g. INV-APEX-9921"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Line Item Input */}
            <div className="p-3 bg-slate-50 dark:bg-[#0E1B33]/40 border border-slate-200 dark:border-navy-700 rounded-xl space-y-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300 block text-[11px]">Add Received Medicine Batch</span>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="sm:col-span-2">
                  <SearchableSelect
                    value={grnItem.item_id}
                    onChange={(e) => {
                      const mId = parseInt(e.target.value, 10);
                      const m = medicines.find(item => item.id === mId);
                      setGrnItem({ ...grnItem, item_id: mId, item_name: m?.brand_name || '' });
                    }}
                    placeholder="-- Choose Medicine --"
                    searchPlaceholder="Search medicines by brand or generic name..."
                  >
                    <option value="">-- Choose Medicine --</option>
                    {medicines.map((m) => (
                      <option key={m.id} value={m.id}>{m.brand_name} ({m.generic_name})</option>
                    ))}
                  </SearchableSelect>
                </div>
                <div>
                  <input
                    type="text"
                    value={grnItem.batch_number}
                    onChange={(e) => setGrnItem({ ...grnItem, batch_number: e.target.value })}
                    placeholder="Batch #"
                    className={inputCls}
                  />
                </div>
                <div>
                  <input
                    type="date"
                    value={grnItem.expiry_date}
                    onChange={(e) => setGrnItem({ ...grnItem, expiry_date: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex gap-2 items-center">
                <input
                  type="number"
                  min="1"
                  value={grnItem.quantity_received}
                  onChange={(e) => setGrnItem({ ...grnItem, quantity_received: parseInt(e.target.value, 10) || 1 })}
                  placeholder="Qty Received"
                  className={`${inputCls} w-32`}
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={grnItem.unit_cost}
                  onChange={(e) => setGrnItem({ ...grnItem, unit_cost: parseFloat(e.target.value) || 0 })}
                  placeholder="Unit Cost (Rs.)"
                  className={`${inputCls} w-32`}
                />
                <Button type="button" variant="primary" size="sm" onClick={handleAddGRNItem}>
                  Add to GRN
                </Button>
              </div>
            </div>

            {/* GRN Items List */}
            {grnForm.items.length > 0 && (
              <table className="w-full text-left text-xs border border-slate-200 dark:border-navy-700 rounded overflow-hidden">
                <thead className="bg-slate-100 dark:bg-[#0E1B33] text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-2 px-3">Item</th>
                    <th className="py-2 px-3">Batch #</th>
                    <th className="py-2 px-3">Expiry</th>
                    <th className="py-2 px-3 text-center">Qty</th>
                    <th className="py-2 px-3 text-right">Unit Cost</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {grnForm.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">{it.item_name}</td>
                      <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400">{it.batch_number}</td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{it.expiry_date}</td>
                      <td className="py-2 px-3 text-center font-bold text-slate-900 dark:text-slate-100">{it.quantity_received}</td>
                      <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">Rs. {it.unit_cost.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                        {formatPKR(it.quantity_received * it.unit_cost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsGRNOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Verify GRN & Post Accounts Payable
              </Button>
            </div>
          </form>
        </Modal>

        {/* 3. Create PO Modal */}
        <Modal
          isOpen={isCreatePOOpen}
          onClose={() => setIsCreatePOOpen(false)}
          title="Create Purchase Order (PO)"
          subtitle="Issue official purchase request to medical vendor"
          size="lg"
        >
          <PrerequisiteAlert
            items={[
              suppliers.length === 0 ? { message: 'No suppliers available. Please add a supplier first.', href: '/procurement', linkLabel: 'New Supplier', module: 'procurement' } : null,
            ]}
          />
          <form onSubmit={handleCreatePO} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Supplier *</label>
              <SearchableSelect
                required
                value={poForm.supplier_id}
                onChange={(e) => setPoForm({ ...poForm, supplier_id: e.target.value })}
                placeholder="-- Choose Supplier --"
                searchPlaceholder="Search suppliers by name..."
              >
                <option value="">-- Choose Supplier --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.supplier_name}</option>
                ))}
              </SearchableSelect>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-[#0E1B33]/40 border border-slate-200 dark:border-navy-700 rounded-lg space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <input
                    type="text"
                    value={poItem.item_name}
                    onChange={(e) => setPoItem({ ...poItem, item_name: e.target.value })}
                    placeholder="Medicine / Supply Name"
                    className={inputCls}
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    value={poItem.quantity}
                    onChange={(e) => setPoItem({ ...poItem, quantity: parseInt(e.target.value, 10) || 1 })}
                    placeholder="Qty"
                    className={`${inputCls} w-20`}
                  />
                  <Button type="button" variant="primary" size="sm" onClick={handleAddPOItem}>
                    Add
                  </Button>
                </div>
              </div>
            </div>

            {poForm.items.length > 0 && (
              <div className="p-3 bg-slate-50 dark:bg-[#0E1B33]/40 rounded border border-slate-200 dark:border-navy-700 text-xs">
                {poForm.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between py-1 border-b border-slate-200 dark:border-navy-700 last:border-none">
                    <span className="text-slate-800 dark:text-slate-200">{it.item_name} x {it.quantity}</span>
                    <span className="font-bold text-slate-900 dark:text-slate-100">{formatPKR(it.quantity * it.unit_price)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsCreatePOOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save & Issue Purchase Order
              </Button>
            </div>
          </form>
        </Modal>

        {/* Supplier Payment Modal */}
        <Modal
          isOpen={isSupPayOpen}
          onClose={() => setIsSupPayOpen(false)}
          title="Post Supplier Payment Settlement"
          subtitle="Reduces Accounts Payable (2010) and supplier subledger balance atomically"
          size="md"
        >
          {error && <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}
          <form onSubmit={handleCreateSupplierPayment} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Select Supplier *</label>
              <SearchableSelect
                value={supPayForm.supplier_id}
                onChange={(e) => {
                  const sup = suppliers.find((s) => String(s.id) === String(e.target.value));
                  setSupPayForm({ ...supPayForm, supplier_id: e.target.value, amount: sup ? parseFloat(sup.balance || 0).toFixed(2) : '' });
                }}
                placeholder="-- Choose Supplier --"
              >
                <option value="">-- Choose Supplier --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.supplier_name} (Bal: {formatPKR(parseFloat(s.balance || 0))})</option>
                ))}
              </SearchableSelect>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Payment Amount (Rs.) *</label>
                <input type="number" step="0.01" min="0.01" required value={supPayForm.amount} onChange={(e) => setSupPayForm({ ...supPayForm, amount: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Payment Method *</label>
                <select value={supPayForm.payment_method} onChange={(e) => setSupPayForm({ ...supPayForm, payment_method: e.target.value })} className={inputCls}>
                  <option value="bank_transfer">Bank Transfer (1020)</option>
                  <option value="cash">Cash (1010)</option>
                  <option value="cheque">Cheque (1020)</option>
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Transaction Reference</label>
              <input type="text" value={supPayForm.reference_number} onChange={(e) => setSupPayForm({ ...supPayForm, reference_number: e.target.value })} placeholder="Cheque # / IBFT Ref" className={inputCls} />
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsSupPayOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>Post Supplier Payment</Button>
            </div>
          </form>
        </Modal>

        {/* New Store Consumable Item Modal */}
        <Modal
          isOpen={isNewStoreOpen}
          onClose={() => setIsNewStoreOpen(false)}
          title="Register New Store Consumable Item"
          subtitle="Track non-pharmacy dispensary supplies and surgical consumables"
          size="md"
        >
          {error && <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}
          <form onSubmit={handleCreateStoreItem} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Item Name *</label>
                <input type="text" required value={storeForm.item_name} onChange={(e) => setStoreForm({ ...storeForm, item_name: e.target.value })} placeholder="e.g. Surgical Gloves (Box)" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Category *</label>
                <input type="text" required value={storeForm.category} onChange={(e) => setStoreForm({ ...storeForm, category: e.target.value })} placeholder="e.g. Medical Consumables" className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Initial Quantity</label>
                <input type="number" min="0" value={storeForm.current_qty} onChange={(e) => setStoreForm({ ...storeForm, current_qty: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Unit</label>
                <input type="text" value={storeForm.unit} onChange={(e) => setStoreForm({ ...storeForm, unit: e.target.value })} placeholder="Box / Pcs" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Reorder Level</label>
                <input type="number" min="0" value={storeForm.min_reorder_level} onChange={(e) => setStoreForm({ ...storeForm, min_reorder_level: e.target.value })} className={inputCls} />
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsNewStoreOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>Save Store Item</Button>
            </div>
          </form>
        </Modal>

        {/* Issue Store Consumable Modal */}
        <Modal
          isOpen={isIssueModalOpen}
          onClose={() => setIsIssueModalOpen(false)}
          title={`Issue Consumable: ${issueForm.item_name || 'Store Item'}`}
          subtitle="Deducts store stock and logs departmental issuance"
          size="md"
        >
          {error && <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}
          <form onSubmit={handleIssueStoreItem} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Target Department *</label>
                <input type="text" required value={issueForm.department} onChange={(e) => setIssueForm({ ...issueForm, department: e.target.value })} placeholder="e.g. OPD / Ward / OT" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Requested By *</label>
                <input type="text" required value={issueForm.requested_by} onChange={(e) => setIssueForm({ ...issueForm, requested_by: e.target.value })} placeholder="Staff member name" className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Quantity to Issue *</label>
                <input type="number" min="1" required value={issueForm.quantity} onChange={(e) => setIssueForm({ ...issueForm, quantity: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Notes</label>
                <input type="text" value={issueForm.notes} onChange={(e) => setIssueForm({ ...issueForm, notes: e.target.value })} placeholder="Optional issuance remarks" className={inputCls} />
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsIssueModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>Confirm Issuance</Button>
            </div>
          </form>
        </Modal>

        {/* Permanent Deletion Modal for Suppliers */}
        <Modal
          isOpen={deleteModalOpen}
          onClose={() => { setDeleteModalOpen(false); setSupplierToDelete(null); }}
          title="Permanently Delete Supplier"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteModalOpen(false); setSupplierToDelete(null); }}>Cancel</Button>
              <Button variant="danger" loading={deleting} onClick={handleDeleteSupplier}>Delete Permanently</Button>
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
            <p>Are you sure you want to permanently delete supplier <strong className="text-slate-900 dark:text-white">{supplierToDelete?.supplier_name}</strong> ({supplierToDelete?.supplier_code})?</p>
            <p className="text-rose-600 dark:text-rose-400 font-medium text-[11px]">
              Notice: Hard deletion is strictly blocked with HTTP 409 Conflict if this supplier has existing purchase orders or an outstanding payable balance.
            </p>
          </div>
        </Modal>
      </div>
    </AppLayout>
  );
}
