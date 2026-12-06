import React from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'warning'
            ? AlertTriangle
            : toast.type === 'info'
            ? Info
            : CheckCircle2;
        const accent =
          toast.type === 'warning'
            ? 'border-amber-500/40 text-amber-300'
            : toast.type === 'info'
            ? 'border-sky-500/40 text-sky-300'
            : 'border-[#224b55]/50 text-[#224b55]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto glass-panel rounded-xl p-3.5 border ${accent} shadow-2xl flex items-start justify-between gap-3`}
          >
            <div className="flex items-start gap-2.5">
              <Icon className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-100 leading-snug">{toast.message}</div>
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
