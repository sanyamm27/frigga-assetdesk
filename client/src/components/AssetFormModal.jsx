import { useEffect, useState } from 'react';
import Modal from './Modal';

const INITIAL_FORM = {
  name: '',
  assetTag: '',
  category: '',
  serialNumber: '',
  condition: 'Good',
  status: 'Available',
};

function AssetFormModal({ isOpen, onClose, onSubmit, initialData, isSubmitting, apiError }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  const isEditing = Boolean(initialData);
  const isBorrowed = initialData?.status === 'Borrowed';

  useEffect(() => {
    if (isOpen) {
      setErrors({});
      if (initialData) {
        setForm({
          name: initialData.name || '',
          assetTag: initialData.assetTag || '',
          category: initialData.category || '',
          serialNumber: initialData.serialNumber || '',
          condition: initialData.condition || 'Good',
          status: initialData.status || 'Available',
        });
      } else {
        setForm(INITIAL_FORM);
      }
    }
  }, [isOpen, initialData]);

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Asset name is required';
    if (!form.assetTag.trim()) nextErrors.assetTag = 'Asset tag is required';
    if (!form.category.trim()) nextErrors.category = 'Category is required';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting || !validate()) return;

    const payload = {
      name: form.name.trim(),
      assetTag: form.assetTag.trim(),
      category: form.category.trim(),
      serialNumber: form.serialNumber.trim(),
      condition: form.condition,
      ...(isBorrowed ? {} : { status: form.status }),
    };

    onSubmit(payload);
  };

  const inputClass =
    'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEditing ? 'Edit Asset' : 'Add New Asset'}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {apiError}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Asset Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. MacBook Pro 14"
            className={inputClass}
          />
          {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Asset Tag <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.assetTag}
              onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
              placeholder="e.g. LAP-001"
              className={inputClass}
            />
            {errors.assetTag && <p className="mt-1 text-xs text-rose-600">{errors.assetTag}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Category <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="e.g. Laptop"
              className={inputClass}
            />
            {errors.category && <p className="mt-1 text-xs text-rose-600">{errors.category}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Serial Number</label>
          <input
            type="text"
            value={form.serialNumber}
            onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
            placeholder="Optional serial number"
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Condition</label>
            <select
              value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value })}
              className={inputClass}
            >
              <option value="Good">Good</option>
              <option value="Fair">Fair</option>
              <option value="Poor">Poor</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Status</label>
            <select
              value={form.status}
              disabled={isBorrowed}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={`${inputClass} disabled:bg-slate-100 disabled:text-slate-500`}
            >
              <option value="Available">Available</option>
              {isBorrowed && <option value="Borrowed">Borrowed</option>}
              <option value="Maintenance">Maintenance</option>
            </select>
            {isBorrowed && (
              <p className="mt-1 text-[11px] text-amber-700">
                Status is locked while asset has an active loan.
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Asset'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default AssetFormModal;
