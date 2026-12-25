import { useEffect, useState } from 'react';
import Modal from './Modal';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const INITIAL_FORM = {
  name: '',
  email: '',
  employeeId: '',
  department: '',
};

function MemberFormModal({ isOpen, onClose, onSubmit, initialData, isSubmitting, apiError }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  const isEditing = Boolean(initialData);

  useEffect(() => {
    if (isOpen) {
      setErrors({});
      if (initialData) {
        setForm({
          name: initialData.name || '',
          email: initialData.email || '',
          employeeId: initialData.employeeId || '',
          department: initialData.department || '',
        });
      } else {
        setForm(INITIAL_FORM);
      }
    }
  }, [isOpen, initialData]);

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Full name is required';
    if (!form.email.trim()) {
      nextErrors.email = 'Email is required';
    } else if (!EMAIL_REGEX.test(form.email.trim())) {
      nextErrors.email = 'Please enter a valid email address';
    }
    if (!form.employeeId.trim()) nextErrors.employeeId = 'Employee ID is required';
    if (!form.department.trim()) nextErrors.department = 'Department is required';

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting || !validate()) return;

    onSubmit({
      name: form.name.trim(),
      email: form.email.trim(),
      employeeId: form.employeeId.trim(),
      department: form.department.trim(),
    });
  };

  const inputClass =
    'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEditing ? 'Edit Member' : 'Add New Member'}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {apiError}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Full Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Priya Nair"
            className={inputClass}
          />
          {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Email Address <span className="text-rose-500">*</span>
          </label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="e.g. priya@company.com"
            className={inputClass}
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Employee ID <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              placeholder="e.g. EMP-104"
              className={inputClass}
            />
            {errors.employeeId && <p className="mt-1 text-xs text-rose-600">{errors.employeeId}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Department <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              placeholder="e.g. Engineering"
              className={inputClass}
            />
            {errors.department && <p className="mt-1 text-xs text-rose-600">{errors.department}</p>}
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
            {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Member'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default MemberFormModal;
