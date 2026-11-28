'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  ShoppingCart, Plus, Package, Truck, Layers, CheckCircle2, 
  AlertCircle 
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, Tabs, SearchableSelect } from '@/components/ui/UiElements';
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

  // Modals
  const [isAddSupplierOpen, setIsAddSupplierOpen] = useState(false);
  const [isCreatePOOpen, setIsCreatePOOpen] = useState(false);
  const [isGRNOpen, setIsGRNOpen] = useState(false);
  const [isSupPayOpen, setIsSupPayOpen] = useState(false);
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

  const fetchProcurementData = useCallback(async () => {
    try {
      setLoading(true);
      const [supRes, poRes, grnRes, strRes, medRes, spRes] = await Promise.all([
        fetch('/api/procurement/suppliers'),
        fetch('/api/procurement/orders'),
        fetch('/api/procurement/grn'),
        fetch('/api/procurement/stores'),
        fetch('/api/pharmacy'),
        fetch('/api/procurement/suppliers/payments'),
      ]);
      const [supJson, poJson, grnJson, strJson, medJson, spJson] = await Promise.all([
        supRes.json(),
        poRes.json(),
        grnJson.json(),
        strRes.json(),
        medRes.json(),
        spRes.json(),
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

  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/procurement/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(supForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to add supplier');
      } else {
        setIsAddSupplierOpen(false);
        setSupForm({
          supplier_name: '',
          contact_person: '',
          phone: '',
          email: '',
          address: '',
          tax_number: '',
        });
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
        setSuccessMsg(`Supplier payment ${json.data?.paymentNumber || ''} posted! Remaining balance: Rs. ${parseFloat(json.data?.newSupplierBalance || 0).toFixed(2)}`);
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
          title="Procurement, Suppliers & Stores"
          subtitle="Workflow D: Purchase requests, vendor orders, Goods Receipt Notes (GRN), inventory stock-in and accounts payable"
          breadcrumb="Operations / Procurement"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="md" onClick={() => setIsAddSupplierOpen(true)}>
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
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {/* Tab 1: Purchase Orders */}
        {activeTab === 'orders' && (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">PO #</th>
                    <th className="py-3 px-4">Order Date</th>
                    <th className="py-3 px-4">Supplier Vendor</th>
                    <th className="py-3 px-4">Items Summary</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="text-center py-10">
                        <LoadingSpinner text="Loading purchase orders..." />
                      </td>
                    </tr>
                  ) : purchaseOrders.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-6">
                        <EmptyState
                          icon={ShoppingCart}
                          title="No purchase orders recorded yet"
                          description="Click 'Create Purchase Order' to issue a PO to a supplier."
                        />
                      </td>
                    </tr>
                  ) : (
                    purchaseOrders.map((po) => (
                      <tr key={po.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{po.po_number}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">{po.order_date}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{po.supplier_name}</td>
                        <td className="py-2.5 px-4">
                          <span className="text-slate-600 dark:text-slate-400">{po.items?.length || 0} line items</span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-slate-900 dark:text-slate-100 font-mono">Rs. {parseFloat(po.grand_total).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Badge variant={po.status === 'received' ? 'success' : 'primary'}>
                            {po.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Tab 2: GRNs */}
        {activeTab === 'grn' && (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">GRN #</th>
                    <th className="py-3 px-4">Received Date</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">PO Reference</th>
                    <th className="py-3 px-4">Invoice Ref</th>
                    <th className="py-3 px-4 text-right">Total Cost</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {grns.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-6">
                        <EmptyState icon={Truck} title="No Goods Receipt Notes processed yet" description="Process a GRN to record incoming shipments and post accounts payable." />
                      </td>
                    </tr>
                  ) : (
                    grns.map((g) => (
                      <tr key={g.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-teal-700 dark:text-[#087F8C]">{g.grn_number}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">{g.received_date}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{g.supplier_name}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">{g.po_number || 'Direct GRN'}</td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{g.invoice_ref || '-'}</td>
                        <td className="py-2.5 px-4 text-right font-bold text-slate-900 dark:text-slate-100 font-mono">Rs. {parseFloat(g.grand_total).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Badge variant="success">Stocked & Posted</Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Tab 3: Suppliers */}
        {activeTab === 'suppliers' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {suppliers.map((s) => (
              <Card key={s.id} className="hover:border-teal-300 dark:hover:border-teal-700 transition-colors">
                <div className="flex justify-between items-start mb-2">
                  <span className="font-mono text-[10px] bg-slate-100 dark:bg-[#0E1B33] text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded font-bold">
                    {s.supplier_code}
                  </span>
                  <span className="text-xs text-rose-600 dark:text-rose-400 font-mono font-bold">
                    Balance: ${parseFloat(s.balance || 0).toFixed(2)}
                  </span>
                </div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{s.supplier_name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Contact: {s.contact_person || 'Representative'}</p>
                <div className="mt-3 pt-2 border-t border-slate-100 dark:border-navy-800 text-xs space-y-1 text-slate-600 dark:text-slate-400">
                  <p>Phone: <strong className="text-slate-800 dark:text-slate-200">{s.phone}</strong></p>
                  <p>Email: {s.email || '-'}</p>
                  <p>Address: {s.address || '-'}</p>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Tab 4: Stores & Consumables */}
        {activeTab === 'stores' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {storeItems.map((st) => (
              <Card key={st.id}>
                <div className="flex justify-between items-start mb-2">
                  <Badge variant="default">{st.category}</Badge>
                  <span className="font-mono text-xs text-slate-400 dark:text-slate-500">{st.item_code}</span>
                </div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">{st.item_name}</h3>
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-navy-800 flex justify-between items-center text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Current Qty:</span>
                  <span className="font-bold text-teal-700 dark:text-[#087F8C] text-sm">{st.current_qty} {st.unit}</span>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* 1. New Supplier Modal */}
        <Modal
          isOpen={isAddSupplierOpen}
          onClose={() => setIsAddSupplierOpen(false)}
          title="Register Medicine / Equipment Supplier"
          subtitle="Vendor master record and accounts payable balance ledger"
          size="md"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateSupplier} className="space-y-4 text-xs">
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
                  placeholder="+1 (555) 0182"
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

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsAddSupplierOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Supplier Master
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
                      <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-slate-100">Rs. {(it.quantity_received * it.unit_cost).toFixed(2)}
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
                    <span className="font-bold text-slate-900 dark:text-slate-100">Rs. {(it.quantity * it.unit_price).toFixed(2)}</span>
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

        {/* Supplier Payments History Tab */}
        {activeTab === 'payments' && (
          <Card noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1B33]/60 text-slate-500 font-semibold border-b border-slate-200 dark:border-navy-700">
                  <tr>
                    <th className="py-3 px-4">Voucher #</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {supplierPayments.length === 0 ? (
                    <tr><td colSpan="6" className="py-6 text-center text-slate-400">No supplier settlements recorded yet.</td></tr>
                  ) : supplierPayments.map((sp) => (
                    <tr key={sp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono font-bold text-teal-700">{sp.payment_number}</td>
                      <td className="py-2.5 px-4 font-semibold">{sp.supplier_name || sp.supplier_id}</td>
                      <td className="py-2.5 px-4">{sp.payment_method}</td>
                      <td className="py-2.5 px-4 font-mono">{sp.reference_number || '-'}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold">Rs. {parseFloat(sp.amount || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right"><Button variant="outline" size="xs" onClick={() => window.print()}>Print Voucher</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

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
                  <option key={s.id} value={s.id}>{s.supplier_name} (Bal: Rs. {parseFloat(s.balance || 0).toFixed(2)})</option>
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
      </div>
    </AppLayout>
  );
}
