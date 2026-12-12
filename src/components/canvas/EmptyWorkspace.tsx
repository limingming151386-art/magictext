import React, { useRef } from 'react';
import { Camera, ImagePlus, Sparkles, Upload, Wand2 } from 'lucide-react';
import { BUILTIN_SAMPLES } from '../../services/sampleGenerator';

interface EmptyWorkspaceProps {
  onSelectFile: (file: File) => void;
  onLoadSample: (sampleId: string) => void;
}

export const EmptyWorkspace: React.FC<EmptyWorkspaceProps> = ({
  onSelectFile,
  onLoadSample,
}) => {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 overflow-y-auto canvas-grid-bg">
      <div className="w-full max-w-2xl space-y-6 my-auto">
        {/* Hero Dropzone Card */}
        <div className="relative rounded-3xl border border-slate-700/80 bg-surface-900/90 backdrop-blur-xl p-6 sm:p-10 text-center shadow-floating">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 shadow-lg shadow-blue-600/30">
            <Wand2 className="h-8 w-8 text-white" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            MagicText 图片文字任意改
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-400 max-w-md mx-auto leading-relaxed">
            自动识别文字、无痕擦除背景、智能吸色匹配字体，支持 Windows 桌面与 Android 触屏离线使用。
          </p>

          {/* Primary Import Actions */}
          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-2xl bg-brand-600 hover:bg-brand-500 active:scale-[0.98] text-white font-semibold flex items-center justify-center gap-2.5 shadow-lg shadow-brand-600/25 transition"
            >
              <ImagePlus className="h-5 w-5" />
              <span>选择图片 / 相册上传</span>
            </button>

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-2xl bg-surface-700 hover:bg-surface-600 active:scale-[0.98] text-slate-100 font-medium border border-slate-600/70 flex items-center justify-center gap-2 transition"
            >
              <Camera className="h-5 w-5 text-sky-400" />
              <span>拍照上传</span>
            </button>
          </div>

          <div className="mt-5 hidden sm:flex items-center justify-center gap-2 text-xs text-slate-500">
            <Upload className="h-3.5 w-3.5" />
            <span>支持直接拖拽图片到窗口，或按 Ctrl+V 粘贴剪贴板截图</span>
          </div>

          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {/* Built-in Zero-Key Test Mode Samples */}
        <div className="rounded-2xl border border-slate-800/90 bg-surface-900/75 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span className="text-sm font-semibold text-slate-200">
                内置测试模式（无需 API Key，一键体验完整流程）
              </span>
            </div>
            <span className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              100% 本地离线可跑通
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {BUILTIN_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onLoadSample(sample.id)}
                className="group text-left rounded-xl border border-slate-700/70 bg-surface-800/80 hover:border-brand-500/70 hover:bg-surface-700/80 p-3.5 transition active:scale-[0.98]"
              >
                <div
                  className={`h-12 w-full rounded-lg bg-gradient-to-r ${sample.gradientClass} mb-2.5 flex items-center justify-between px-3`}
                >
                  <span className="text-xs font-bold text-white/95 tracking-wide">
                    Aa 改字
                  </span>
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-black/30 text-white">
                    {sample.badge}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-100 group-hover:text-brand-400 transition">
                  {sample.title}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{sample.subtitle}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
