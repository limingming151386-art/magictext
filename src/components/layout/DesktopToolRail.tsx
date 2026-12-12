import React from 'react';
import {
  BoxSelect,
  Eye,
  EyeOff,
  Hand,
  Maximize2,
  MousePointer2,
  Pipette,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';
import type { ToolMode } from '../../types/editor';

interface DesktopToolRailProps {
  onFitView: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

export const DesktopToolRail: React.FC<DesktopToolRailProps> = ({
  onFitView,
  onZoomIn,
  onZoomOut,
}) => {
  const toolMode = useEditorStore((s) => s.toolMode);
  const scale = useEditorStore((s) => s.viewport.scale);
  const showOcrBoxes = useEditorStore((s) => s.settings.showOcrBoxes);
  const selectedRegionId = useEditorStore((s) => s.selectedRegionId);

  const setToolMode = useEditorStore((s) => s.setToolMode);
  const updateSettings = useEditorStore((s) => s.updateSettings);

  const tools: Array<{
    mode: ToolMode;
    icon: React.ReactNode;
    label: string;
    disabled?: boolean;
  }> = [
    { mode: 'select', icon: <MousePointer2 className="h-5 w-5" />, label: '选择 / 编辑 (Esc)' },
    { mode: 'pan', icon: <Hand className="h-5 w-5" />, label: '拖动画布 (按住 Space)' },
    { mode: 'manual_box', icon: <BoxSelect className="h-5 w-5" />, label: '手动框选文字区域' },
    {
      mode: 'eyedropper',
      icon: <Pipette className="h-5 w-5" />,
      label: selectedRegionId ? '吸管取色' : '吸管取色（需先选中文字）',
      disabled: !selectedRegionId,
    },
  ];

  return (
    <aside className="hidden md:flex flex-col items-center justify-between w-16 shrink-0 py-3 border-r border-slate-800/90 bg-surface-900/95 z-20">
      <div className="flex flex-col items-center gap-2">
        {tools.map((item) => {
          const active = toolMode === item.mode;
          return (
            <button
              key={item.mode}
              type="button"
              disabled={item.disabled}
              onClick={() => setToolMode(item.mode)}
              title={item.label}
              className={`h-11 w-11 rounded-xl flex items-center justify-center transition ${
                active
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                  : 'text-slate-300 hover:bg-surface-700 disabled:opacity-35'
              }`}
            >
              {item.icon}
            </button>
          );
        })}

        <div className="w-8 h-px bg-slate-800 my-1" />

        <button
          type="button"
          onClick={() => updateSettings({ showOcrBoxes: !showOcrBoxes })}
          title={showOcrBoxes ? '隐藏未编辑 OCR 检测框' : '显示未编辑 OCR 检测框'}
          className={`h-11 w-11 rounded-xl flex items-center justify-center transition ${
            showOcrBoxes
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
              : 'text-slate-400 hover:bg-surface-700'
          }`}
        >
          {showOcrBoxes ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
        </button>
      </div>

      {/* Bottom Zoom Stack */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={onZoomIn}
          title="放大"
          className="h-9 w-9 rounded-lg text-slate-300 hover:bg-surface-700 flex items-center justify-center transition"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onFitView}
          title="适配屏幕 (Ctrl+0)"
          className="text-[11px] font-mono text-slate-400 hover:text-white px-1 py-0.5 rounded transition"
        >
          {Math.round(scale * 100)}%
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          title="缩小"
          className="h-9 w-9 rounded-lg text-slate-300 hover:bg-surface-700 flex items-center justify-center transition"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onFitView}
          title="重置居中"
          className="h-9 w-9 rounded-lg text-slate-400 hover:bg-surface-700 flex items-center justify-center transition"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
};
