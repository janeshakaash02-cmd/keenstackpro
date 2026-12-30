import React from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

const STYLE_MAP: Record<
  ToastMessage['type'],
  { border: string; iconWrap: string; icon: React.ReactNode }
> = {
  success: {
    border: 'border-teal-200 bg-white',
    iconWrap: 'bg-teal-50 text-teal-600',
    icon: <CheckCircle2 className="h-4 w-4" />
  },
  warning: {
    border: 'border-amber-200 bg-white',
    iconWrap: 'bg-amber-50 text-amber-600',
    icon: <TriangleAlert className="h-4 w-4" />
  },
  error: {
    border: 'border-rose-200 bg-white',
    iconWrap: 'bg-rose-50 text-rose-600',
    icon: <AlertCircle className="h-4 w-4" />
  },
  info: {
    border: 'border-slate-200 bg-white',
    iconWrap: 'bg-slate-100 text-slate-700',
    icon: <Info className="h-4 w-4" />
  }
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print pointer-events-none fixed right-3 top-16 z-50 flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2 sm:right-5 sm:top-20"
    >
      {toasts.map((toast) => {
        const s = STYLE_MAP[toast.type];
        return (
          <div
            key={toast.id}
            role="status"
            className={`animate-slide-in-right pointer-events-auto flex items-start gap-3 rounded-xl border p-3 shadow-elevated ${s.border}`}
          >
            <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${s.iconWrap}`}>
              {s.icon}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
