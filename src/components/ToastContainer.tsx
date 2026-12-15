import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem } from '@/src/types/storage';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifikasi"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const isError = toast.variant === 'error';
        const isWarning = toast.variant === 'warning';
        const isSuccess = toast.variant === 'success';

        return (
          <div
            key={toast.id}
            role="alert"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border bg-white px-4 py-3 shadow-lg transition-all duration-150 ${
              isError
                ? 'border-red-200 text-slate-900'
                : isWarning
                  ? 'border-amber-200 text-slate-900'
                  : isSuccess
                    ? 'border-emerald-200 text-slate-900'
                    : 'border-slate-200 text-slate-900'
            }`}
          >
            <span className="mt-0.5 shrink-0">
              {isError ? (
                <AlertCircle className="w-5 h-5 text-red-600" />
              ) : isWarning ? (
                <AlertCircle className="w-5 h-5 text-amber-600" />
              ) : isSuccess ? (
                <CheckCircle2 className="w-5 h-5 text-[#0f766e]" />
              ) : (
                <Info className="w-5 h-5 text-slate-600" />
              )}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900 leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
