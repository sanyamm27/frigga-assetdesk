import { Link } from 'react-router-dom';

function StatCard({ title, value, subtitle, icon: Icon, accent = 'emerald', to }) {
  const accentClasses = {
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    slate: 'bg-slate-100 text-slate-700',
  };

  const content = (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 truncate">{title}</p>
        <p className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
          {value}
        </p>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500 truncate">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`rounded-lg p-2 shrink-0 ${accentClasses[accent] || accentClasses.emerald}`}>
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
      )}
    </div>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="block rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-emerald-300 hover:bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">{content}</div>
  );
}

export default StatCard;
