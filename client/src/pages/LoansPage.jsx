import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, RotateCcw, X } from 'lucide-react';
import { getAssets } from '../api/assetsApi';
import { getMembers } from '../api/membersApi';
import { getLoans, getOverdueLoans, issueLoan, returnLoan } from '../api/loansApi';
import { getErrorMessage } from '../api/apiClient';
import StatusBadge from '../components/StatusBadge';
import IssueLoanModal from '../components/IssueLoanModal';
import Toast from '../components/Toast';
import { LoadingState, ErrorState, EmptyState } from '../components/StateFeedback';
import { formatDate, getLoanDisplayStatus } from '../utils/formatters';

const TABS = [
  { id: 'ALL', label: 'All Loans' },
  { id: 'ACTIVE', label: 'Active Loans' },
  { id: 'RETURNED', label: 'Returned Loans' },
  { id: 'OVERDUE', label: 'Overdue Loans' },
];

function LoansPage() {
  const [loans, setLoans] = useState([]);
  const [overdueLoans, setOverdueLoans] = useState([]);
  const [assets, setAssets] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState('ALL');
  const [search, setSearch] = useState('');

  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [returningId, setReturningId] = useState(null);
  const [toast, setToast] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [loansData, overdueData, assetsData, membersData] = await Promise.all([
        getLoans({ limit: 100 }),
        getOverdueLoans(),
        getAssets(),
        getMembers(),
      ]);
      setLoans(loansData);
      setOverdueLoans(overdueData);
      setAssets(assetsData);
      setMembers(membersData);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load loans.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const availableAssets = useMemo(
    () => assets.filter((a) => a.status === 'Available'),
    [assets]
  );

  const activeMembers = useMemo(
    () => members.filter((m) => m.isActive),
    [members]
  );

  const tabCounts = useMemo(
    () => ({
      ALL: loans.length,
      ACTIVE: loans.filter((l) => l.status === 'ACTIVE').length,
      RETURNED: loans.filter((l) => l.status === 'RETURNED').length,
      OVERDUE: overdueLoans.length,
    }),
    [loans, overdueLoans]
  );

  const filteredLoans = useMemo(() => {
    let baseList = loans;
    if (activeTab === 'ACTIVE') {
      baseList = loans.filter((l) => l.status === 'ACTIVE');
    } else if (activeTab === 'RETURNED') {
      baseList = loans.filter((l) => l.status === 'RETURNED');
    } else if (activeTab === 'OVERDUE') {
      baseList = overdueLoans;
    }

    const query = search.trim().toLowerCase();
    if (!query) return baseList;

    return baseList.filter((loan) => {
      const assetName = loan.asset?.name?.toLowerCase() || '';
      const assetTag = loan.asset?.assetTag?.toLowerCase() || '';
      const memberName = loan.member?.name?.toLowerCase() || '';
      const memberEmail = loan.member?.email?.toLowerCase() || '';
      return (
        assetName.includes(query) ||
        assetTag.includes(query) ||
        memberName.includes(query) ||
        memberEmail.includes(query)
      );
    });
  }, [loans, overdueLoans, activeTab, search]);

  const hasActiveFilters = activeTab !== 'ALL' || search.trim() !== '';

  const clearFilters = () => {
    setActiveTab('ALL');
    setSearch('');
  };

  const handleIssueLoan = async (payload) => {
    setSubmitting(true);
    setFormError('');
    try {
      await issueLoan(payload);
      setToast({ type: 'success', message: 'Equipment issued successfully.' });
      setIssueModalOpen(false);
      await fetchData();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to issue equipment.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnLoan = async (loanId) => {
    if (returningId) return;
    setReturningId(loanId);
    try {
      await returnLoan(loanId);
      setToast({ type: 'success', message: 'Equipment returned successfully.' });
      await fetchData();
    } catch (err) {
      setToast({ type: 'error', message: getErrorMessage(err, 'Failed to return equipment.') });
    } finally {
      setReturningId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Issue Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Equipment Loans</h2>
          <p className="text-xs text-slate-500">
            Issue available equipment, track due dates, and process returns.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError('');
            setIssueModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          Issue Asset
        </button>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                    isSelected ? 'bg-slate-700 text-slate-100' : 'bg-white text-slate-600'
                  }`}
                >
                  {tabCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search asset or member..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Table / States */}
      {loading ? (
        <LoadingState message="Loading loans..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchData} />
      ) : filteredLoans.length === 0 ? (
        <EmptyState
          title="No loans found"
          description={
            loans.length === 0
              ? 'Issue an available asset to an active member to create a loan.'
              : 'No loans match the selected tab or search query.'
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
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Asset</th>
                  <th className="px-6 py-3.5">Member</th>
                  <th className="px-6 py-3.5">Issue Date</th>
                  <th className="px-6 py-3.5">Due Date</th>
                  <th className="px-6 py-3.5">Return Date</th>
                  <th className="px-6 py-3.5">Loan Status</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredLoans.map((loan) => {
                  const displayStatus = getLoanDisplayStatus(loan);
                  const isActive = loan.status === 'ACTIVE';
                  return (
                    <tr key={loan._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900">
                          {loan.asset?.name || 'Unknown Asset'}
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {loan.asset?.assetTag || '—'}
                        </div>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900">
                          {loan.member?.name || 'Unknown Member'}
                        </div>
                        <div className="text-xs text-slate-500">{loan.member?.email || '—'}</div>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">{formatDate(loan.issueDate)}</td>
                      <td className="px-6 py-3.5 text-slate-600">{formatDate(loan.dueDate)}</td>
                      <td className="px-6 py-3.5 text-slate-600">{formatDate(loan.returnDate)}</td>
                      <td className="px-6 py-3.5">
                        <StatusBadge label={displayStatus} />
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {isActive ? (
                          <button
                            type="button"
                            onClick={() => handleReturnLoan(loan._id)}
                            disabled={returningId === loan._id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {returningId === loan._id ? 'Returning...' : 'Return'}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <IssueLoanModal
        isOpen={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        onSubmit={handleIssueLoan}
        availableAssets={availableAssets}
        activeMembers={activeMembers}
        isSubmitting={submitting}
        apiError={formError}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default LoansPage;
