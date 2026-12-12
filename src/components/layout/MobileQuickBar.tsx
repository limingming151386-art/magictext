import React from 'react';
import {
  BoxSelect,
  Eye,
  EyeOff,
  Hand,
  Maximize2,
  MousePointer2,
  ScanEye,
} from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';

interface MobileQuickBarProps {
  onFitView: () => void;
}

/**
 * Compact mobile bottom pill bar shown when no text box is actively selected.
 * All targets are >= 44px tall for reliable thumb interaction without blocking the canvas.
 */
export const MobileQuickBar: React.FC<MobileQuickBarProps> = ({ onFitView }) => {
  const toolMode = useEditorStore((s) => s.toolMode);
  const showOcrBoxes = useEditorStore((s) => s.settings.showOcrBoxes);
  const isComparing = useEditorStore((s) => s.isComparingOriginal);

  const setToolMode = useEditorStore((s) => s.setToolMode);
  const updateSettings = useEditorStore((s) => s.updateSettings);
  const setComparingOriginal = useEditorStore((s) => s.setComparingOriginal);

  return (
    <div className="md:hidden fixed bottom-3 inset-x-3 z-30 pb-safe flex justify-center pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-2xl bg-surface-900/95 backdrop-blur-xl border border-slate-700/80 shadow-floating">
        <button
          type="button"
          onClick={() => setToolMode('select')}
          className={`min-h-[44px] px-3 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
            toolMode === 'select'
              ? 'bg-brand-600 text-white'
              : 'text-slate-300 active:bg-surface-700'
          }`}
        >
          <MousePointer2 className="h-4 w-4" />
          <span>点选</span>
        </button>

        <button
          type="button"
          onClick={() => setToolMode(toolMode === 'manual_box' ? 'select' : 'manual_box')}
          className={`min-h-[44px] px-3 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
            toolMode === 'manual_box'
              ? 'bg-cyan-600 text-white'
              : 'text-slate-300 active:bg-surface-700'
          }`}
        >
          <BoxSelect className="h-4 w-4" />
          <span>框选</span>
        </button>

        <button
          type="button"
          onClick={() => setToolMode(toolMode === 'pan' ? 'select' : 'pan')}
          className={`min-h-[44px] px-3 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
            toolMode === 'pan'
              ? 'bg-brand-600 text-white'
              : 'text-slate-300 active:bg-surface-700'
          }`}
        >
          <Hand className="h-4 w-4" />
          <span>抓手</span>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ showOcrBoxes: !showOcrBoxes })}
          className={`min-h-[44px] px-3 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
            showOcrBoxes
              ? 'text-sky-300 bg-sky-500/15'
              : 'text-slate-400 active:bg-surface-700'
          }`}
        >
          {showOcrBoxes ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          <span>检测框</span>
        </button>

        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            setComparingOriginal(true);
          }}
          onTouchEnd={() => setComparingOriginal(false)}
          onTouchCancel={() => setComparingOriginal(false)}
          onMouseDown={() => setComparingOriginal(true)}
          onMouseUp={() => setComparingOriginal(false)}
          onMouseLeave={() => setComparingOriginal(false)}
          className={`min-h-[44px] px-3 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium select-none transition ${
            isComparing
              ? 'bg-emerald-600 text-white'
              : 'text-slate-300 active:bg-surface-700'
          }`}
        >
          <ScanEye className="h-4 w-4" />
          <span>对比</span>
        </button>

        <button
          type="button"
          onClick={onFitView}
          className="min-h-[44px] px-3 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-300 active:bg-surface-700 transition"
        >
          <Maximize2 className="h-4 w-4" />
          <span>居中</span>
        </button>
      </div>
    </div>
  );
};
