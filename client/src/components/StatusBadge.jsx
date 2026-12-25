const BADGE_STYLES = {
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Borrowed: 'bg-amber-50 text-amber-700 border-amber-200',
  Maintenance: 'bg-slate-100 text-slate-700 border-slate-200',
  Good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Fair: 'bg-amber-50 text-amber-700 border-amber-200',
  Poor: 'bg-rose-50 text-rose-700 border-rose-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  Returned: 'bg-slate-100 text-slate-700 border-slate-200',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  'Due Soon': 'bg-amber-50 text-amber-700 border-amber-200',
};

function StatusBadge({ label }) {
  const style = BADGE_STYLES[label] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      {label}
    </span>
  );
}

export default StatusBadge;
