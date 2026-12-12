import React from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';

export const StatusToast: React.FC = () => {
  const ocrProgress = useEditorStore((s) => s.ocrProgress);
  const toasts = useEditorStore((s) => s.toasts);
  const dismissToast = useEditorStore((s) => s.dismissToast);

  return (
    <div className="pointer-events-none fixed top-16 inset-x-3 sm:inset-x-auto sm:right-4 z-50 flex flex-col items-center sm:items-end gap-2">
      {/* Live OCR Progress Card */}
      {ocrProgress.active && (
        <div className="pointer-events-auto w-full max-w-sm rounded-2xl bg-surface-900/95 backdrop-blur-xl border border-brand-500/40 p-3.5 shadow-floating space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Loader2 className="h-4 w-4 animate-spin text-brand-400" />
              <span>{ocrProgress.engineLabel || '智能文字识别'}</span>
            </div>
            <span className="text-xs font-mono text-brand-300">{ocrProgress.progress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-200"
              style={{ width: `${Math.max(8, ocrProgress.progress)}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-400 truncate">{ocrProgress.phase}</div>
        </div>
      )}

      {/* Toast Stack */}
      {toasts.map((toast) => {
        const styleMap = {
          info: 'border-sky-500/40 bg-surface-900/95 text-sky-100',
          success: 'border-emerald-500/40 bg-surface-900/95 text-emerald-100',
          warning: 'border-amber-500/40 bg-surface-900/95 text-amber-100',
          error: 'border-rose-500/40 bg-surface-900/95 text-rose-100',
        };
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error' || toast.type === 'warning'
              ? AlertCircle
              : Info;
        const iconColor =
          toast.type === 'success'
            ? 'text-emerald-400'
            : toast.type === 'warning'
              ? 'text-amber-400'
              : toast.type === 'error'
                ? 'text-rose-400'
                : 'text-sky-400';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto w-full max-w-sm rounded-xl border px-3.5 py-2.5 shadow-floating backdrop-blur-xl flex items-start gap-2.5 text-xs leading-relaxed ${styleMap[toast.type]}`}
          >
            <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${iconColor}`} />
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-white shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
