import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import { getAssets, createAsset, updateAsset, deleteAsset } from '../api/assetsApi';
import { getActiveLoans } from '../api/loansApi';
import { getErrorMessage } from '../api/apiClient';
import StatusBadge from '../components/StatusBadge';
import AssetFormModal from '../components/AssetFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import Toast from '../components/Toast';
import { LoadingState, ErrorState, EmptyState } from '../components/StateFeedback';
import { useAuth } from '../context/AuthContext';

function AssetsPage() {
  const { isAdmin } = useAuth();
  const [assets, setAssets] = useState([]);
  const [activeLoans, setActiveLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deletingAsset, setDeletingAsset] = useState(null);
  const [toast, setToast] = useState(null);

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [assetsData, activeLoansData] = await Promise.all([
        getAssets(),
        getActiveLoans(),
      ]);
      setAssets(assetsData);
      setActiveLoans(activeLoansData);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load assets.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  const holderByAssetId = useMemo(() => {
    const map = new Map();
    for (const loan of activeLoans) {
      if (loan.status !== 'ACTIVE') continue;
      const assetId = loan.asset?._id || loan.asset;
      if (assetId && loan.member?.name) {
        map.set(assetId, loan.member.name);
      }
    }
    return map;
  }, [activeLoans]);

  const hasActiveFilters =
    search.trim() !== '' || categoryFilter !== 'ALL' || statusFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
  };

  const categories = useMemo(() => {
    const unique = Array.from(new Set(assets.map((a) => a.category).filter(Boolean)));
    return unique.sort();
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const query = search.trim().toLowerCase();
    return assets.filter((asset) => {
      const matchesSearch =
        !query ||
        asset.name.toLowerCase().includes(query) ||
        asset.assetTag.toLowerCase().includes(query);
      const matchesCategory = categoryFilter === 'ALL' || asset.category === categoryFilter;
      const matchesStatus = statusFilter === 'ALL' || asset.status === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [assets, search, categoryFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingAsset(null);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (asset) => {
    setEditingAsset(asset);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveAsset = async (payload) => {
    setSubmitting(true);
    setFormError('');
    try {
      if (editingAsset) {
        await updateAsset(editingAsset._id, payload);
        setToast({ type: 'success', message: 'Asset updated successfully.' });
      } else {
        await createAsset(payload);
        setToast({ type: 'success', message: 'Asset created successfully.' });
      }
      setModalOpen(false);
      await fetchAssets();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save asset.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAsset = async () => {
    if (!deletingAsset || submitting) return;
    setSubmitting(true);
    try {
      await deleteAsset(deletingAsset._id);
      setToast({ type: 'success', message: 'Asset deleted successfully.' });
      setDeletingAsset(null);
      await fetchAssets();
    } catch (err) {
      setToast({ type: 'error', message: getErrorMessage(err, 'Failed to delete asset.') });
      setDeletingAsset(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Equipment Inventory</h2>
          <p className="text-xs text-slate-500">
            Track office hardware, condition, and availability status.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            Add Asset
          </button>
        )}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by asset name or tag..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        >
          <option value="ALL">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        >
          <option value="ALL">All Statuses</option>
          <option value="Available">Available</option>
          <option value="Borrowed">Borrowed</option>
          <option value="Maintenance">Maintenance</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            Clear Filters
          </button>
        )}
      </div>

      {/* Table / States */}
      {loading ? (
        <LoadingState message="Loading assets..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAssets} />
      ) : filteredAssets.length === 0 ? (
        <EmptyState
          title={assets.length === 0 ? 'No assets yet' : 'No matching assets'}
          description={
            assets.length === 0
              ? 'Add your first piece of equipment to start tracking inventory.'
              : 'Try adjusting your search or filter criteria.'
          }
          action={
            hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear Filters
              </button>
            )
          }
        />
      ) : (
        <>
          {/* Mobile Card Layout */}
          <div className="space-y-3 md:hidden">
            {filteredAssets.map((asset) => {
              const holder = holderByAssetId.get(asset._id);
              return (
                <div
                  key={asset._id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{asset.name}</p>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">{asset.assetTag}</p>
                    </div>
                    <StatusBadge label={asset.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400 block">Category</span>
                      <span className="text-slate-700 font-medium">{asset.category}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Condition</span>
                      <StatusBadge label={asset.condition} />
                    </div>
                    <div>
                      <span className="text-slate-400 block">Serial Number</span>
                      <span className="text-slate-600">{asset.serialNumber || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Current Holder</span>
                      <span className="text-slate-700 font-medium">{holder || '—'}</span>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => openEditModal(asset)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingAsset(asset)}
                        disabled={asset.status === 'Borrowed'}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop / Tablet Table */}
          <div className="hidden md:block rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Asset Name</th>
                    <th className="px-4 py-3 whitespace-nowrap">Asset Tag</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 whitespace-nowrap">Serial No.</th>
                    <th className="px-4 py-3">Condition</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 whitespace-nowrap">Current Holder</th>
                    {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredAssets.map((asset) => (
                    <tr key={asset._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {asset.name}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {asset.assetTag}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {asset.category}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {asset.serialNumber || '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge label={asset.condition} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge label={asset.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {holderByAssetId.get(asset._id) || '—'}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(asset)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              aria-label={`Edit ${asset.name}`}
                              title="Edit asset"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingAsset(asset)}
                              disabled={asset.status === 'Borrowed'}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 disabled:cursor-not-allowed"
                              aria-label={`Delete ${asset.name}`}
                              title={
                                asset.status === 'Borrowed'
                                  ? 'Borrowed assets cannot be deleted'
                                  : 'Delete asset'
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <AssetFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveAsset}
        initialData={editingAsset}
        isSubmitting={submitting}
        apiError={formError}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingAsset)}
        onClose={() => setDeletingAsset(null)}
        onConfirm={handleDeleteAsset}
        title="Delete Asset"
        message={`Are you sure you want to delete "${deletingAsset?.name}" (${deletingAsset?.assetTag})? This action cannot be undone.`}
        confirmLabel="Delete Asset"
        confirmVariant="danger"
        isSubmitting={submitting}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default AssetsPage;
