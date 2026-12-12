import React, { useRef } from 'react';
import {
  Download,
  Eye,
  ImagePlus,
  Redo2,
  ScanText,
  Settings,
  Smartphone,
  Undo2,
  Wand2,
  WifiOff,
} from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';

interface TopBarProps {
  canInstallPwa: boolean;
  isOnline: boolean;
  onInstallPwa: () => void;
  onSelectFile: (file: File) => void;
  onRunOcr: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  canInstallPwa,
  isOnline,
  onInstallPwa,
  onSelectFile,
  onRunOcr,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const image = useEditorStore((s) => s.image);
  const pastCount = useEditorStore((s) => s.past.length);
  const futureCount = useEditorStore((s) => s.future.length);
  const ocrActive = useEditorStore((s) => s.ocrProgress.active);
  const isComparing = useEditorStore((s) => s.isComparingOriginal);

  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const setComparingOriginal = useEditorStore((s) => s.setComparingOriginal);
  const setSettingsOpen = useEditorStore((s) => s.setSettingsOpen);
  const setExportOpen = useEditorStore((s) => s.setExportOpen);

  return (
    <header className="pt-safe shrink-0 z-30 border-b border-slate-800/90 bg-surface-900/95 backdrop-blur-md">
      <div className="h-14 px-2.5 sm:px-4 flex items-center justify-between gap-2">
        {/* Left: Brand & Import */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-blue-600/25">
              <Wand2 className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-sm sm:text-base tracking-tight text-white hidden xs:inline">
              MagicText
            </span>
          </div>

          {!isOnline && (
            <span
              title="当前处于离线模式，本地识别与背景修补可正常运行"
              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30"
            >
              <WifiOff className="h-3 w-3" />
              <span className="hidden sm:inline">离线</span>
            </span>
          )}

          {image && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="更换图片"
              className="ml-1 min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-surface-800 hover:bg-surface-700 border border-slate-700/80 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition"
            >
              <ImagePlus className="h-4 w-4 text-sky-400" />
              <span className="hidden md:inline">换图</span>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onSelectFile(f);
              e.target.value = '';
            }}
          />
        </div>

        {/* Center: Primary Editing Actions */}
        {image && (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              disabled={ocrActive}
              onClick={onRunOcr}
              className="min-h-[38px] px-3 sm:px-4 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-md shadow-brand-600/25 active:scale-[0.98] transition"
            >
              <ScanText className={`h-4 w-4 ${ocrActive ? 'animate-pulse' : ''}`} />
              <span>{ocrActive ? '识别中...' : '识别文字'}</span>
            </button>

            <div className="flex items-center bg-surface-800/90 rounded-xl border border-slate-700/70 p-0.5">
              <button
                type="button"
                disabled={pastCount === 0}
                onClick={undo}
                title="撤销 (Ctrl+Z)"
                className="h-9 w-9 flex items-center justify-center rounded-lg text-slate-200 hover:bg-surface-700 disabled:opacity-35 transition"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={futureCount === 0}
                onClick={redo}
                title="重做 (Ctrl+Y)"
                className="h-9 w-9 flex items-center justify-center rounded-lg text-slate-200 hover:bg-surface-700 disabled:opacity-35 transition"
              >
                <Redo2 className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onMouseDown={() => setComparingOriginal(true)}
              onMouseUp={() => setComparingOriginal(false)}
              onMouseLeave={() => setComparingOriginal(false)}
              onTouchStart={(e) => {
                e.preventDefault();
                setComparingOriginal(true);
              }}
              onTouchEnd={() => setComparingOriginal(false)}
              onTouchCancel={() => setComparingOriginal(false)}
              title="按住预览原图"
              className={`hidden sm:flex min-h-[38px] px-3 rounded-xl border text-xs font-medium items-center gap-1.5 select-none transition ${
                isComparing
                  ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                  : 'bg-surface-800 hover:bg-surface-700 border-slate-700/80 text-slate-200'
              }`}
            >
              <Eye className="h-4 w-4" />
              <span>按住对比</span>
            </button>
          </div>
        )}

        {/* Right: PWA Install, Settings, Export */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              title="安装到桌面或主屏幕离线运行"
              className="hidden lg:flex min-h-[38px] px-3 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/40 text-indigo-200 text-xs font-medium items-center gap-1.5 transition"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>安装应用</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="引擎与 API 设置"
            className="h-10 w-10 sm:w-auto sm:px-3 rounded-xl bg-surface-800 hover:bg-surface-700 border border-slate-700/80 text-slate-200 flex items-center justify-center gap-1.5 transition"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden md:inline text-xs font-medium">设置</span>
          </button>

          {image && (
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="min-h-[38px] px-3 sm:px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-[0.98] transition"
            >
              <Download className="h-4 w-4" />
              <span className="hidden xs:inline">导出</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
