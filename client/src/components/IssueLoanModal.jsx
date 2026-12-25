import { useEffect, useState } from 'react';
import Modal from './Modal';
import { getTodayDateInput } from '../utils/formatters';

function IssueLoanModal({
  isOpen,
  onClose,
  onSubmit,
  availableAssets,
  activeMembers,
  isSubmitting,
  apiError,
}) {
  const [assetId, setAssetId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [errors, setErrors] = useState({});

  const minDate = getTodayDateInput();

  useEffect(() => {
    if (isOpen) {
      setAssetId('');
      setMemberId('');
      setDueDate('');
      setErrors({});
    }
  }, [isOpen]);

  const validate = () => {
    const nextErrors = {};
    if (!assetId) nextErrors.assetId = 'Please select an available asset';
    if (!memberId) nextErrors.memberId = 'Please select an active member';
    if (!dueDate) {
      nextErrors.dueDate = 'Due date is required';
    } else if (dueDate < minDate) {
      nextErrors.dueDate = 'Due date cannot be in the past';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting || !validate()) return;

    onSubmit({ assetId, memberId, dueDate });
  };

  const selectClass =
    'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Issue Equipment">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {apiError}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Available Asset <span className="text-rose-500">*</span>
          </label>
          <select
            value={assetId}
            onChange={(e) => setAssetId(e.target.value)}
            className={selectClass}
          >
            <option value="">Select an available asset...</option>
            {availableAssets.map((asset) => (
              <option key={asset._id} value={asset._id}>
                {asset.name} ({asset.assetTag}) — {asset.category}
              </option>
            ))}
          </select>
          {availableAssets.length === 0 && (
            <p className="mt-1 text-xs text-amber-700">No available assets right now.</p>
          )}
          {errors.assetId && <p className="mt-1 text-xs text-rose-600">{errors.assetId}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Active Member <span className="text-rose-500">*</span>
          </label>
          <select
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            className={selectClass}
          >
            <option value="">Select an active member...</option>
            {activeMembers.map((member) => (
              <option key={member._id} value={member._id}>
                {member.name} ({member.employeeId}) — {member.department}
              </option>
            ))}
          </select>
          {activeMembers.length === 0 && (
            <p className="mt-1 text-xs text-amber-700">No active members found.</p>
          )}
          {errors.memberId && <p className="mt-1 text-xs text-rose-600">{errors.memberId}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Due Date <span className="text-rose-500">*</span>
          </label>
          <input
            type="date"
            min={minDate}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className={selectClass}
          />
          {errors.dueDate && <p className="mt-1 text-xs text-rose-600">{errors.dueDate}</p>}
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
            disabled={isSubmitting || availableAssets.length === 0 || activeMembers.length === 0}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-50"
          >
            {isSubmitting ? 'Issuing...' : 'Issue Asset'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default IssueLoanModal;
