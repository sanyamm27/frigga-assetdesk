import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, UserX } from 'lucide-react';
import { getMembers, createMember, updateMember, deactivateMember } from '../api/membersApi';
import { getErrorMessage } from '../api/apiClient';
import StatusBadge from '../components/StatusBadge';
import MemberFormModal from '../components/MemberFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import Toast from '../components/Toast';
import { LoadingState, ErrorState, EmptyState } from '../components/StateFeedback';
import { useAuth } from '../context/AuthContext';

function MembersPage() {
  const { isAdmin } = useAuth();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deactivatingMember, setDeactivatingMember] = useState(null);
  const [toast, setToast] = useState(null);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getMembers();
      setMembers(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load members.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const departments = useMemo(() => {
    const unique = Array.from(new Set(members.map((m) => m.department).filter(Boolean)));
    return unique.sort();
  }, [members]);

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return members.filter((member) => {
      const matchesSearch =
        !query ||
        member.name.toLowerCase().includes(query) ||
        (member.email || '').toLowerCase().includes(query) ||
        member.employeeId.toLowerCase().includes(query);
      const matchesDept = departmentFilter === 'ALL' || member.department === departmentFilter;
      return matchesSearch && matchesDept;
    });
  }, [members, search, departmentFilter]);

  const openCreateModal = () => {
    setEditingMember(null);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (member) => {
    setEditingMember(member);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveMember = async (payload) => {
    setSubmitting(true);
    setFormError('');
    try {
      if (editingMember) {
        await updateMember(editingMember._id, payload);
        setToast({ type: 'success', message: 'Member updated successfully.' });
      } else {
        await createMember(payload);
        setToast({ type: 'success', message: 'Member added successfully.' });
      }
      setModalOpen(false);
      await fetchMembers();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save member.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivateMember = async () => {
    if (!deactivatingMember || submitting) return;
    setSubmitting(true);
    try {
      await deactivateMember(deactivatingMember._id);
      setToast({ type: 'success', message: 'Member deactivated successfully.' });
      setDeactivatingMember(null);
      await fetchMembers();
    } catch (err) {
      setToast({ type: 'error', message: getErrorMessage(err, 'Failed to deactivate member.') });
      setDeactivatingMember(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Team Members</h2>
          <p className="text-xs text-slate-500">
            Manage employees eligible to borrow office equipment.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            Add Member
          </button>
        )}
      </div>

      {/* Search & Department Filter */}
      <div className="flex flex-col md:flex-row gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or employee ID..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          aria-label="Filter by department"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        >
          <option value="ALL">All Departments</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
      </div>

      {/* Table / States */}
      {loading ? (
        <LoadingState message="Loading members..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchMembers} />
      ) : filteredMembers.length === 0 ? (
        <EmptyState
          title={members.length === 0 ? 'No members yet' : 'No matching members'}
          description={
            members.length === 0
              ? 'Add your first team member to start issuing equipment.'
              : 'Try adjusting your search or department filter.'
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Name</th>
                  <th className="px-6 py-3.5">Employee ID</th>
                  {isAdmin && <th className="px-6 py-3.5">Email</th>}
                  <th className="px-6 py-3.5">Department</th>
                  <th className="px-6 py-3.5">Account Status</th>
                  {isAdmin && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredMembers.map((member) => (
                  <tr key={member._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5 font-medium text-slate-900">{member.name}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600">
                      {member.employeeId}
                    </td>
                    {isAdmin && <td className="px-6 py-3.5 text-slate-600">{member.email}</td>}
                    <td className="px-6 py-3.5 text-slate-600">{member.department}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge label={member.isActive ? 'Active' : 'Inactive'} />
                    </td>
                    {isAdmin && (
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(member)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            aria-label={`Edit ${member.name}`}
                            title="Edit member"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeactivatingMember(member)}
                            disabled={!member.isActive}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 disabled:cursor-not-allowed"
                            aria-label={`Deactivate ${member.name}`}
                            title={
                              member.isActive ? 'Deactivate member' : 'Member is already inactive'
                            }
                          >
                            <UserX className="h-4 w-4" />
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
      )}

      <MemberFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveMember}
        initialData={editingMember}
        isSubmitting={submitting}
        apiError={formError}
      />

      <ConfirmDialog
        isOpen={Boolean(deactivatingMember)}
        onClose={() => setDeactivatingMember(null)}
        onConfirm={handleDeactivateMember}
        title="Deactivate Member"
        message={`Are you sure you want to deactivate ${deactivatingMember?.name}? They will no longer be able to borrow equipment, while existing loan history is preserved.`}
        confirmLabel="Deactivate Member"
        confirmVariant="danger"
        isSubmitting={submitting}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default MembersPage;
