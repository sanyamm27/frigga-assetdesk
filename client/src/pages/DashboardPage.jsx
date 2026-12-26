import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Laptop,
  CheckCircle2,
  ArrowLeftRight,
  AlertTriangle,
  ArrowRight,
  UserPlus,
  Plus,
  RotateCcw,
  Clock,
} from 'lucide-react';
import { getAssets, createAsset } from '../api/assetsApi';
import { getMembers, createMember } from '../api/membersApi';
import {
  getLoans,
  getOverdueLoans,
  getDueSoonLoans,
  issueLoan,
  returnLoan,
} from '../api/loansApi';
import { getErrorMessage } from '../api/apiClient';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import AssetFormModal from '../components/AssetFormModal';
import MemberFormModal from '../components/MemberFormModal';
import IssueLoanModal from '../components/IssueLoanModal';
import ConfirmDialog from '../components/ConfirmDialog';
import Toast from '../components/Toast';
import { LoadingState, ErrorState } from '../components/StateFeedback';
import { formatDate, getLoanDisplayStatus } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';

function DashboardPage() {
  const { isAdmin } = useAuth();
  const [assets, setAssets] = useState([]);
  const [members, setMembers] = useState([]);
  const [loans, setLoans] = useState([]);
  const [overdueLoans, setOverdueLoans] = useState([]);
  const [dueSoonLoans, setDueSoonLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Quick-action modals
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Return confirmation
  const [returningLoan, setReturningLoan] = useState(null);
  const [toast, setToast] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [assetsData, membersData, loansData, overdueData, dueSoonData] = await Promise.all([
        getAssets(),
        getMembers(),
        getLoans({ limit: 100 }),
        getOverdueLoans(),
        getDueSoonLoans(3),
      ]);
      setAssets(assetsData);
      setMembers(membersData);
      setLoans(loansData);
      setOverdueLoans(overdueData);
      setDueSoonLoans(dueSoonData);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const availableAssetsList = useMemo(
    () => assets.filter((a) => a.status === 'Available'),
    [assets]
  );

  const activeMembersList = useMemo(
    () => members.filter((m) => m.isActive),
    [members]
  );

  // Combine overdue (first) + due-soon (second), deduplicated, excluding RETURNED
  const needsAttentionLoans = useMemo(() => {
    const seen = new Set();
    const combined = [];

    for (const loan of overdueLoans) {
      if (loan.status !== 'ACTIVE' || seen.has(loan._id)) continue;
      seen.add(loan._id);
      combined.push({ ...loan, attentionType: 'Overdue' });
    }

    for (const loan of dueSoonLoans) {
      if (loan.status !== 'ACTIVE' || seen.has(loan._id)) continue;
      seen.add(loan._id);
      combined.push({ ...loan, attentionType: 'Due Soon' });
    }

    return combined;
  }, [overdueLoans, dueSoonLoans]);

  const handleCreateAsset = async (payload) => {
    setSubmitting(true);
    setFormError('');
    try {
      await createAsset(payload);
      setAssetModalOpen(false);
      setToast({ type: 'success', message: 'Asset created successfully.' });
      await loadDashboard();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to create asset.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateMember = async (payload) => {
    setSubmitting(true);
    setFormError('');
    try {
      await createMember(payload);
      setMemberModalOpen(false);
      setToast({ type: 'success', message: 'Member added successfully.' });
      await loadDashboard();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to add member.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueLoan = async (payload) => {
    setSubmitting(true);
    setFormError('');
    try {
      await issueLoan(payload);
      setIssueModalOpen(false);
      setToast({ type: 'success', message: 'Equipment issued successfully.' });
      await loadDashboard();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to issue equipment.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReturn = async () => {
    if (!returningLoan || submitting) return;
    setSubmitting(true);
    try {
      await returnLoan(returningLoan._id);
      setReturningLoan(null);
      setToast({ type: 'success', message: 'Equipment returned successfully.' });
      await loadDashboard();
    } catch (err) {
      setReturningLoan(null);
      setToast({ type: 'error', message: getErrorMessage(err, 'Failed to return equipment.') });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState message="Loading dashboard overview..." />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const totalAssets = assets.length;
  const availableCount = availableAssetsList.length;
  const borrowedCount = assets.filter((a) => a.status === 'Borrowed').length;
  const maintenanceCount = assets.filter((a) => a.status === 'Maintenance').length;

  const activePool = availableCount + borrowedCount;
  const utilizationPercent = activePool > 0 ? Math.round((borrowedCount / activePool) * 100) : 0;

  const percentOfTotal = (count) => (totalAssets > 0 ? Math.round((count / totalAssets) * 100) : 0);

  const recentLoans = loans.slice(0, 5);
  const recentAssets = assets.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Dashboard Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Overview</h2>
          <p className="text-xs text-slate-500">
            Monitor equipment availability, upcoming returns, and quick operations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setMemberModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <UserPlus className="h-4 w-4 text-slate-500" />
                Add Member
              </button>

              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setAssetModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <Plus className="h-4 w-4 text-slate-500" />
                Add Asset
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setFormError('');
              setIssueModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs sm:text-sm font-medium text-white shadow-xs hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Issue Asset
          </button>
        </div>
      </div>

      {/* KPI Cards: 2x2 on mobile/tablet, 4 in one row on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Assets"
          value={totalAssets}
          subtitle="Registered equipment"
          icon={Laptop}
          accent="slate"
          to="/assets"
        />
        <StatCard
          title="Available Assets"
          value={availableCount}
          subtitle="Ready for lending"
          icon={CheckCircle2}
          accent="emerald"
          to="/assets"
        />
        <StatCard
          title="Borrowed Assets"
          value={borrowedCount}
          subtitle="Currently checked out"
          icon={ArrowLeftRight}
          accent="amber"
          to="/assets"
        />
        <StatCard
          title="Overdue Loans"
          value={overdueLoans.length}
          subtitle="Past due date"
          icon={AlertTriangle}
          accent="rose"
          to="/loans"
        />
      </div>

      {/* Needs Attention Section */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-amber-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">Needs Attention</h2>
              <p className="text-xs text-slate-500">
                Overdue equipment and loans due within the next 3 days
              </p>
            </div>
          </div>
          <Link
            to="/loans"
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
          >
            Manage Loans <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {needsAttentionLoans.length === 0 ? (
          <div className="flex items-center gap-3 px-6 py-8 bg-emerald-50/40">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">
                Nothing overdue or due in the next 3 days.
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                All active equipment loans are on schedule.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Asset</th>
                  <th className="px-6 py-3">Member</th>
                  <th className="px-6 py-3">Due Date (IST)</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {needsAttentionLoans.map((loan) => (
                  <tr key={loan._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-slate-900">
                        {loan.asset?.name || 'Unknown Asset'}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {loan.asset?.assetTag || '—'}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {loan.member?.name || 'Unknown Member'}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{formatDate(loan.dueDate)}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge label={loan.attentionType} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setReturningLoan(loan)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Return
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Loan Activity & Asset Availability Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Loan Activity */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Loan Activity</h2>
            <Link
              to="/loans"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentLoans.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No loan activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentLoans.map((loan) => (
                <div key={loan._id} className="flex items-center justify-between px-6 py-3.5 gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {loan.asset?.name || 'Unknown Asset'}{' '}
                      <span className="text-xs font-normal font-mono text-slate-500">
                        ({loan.asset?.assetTag || '—'})
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {loan.member?.name || 'Unknown Member'} •{' '}
                      {loan.status === 'RETURNED'
                        ? `Returned ${formatDate(loan.returnDate)}`
                        : `Issued ${formatDate(loan.issueDate)} • Due ${formatDate(loan.dueDate)}`}
                    </p>
                  </div>
                  <StatusBadge label={getLoanDisplayStatus(loan)} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Asset Availability Overview */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Asset Availability Overview
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Equipment distribution and active pool utilization
                </p>
              </div>
              <Link
                to="/assets"
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
              >
                Manage Assets <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Utilization Summary */}
            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Equipment Utilization</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Borrowed / (Available + Borrowed), excluding maintenance
                </p>
              </div>
              <p className="text-2xl font-semibold text-slate-900">{utilizationPercent}%</p>
            </div>

            {/* Status Distribution Bars */}
            <div className="mt-4 space-y-3.5">
              {[
                { label: 'Available', count: availableCount, bar: 'bg-emerald-500' },
                { label: 'Borrowed', count: borrowedCount, bar: 'bg-amber-500' },
                { label: 'Maintenance', count: maintenanceCount, bar: 'bg-slate-400' },
              ].map((item) => {
                const pct = percentOfTotal(item.count);
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-medium text-slate-700">{item.label}</span>
                      <span className="font-semibold text-slate-900">
                        {item.count}{' '}
                        <span className="text-xs font-normal text-slate-500">({pct}%)</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${item.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Recently Added Assets */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Recently Added Assets</h2>
          <Link
            to="/assets"
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
          >
            View All <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {recentAssets.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No assets added yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentAssets.map((asset) => (
              <div key={asset._id} className="flex items-center justify-between px-6 py-3.5 gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{asset.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {asset.assetTag} • {asset.category} • Added {formatDate(asset.createdAt)}
                  </p>
                </div>
                <StatusBadge label={asset.status} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modals & Notifications */}
      <AssetFormModal
        isOpen={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        onSubmit={handleCreateAsset}
        initialData={null}
        isSubmitting={submitting}
        apiError={formError}
      />

      <MemberFormModal
        isOpen={memberModalOpen}
        onClose={() => setMemberModalOpen(false)}
        onSubmit={handleCreateMember}
        initialData={null}
        isSubmitting={submitting}
        apiError={formError}
      />

      <IssueLoanModal
        isOpen={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        onSubmit={handleIssueLoan}
        availableAssets={availableAssetsList}
        activeMembers={activeMembersList}
        isSubmitting={submitting}
        apiError={formError}
      />

      <ConfirmDialog
        isOpen={Boolean(returningLoan)}
        onClose={() => setReturningLoan(null)}
        onConfirm={handleConfirmReturn}
        title="Return Equipment"
        message={`Confirm return of "${returningLoan?.asset?.name}" (${returningLoan?.asset?.assetTag}) from ${returningLoan?.member?.name}?`}
        confirmLabel="Confirm Return"
        confirmVariant="primary"
        isSubmitting={submitting}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default DashboardPage;
