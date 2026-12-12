import React, { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';

interface NudgePadProps {
  x: number;
  y: number;
  onNudge: (dx: number, dy: number) => void;
}

export const NudgePad: React.FC<NudgePadProps> = ({ x, y, onNudge }) => {
  const [step, setStep] = useState<1 | 5>(1);

  return (
    <div className="flex items-center justify-between gap-3 bg-surface-800/80 border border-slate-700/70 rounded-2xl p-2.5">
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-slate-300">精准微调位置</div>
        <div className="text-[11px] font-mono text-slate-400">
          X: {Math.round(x)} · Y: {Math.round(y)}
        </div>
        <div className="inline-flex rounded-lg bg-surface-900 p-0.5 border border-slate-700/80">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
              step === 1 ? 'bg-brand-600 text-white' : 'text-slate-400'
            }`}
          >
            1px 精调
          </button>
          <button
            type="button"
            onClick={() => setStep(5)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
              step === 5 ? 'bg-brand-600 text-white' : 'text-slate-400'
            }`}
          >
            5px 快调
          </button>
        </div>
      </div>

      {/* Touch-friendly D-pad */}
      <div className="grid grid-cols-3 gap-1">
        <div />
        <button
          type="button"
          onClick={() => onNudge(0, -step)}
          aria-label="向上移动"
          className="h-11 w-11 rounded-xl bg-surface-700 hover:bg-surface-600 active:bg-brand-600 text-slate-100 flex items-center justify-center transition"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
        <div />

        <button
          type="button"
          onClick={() => onNudge(-step, 0)}
          aria-label="向左移动"
          className="h-11 w-11 rounded-xl bg-surface-700 hover:bg-surface-600 active:bg-brand-600 text-slate-100 flex items-center justify-center transition"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="h-11 w-11 rounded-xl bg-surface-900/70 border border-slate-700/60 flex items-center justify-center text-[10px] font-mono text-slate-400">
          {step}px
        </div>
        <button
          type="button"
          onClick={() => onNudge(step, 0)}
          aria-label="向右移动"
          className="h-11 w-11 rounded-xl bg-surface-700 hover:bg-surface-600 active:bg-brand-600 text-slate-100 flex items-center justify-center transition"
        >
          <ArrowRight className="h-4 w-4" />
        </button>

        <div />
        <button
          type="button"
          onClick={() => onNudge(0, step)}
          aria-label="向下移动"
          className="h-11 w-11 rounded-xl bg-surface-700 hover:bg-surface-600 active:bg-brand-600 text-slate-100 flex items-center justify-center transition"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
        <div />
      </div>
    </div>
  );
};
