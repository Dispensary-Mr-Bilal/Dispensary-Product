'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  Package, Plus, Wrench, ShieldCheck, DollarSign, 
  Trash2, TrendingDown, CheckCircle2, AlertCircle, Calendar 
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function AssetsPage() {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [isAddAssetOpen, setIsAddAssetOpen] = useState(false);
  const [isMaintenanceOpen, setIsMaintenanceOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState(null);

  // Asset Form
  const [assetForm, setAssetForm] = useState({
    asset_name: '',
    category: 'medical_equipment',
    location: 'Chamber 101 / OPD',
    custodian: 'Head Nurse',
    serial_number: 'SN-MED-9921',
    purchase_date: new Date().toISOString().split('T')[0],
    purchase_cost: 3500,
    useful_life_years: 5,
    salvage_value: 300,
  });

  // Maintenance Form
  const [maintForm, setMaintForm] = useState({
    maintenance_type: 'calibration',
    maintenance_date: new Date().toISOString().split('T')[0],
    performed_by: 'Biomedical Engineering Services Co.',
    cost: 150,
    description: 'Annual sensor calibration and safety electrical inspection',
    next_due_date: '2027-11-18',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchAssets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/assets');
      const json = await res.json();
      if (json.success) setAssets(json.data || []);
    } catch (err) {
      console.error('Error fetching assets:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  const handleCreateAsset = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...assetForm,
          purchase_cost: parseFloat(assetForm.purchase_cost),
          useful_life_years: parseInt(assetForm.useful_life_years, 10),
          salvage_value: parseFloat(assetForm.salvage_value),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to register asset');
      } else {
        setIsAddAssetOpen(false);
        fetchAssets();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordMaintenance = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'maintenance',
          asset_id: selectedAsset.id,
          ...maintForm,
          cost: parseFloat(maintForm.cost),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to record maintenance');
      } else {
        setIsMaintenanceOpen(false);
        fetchAssets();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDepreciateAsset = async (assetId, depAmount) => {
    try {
      const res = await fetch('/api/assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: assetId, action: 'depreciate', depreciation_amount: depAmount }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(`Depreciation recorded! New book value: Rs. ${json.data.newBookValue.toFixed(2)}`);
        fetchAssets();
      }
    } catch (err) {
      console.error('Depreciation error:', err);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Fixed Assets & Maintenance Registry"
          subtitle="Workflow G: Medical equipment, serial tracking, calibration logs, depreciation and asset lifecycle"
          breadcrumb="Operations / Fixed Assets"
          actions={
            <Button variant="primary" size="md" onClick={() => setIsAddAssetOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Register Fixed Asset
            </Button>
          }
        />

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Assets Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading ? (
            <div className="col-span-full py-12 flex justify-center">
              <LoadingSpinner text="Loading fixed asset register..." />
            </div>
          ) : assets.length === 0 ? (
            <div className="col-span-full">
              <Card>
                <EmptyState
                  icon={Package}
                  title="No assets registered yet"
                  description="Click 'Register Fixed Asset' above to add medical devices, computers, or clinical fixtures."
                  action={
                    <Button variant="primary" size="sm" onClick={() => setIsAddAssetOpen(true)}>
                      <Plus className="w-4 h-4 mr-1.5" /> Register Fixed Asset
                    </Button>
                  }
                />
              </Card>
            </div>
          ) : (
            assets.map((ast) => {
              const annualDep = (parseFloat(ast.purchase_cost) - parseFloat(ast.salvage_value || 0)) / (ast.useful_life_years || 5);
              return (
                <Card key={ast.id} className="hover:border-teal-300 dark:hover:border-teal-700 transition-colors flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-mono text-[10px] bg-slate-100 dark:bg-[#0E1B33] text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded font-bold">
                        {ast.asset_code}
                      </span>
                      <Badge variant={ast.status === 'in_use' ? 'success' : 'warning'}>
                        {ast.status.replace('_', ' ')}
                      </Badge>
                    </div>

                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">{ast.asset_name}</h3>
                    <p className="text-[11px] text-teal-700 dark:text-[#087F8C] font-semibold uppercase">{ast.category.replace('_', ' ')}</p>

                    <div className="mt-3 pt-2 border-t border-slate-100 dark:border-navy-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Location:</span>
                        <span className="font-medium text-slate-800 dark:text-slate-200">{ast.location}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Serial #:</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300">{ast.serial_number || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Purchase Cost:</span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">Rs. {parseFloat(ast.purchase_cost).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Current Book Value:</span>
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">Rs. {parseFloat(ast.current_book_value).toFixed(2)}</span>
                      </div>
                    </div>

                    {/* Maintenance history preview */}
                    {ast.maintenances && ast.maintenances.length > 0 && (
                      <div className="mt-3 pt-2 border-t border-slate-100 dark:border-navy-800">
                        <span className="text-[10px] text-slate-400 font-semibold uppercase block mb-1">Last Calibration / Service:</span>
                        <div className="text-[11px] bg-slate-50 dark:bg-[#0E1B33]/50 p-2 rounded border border-slate-200 dark:border-navy-700">
                          <span className="font-bold text-slate-800 dark:text-slate-200">{ast.maintenances[0].maintenance_type}</span>
                          <span className="text-slate-500 dark:text-slate-400 block">{ast.maintenances[0].maintenance_date} • {ast.maintenances[0].performed_by}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-navy-800 flex justify-between items-center text-xs">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDepreciateAsset(ast.id, annualDep)}
                      title={`Post annual depreciation (-Rs. ${annualDep.toFixed(2)})`}
                    >
                      <TrendingDown className="w-3.5 h-3.5 mr-1 text-slate-500" /> Depreciate
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => { setSelectedAsset(ast); setIsMaintenanceOpen(true); }}
                    >
                      <Wrench className="w-3.5 h-3.5 mr-1" /> Log Service
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        {/* 1. Register Asset Modal */}
        <Modal
          isOpen={isAddAssetOpen}
          onClose={() => setIsAddAssetOpen(false)}
          title="Register Medical Equipment / Fixed Asset"
          subtitle="Records serial numbers, capitalization costs, useful life and initial book value"
          size="lg"
        >
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateAsset} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Asset Name *</label>
              <input
                type="text"
                required
                value={assetForm.asset_name}
                onChange={(e) => setAssetForm({ ...assetForm, asset_name: e.target.value })}
                placeholder="e.g. 12-Lead Digital ECG Machine"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Asset Category *</label>
                <select
                  value={assetForm.category}
                  onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}
                  className={inputCls}
                >
                  <option value="medical_equipment">Medical Equipment</option>
                  <option value="IT">IT Hardware & Computers</option>
                  <option value="furniture">Furniture & Fixtures</option>
                  <option value="building">Facility & Building</option>
                  <option value="vehicle">Ambulance & Vehicles</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Serial / Barcode Tag Number</label>
                <input
                  type="text"
                  value={assetForm.serial_number}
                  onChange={(e) => setAssetForm({ ...assetForm, serial_number: e.target.value })}
                  placeholder="e.g. SN-88219"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Physical Location / Room *</label>
                <input
                  type="text"
                  required
                  value={assetForm.location}
                  onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })}
                  placeholder="e.g. Cardiology OPD / Chamber 102"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Custodian Person</label>
                <input
                  type="text"
                  value={assetForm.custodian}
                  onChange={(e) => setAssetForm({ ...assetForm, custodian: e.target.value })}
                  placeholder="e.g. Head Technician"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Purchase Cost (Rs.) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={assetForm.purchase_cost}
                  onChange={(e) => setAssetForm({ ...assetForm, purchase_cost: e.target.value })}
                  className={`${inputCls} font-bold`}
                />
              </div>
              <div>
                <label className={labelCls}>Useful Life (Years)</label>
                <input
                  type="number"
                  min="1"
                  value={assetForm.useful_life_years}
                  onChange={(e) => setAssetForm({ ...assetForm, useful_life_years: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Salvage Value (Rs.)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={assetForm.salvage_value}
                  onChange={(e) => setAssetForm({ ...assetForm, salvage_value: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsAddAssetOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Fixed Asset
              </Button>
            </div>
          </form>
        </Modal>

        {/* 2. Log Service / Calibration Modal */}
        <Modal
          isOpen={isMaintenanceOpen}
          onClose={() => setIsMaintenanceOpen(false)}
          title={selectedAsset ? `Log Service / Calibration - ${selectedAsset.asset_name}` : ''}
          subtitle="Record routine inspection, recalibration or corrective repairs"
          size="md"
        >
          <form onSubmit={handleRecordMaintenance} className="space-y-4 text-xs">
            <div>
              <label className={labelCls}>Service Type *</label>
              <select
                value={maintForm.maintenance_type}
                onChange={(e) => setMaintForm({ ...maintForm, maintenance_type: e.target.value })}
                className={`${inputCls} font-semibold`}
              >
                <option value="routine">Routine Inspection</option>
                <option value="calibration">Precision Calibration</option>
                <option value="repair">Corrective Repair</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Performed By (Company / Engineer) *</label>
              <input
                type="text"
                required
                value={maintForm.performed_by}
                onChange={(e) => setMaintForm({ ...maintForm, performed_by: e.target.value })}
                placeholder="e.g. MedTech Technical Support"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Service Cost (Rs.)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={maintForm.cost}
                  onChange={(e) => setMaintForm({ ...maintForm, cost: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Next Calibration Due</label>
                <input
                  type="date"
                  value={maintForm.next_due_date}
                  onChange={(e) => setMaintForm({ ...maintForm, next_due_date: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Details & Remarks</label>
              <textarea
                rows={2}
                value={maintForm.description}
                onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })}
                className={inputCls}
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-navy-800">
              <Button variant="outline" size="sm" onClick={() => setIsMaintenanceOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>
                Save Maintenance Record
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}
