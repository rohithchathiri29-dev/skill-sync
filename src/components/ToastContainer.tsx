import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem } from '../types/auth';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((toast) => {
        const tone =
          toast.type === 'success'
            ? {
                border: 'border-emerald-400/35',
                iconColor: 'text-emerald-300',
                Icon: CheckCircle2,
              }
            : toast.type === 'error'
              ? {
                  border: 'border-red-400/40',
                  iconColor: 'text-red-300',
                  Icon: AlertTriangle,
                }
              : {
                  border: 'border-cyan-400/35',
                  iconColor: 'text-cyan-300',
                  Icon: Info,
                };

        const IconComponent = tone.Icon;

        return (
          <div
            key={toast.id}
            role="status"
            className={`ss-glass-card ss-panel-enter flex items-start gap-3 rounded-xl px-4 py-3 ${tone.border}`}
          >
            <IconComponent className={`mt-0.5 h-5 w-5 shrink-0 ${tone.iconColor}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{toast.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-indigo-100/85">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-indigo-200/75 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
