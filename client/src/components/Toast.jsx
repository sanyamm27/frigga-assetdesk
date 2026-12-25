import { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, 4000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full">
      <div
        role="alert"
        className={`flex items-start gap-3 rounded-xl border p-4 shadow-md bg-white ${
          isError ? 'border-rose-200' : 'border-emerald-200'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        )}
        <p className="flex-1 text-sm font-medium text-slate-800">{toast.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-0.5 text-slate-400 hover:text-slate-600"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default Toast;
