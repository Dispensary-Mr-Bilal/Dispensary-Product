'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Package, Plus, Wrench, ShieldCheck, DollarSign, 
  Trash2, TrendingDown, CheckCircle2, AlertCircle, Calendar, Eye, Search, Filter, Archive
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, Badge, Button, PageHeader, EmptyState, LoadingSpinner, SearchInput, Pagination, usePagination, formatPKR } from '@/components/ui/UiElements';
import { Modal } from '@/components/ui/Modal';
import { extractFriendlyError } from '@/lib/validation';

const inputCls = 'w-full px-3.5 h-10 text-xs bg-white dark:bg-[#071629] border border-[#E2EDF8] dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087F8C]/30 focus:border-[#087F8C] transition-all shadow-sm';
const labelCls = 'block text-xs font-semibold text-[#102746] dark:text-slate-300 mb-1.5';

export default function AssetsPage() {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  // Modals
  const [isAddAssetOpen, setIsAddAssetOpen] = useState(false);
  const [isMaintenanceOpen, setIsMaintenanceOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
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
        setSuccessMsg('Asset registered successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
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
    if (!selectedAsset) return;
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
        setSuccessMsg('Maintenance and calibration record logged.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchAssets();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDepreciateAsset = async (ast) => {
    const annualDep = (parseFloat(ast.purchase_cost) - parseFloat(ast.salvage_value || 0)) / (ast.useful_life_years || 5);
    const confirmMsg = `Post annual depreciation of ${formatPKR(annualDep)} on ${ast.asset_name} (${ast.asset_code})?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await fetch('/api/assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ast.id, action: 'depreciate', depreciation_amount: annualDep }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(`Depreciation recorded! New book value: ${formatPKR(json.data.newBookValue)}`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchAssets();
      } else {
        setError(extractFriendlyError(json, 'Depreciation could not be posted'));
      }
    } catch (err) {
      setError(extractFriendlyError(err, 'Depreciation could not be posted.'));
    }
  };

  const handleDisposeAsset = async (ast) => {
    if (!window.confirm(`Are you sure you want to retire / dispose ${ast.asset_name} (${ast.asset_code})?`)) return;

    try {
      const res = await fetch('/api/assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ast.id, action: 'dispose' }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(`Asset ${ast.asset_code} marked as disposed and written off.`);
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchAssets();
      } else {
        setError(extractFriendlyError(json, 'Failed to dispose asset'));
      }
    } catch (err) {
      setError(extractFriendlyError(err, 'Failed to dispose asset.'));
    }
  };

  // Permanent Delete Modal state for Assets
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [assetToDelete, setAssetToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAsset = async () => {
    if (!assetToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/assets?id=${assetToDelete.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDeleteError(json.error || json.message || 'Failed to permanently delete asset.');
        return;
      }
      setDeleteModalOpen(false);
      setAssetToDelete(null);
      fetchAssets();
    } catch (err) {
      setDeleteError(err.message || 'Network error deleting asset.');
    } finally {
      setDeleting(false);
    }
  };

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    return assets.filter(ast => {
      const q = search.toLowerCase();
      const matchSearch = !search ||
        (ast.asset_name && ast.asset_name.toLowerCase().includes(q)) ||
        (ast.asset_code && ast.asset_code.toLowerCase().includes(q)) ||
        (ast.serial_number && ast.serial_number.toLowerCase().includes(q)) ||
        (ast.location && ast.location.toLowerCase().includes(q)) ||
        (ast.custodian && ast.custodian.toLowerCase().includes(q));

      const matchCat = selectedCategory === 'ALL' || ast.category === selectedCategory;
      const matchStatus = selectedStatus === 'ALL' || ast.status === selectedStatus;

      return matchSearch && matchCat && matchStatus;
    });
  }, [assets, search, selectedCategory, selectedStatus]);

  // Pagination hook
  const {
    page,
    setPage,
    limit,
    setLimit,
    total,
    totalPages,
    paginatedItems: paginatedAssets,
  } = usePagination(filteredAssets, 25);

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Fixed Assets & Maintenance Registry"
          subtitle="Workflow G: Medical equipment, serial tracking, calibration logs, depreciation and asset lifecycle"
          breadcrumb={['Operations', 'Fixed Assets']}
          actions={
            <Button variant="primary" size="md" onClick={() => setIsAddAssetOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Register Fixed Asset
            </Button>
          }
        />

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && !isAddAssetOpen && !isMaintenanceOpen && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between gap-2 font-medium shadow-sm">
            <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span></div>
            <button type="button" onClick={() => setError('')} className="text-[11px] underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-[#102746] p-3 rounded-xl border border-slate-200 dark:border-navy-800 shadow-card">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Asset Name, Code, Serial #, Location, Custodian..."
            className="flex-1 w-full"
          />

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Filter by category"
            >
              <option value="ALL">All Categories</option>
              <option value="medical_equipment">Medical Equipment</option>
              <option value="IT">IT Hardware & Computers</option>
              <option value="furniture">Furniture & Fixtures</option>
              <option value="building">Facility & Building</option>
              <option value="vehicle">Ambulance & Vehicles</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 dark:bg-[#071629] border border-slate-200 dark:border-navy-700 rounded-xl text-[#102746] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#087F8C]"
              aria-label="Filter by status"
            >
              <option value="ALL">All Status</option>
              <option value="in_use">In Use</option>
              <option value="under_maintenance">Under Maintenance</option>
              <option value="disposed">Disposed / Retired</option>
            </select>
          </div>
        </div>

        {/* Professional Data Table */}
        <Card noPadding>
          <div className="overflow-x-auto rounded-[14px]">
            <table className="w-full text-left text-xs min-w-[980px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-navy-700 bg-[#F8FAFC] dark:bg-[#0E1B33]/80 text-slate-600 dark:text-slate-300 font-semibold text-[12px]">
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[180px]">Asset Tag & Description</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[120px]">Category</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[160px]">Location & Custodian</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[110px] font-mono">Purchase Cost</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[110px] font-mono">Book Value</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[130px]">Last Service / Calib.</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[100px] text-center">Status</th>
                  <th className="px-3.5 py-3.5 uppercase tracking-wider min-w-[150px] text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="py-16 text-center">
                      <LoadingSpinner size="lg" className="mx-auto" />
                      <p className="text-xs text-slate-400 mt-2">Loading asset registry...</p>
                    </td>
                  </tr>
                ) : paginatedAssets.length === 0 ? (
                  <tr>
                    <td colSpan="8">
                      <EmptyState
                        icon={Package}
                        title="No assets registered"
                        description={search || selectedCategory !== 'ALL' || selectedStatus !== 'ALL' ? 'No assets match the active search and filters.' : 'Click "Register Fixed Asset" to add medical devices, computers, or fixtures.'}
                        action={
                          !search && selectedCategory === 'ALL' && selectedStatus === 'ALL' && (
                            <Button variant="primary" size="sm" onClick={() => setIsAddAssetOpen(true)}>
                              <Plus className="w-4 h-4 mr-1.5" /> Register Fixed Asset
                            </Button>
                          )
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedAssets.map((ast) => {
                    const isDisposed = ast.status === 'disposed';
                    const lastMaint = ast.maintenances && ast.maintenances.length > 0 ? ast.maintenances[0] : null;

                    return (
                      <tr key={ast.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors h-[54px]">
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-[#087F8C] shrink-0 font-bold text-xs">
                              <Package className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[9.5px] bg-slate-100 dark:bg-slate-800 text-teal-800 dark:text-teal-300 px-1.5 py-0.5 rounded font-bold">
                                  {ast.asset_code}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs">{ast.asset_name}</span>
                              </div>
                              <span className="font-mono text-[10.5px] text-slate-400 dark:text-slate-500 block mt-0.5">
                                SN: {ast.serial_number || 'N/A'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <Badge variant="primary" className="capitalize">
                            {ast.category.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className="font-medium text-slate-800 dark:text-slate-200 block text-xs">{ast.location}</span>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">Custodian: {ast.custodian || 'Unassigned'}</span>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-700 dark:text-slate-300 text-xs whitespace-nowrap">
                          {formatPKR(parseFloat(ast.purchase_cost || 0))}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono font-bold text-emerald-700 dark:text-emerald-400 text-xs whitespace-nowrap">
                          {formatPKR(parseFloat(ast.current_book_value || 0))}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {lastMaint ? (
                            <div>
                              <span className="font-medium text-slate-800 dark:text-slate-200 block text-[11px] capitalize">{lastMaint.maintenance_type}</span>
                              <span className="text-[10px] text-slate-400 dark:text-slate-500">{lastMaint.maintenance_date}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">No logs</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                          <Badge variant={ast.status === 'in_use' ? 'success' : isDisposed ? 'neutral' : 'warning'}>
                            {ast.status ? ast.status.replace(/_/g, ' ') : 'Unknown'}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => { setSelectedAsset(ast); setIsDetailsOpen(true); }}
                              title="View asset details and maintenance history"
                              aria-label="View asset details"
                              className="h-7 w-7 p-0 rounded-lg"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                            {!isDisposed && (
                              <>
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => { setSelectedAsset(ast); setIsMaintenanceOpen(true); }}
                                  title="Log calibration or repair"
                                >
                                  <Wrench className="w-3.5 h-3.5 mr-0.5 text-[#087F8C]" /> Service
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleDepreciateAsset(ast)}
                                  title="Post depreciation"
                                  aria-label="Post depreciation"
                                  className="h-7 w-7 p-0 rounded-lg"
                                >
                                  <TrendingDown className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDisposeAsset(ast)}
                                  title="Dispose / Retire Asset"
                                  aria-label="Dispose Asset"
                                  className="h-7 w-7 p-0 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </Button>
                              </>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setAssetToDelete(ast);
                                setDeleteError('');
                                setDeleteModalOpen(true);
                              }}
                              title="Permanently Delete Asset"
                              aria-label="Permanently Delete Asset"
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

          {/* Unified Pagination */}
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={setLimit}
            limits={[10, 25, 50, 100]}
          />
        </Card>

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
          title={selectedAsset ? `Log Service / Calibration — ${selectedAsset.asset_name}` : ''}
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

        {/* 3. Asset Details & History Modal */}
        <Modal
          isOpen={isDetailsOpen}
          onClose={() => { setIsDetailsOpen(false); setSelectedAsset(null); }}
          title={selectedAsset ? `${selectedAsset.asset_code} — ${selectedAsset.asset_name}` : 'Asset Details'}
          size="lg"
        >
          {selectedAsset && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-[#0E1B33]/60 p-3 rounded-xl border border-slate-200 dark:border-navy-700">
                <div>
                  <span className="text-slate-400 block text-[11px]">Category</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize">{selectedAsset.category.replace(/_/g, ' ')}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Location</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedAsset.location}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Serial #</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{selectedAsset.serial_number || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Status</span>
                  <Badge variant={selectedAsset.status === 'in_use' ? 'success' : 'default'} className="mt-0.5">
                    {selectedAsset.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 bg-white dark:bg-[#102746] rounded-xl border border-slate-200 dark:border-navy-700">
                  <span className="text-slate-400 block text-[11px]">Original Cost</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm">{formatPKR(parseFloat(selectedAsset.purchase_cost || 0))}</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#102746] rounded-xl border border-slate-200 dark:border-navy-700">
                  <span className="text-slate-400 block text-[11px]">Current Book Value</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">{formatPKR(parseFloat(selectedAsset.current_book_value || 0))}</span>
                </div>
                <div className="p-3 bg-white dark:bg-[#102746] rounded-xl border border-slate-200 dark:border-navy-700">
                  <span className="text-slate-400 block text-[11px]">Salvage Value</span>
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-300 text-sm">{formatPKR(parseFloat(selectedAsset.salvage_value || 0))}</span>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs mb-2">Maintenance & Calibration History</h4>
                {selectedAsset.maintenances && selectedAsset.maintenances.length > 0 ? (
                  <div className="border border-slate-200 dark:border-navy-700 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedAsset.maintenances.map((m) => (
                      <div key={m.id} className="p-3 flex items-center justify-between bg-white dark:bg-[#102746]">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize">{m.maintenance_type}</span>
                            <span className="text-slate-400">• {m.maintenance_date}</span>
                          </div>
                          <span className="text-slate-500 dark:text-slate-400 block text-[11px] mt-0.5">{m.description || 'Routine service'}</span>
                          <span className="text-[10px] text-slate-400">By: {m.performed_by}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 block">{formatPKR(parseFloat(m.cost || 0))}</span>
                          {m.next_due_date && <span className="text-[10px] text-amber-600 dark:text-amber-400">Next: {m.next_due_date}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-slate-400 py-6 border border-dashed border-slate-200 dark:border-navy-700 rounded-xl">No maintenance history recorded for this asset.</p>
                )}
              </div>
            </div>
          )}
        </Modal>

        {/* Permanent Deletion Modal for Assets */}
        <Modal
          isOpen={deleteModalOpen}
          onClose={() => { setDeleteModalOpen(false); setAssetToDelete(null); }}
          title="Permanently Delete Fixed Asset"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setDeleteModalOpen(false); setAssetToDelete(null); }}>Cancel</Button>
              <Button variant="danger" loading={deleting} onClick={handleDeleteAsset}>Delete Permanently</Button>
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
            <p>Are you sure you want to permanently delete asset <strong className="text-slate-900 dark:text-white">{assetToDelete?.asset_name}</strong> ({assetToDelete?.asset_code})?</p>
            <p className="text-rose-600 dark:text-rose-400 font-medium text-[11px]">
              Notice: Hard deletion is strictly blocked with HTTP 409 Conflict if this asset has linked depreciation ledger records or GL journal entries.
            </p>
          </div>
        </Modal>
      </div>
    </AppLayout>
  );
}
