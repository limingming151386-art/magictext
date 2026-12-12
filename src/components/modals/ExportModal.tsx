import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Loader2, Share2, X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';
import {
  copyImageBlobToClipboard,
  formatBytes,
  isAndroidNativeApk,
  renderLosslessExport,
  saveExportedImage,
  shareExportedImage,
  supportsNativeFileShare,
  triggerFileDownload,
  type ExportResult,
} from '../../services/exportService';

interface ExportModalProps {
  sourceImage: HTMLImageElement | null;
}

export const ExportModal: React.FC<ExportModalProps> = ({ sourceImage }) => {
  const isOpen = useEditorStore((s) => s.isExportOpen);
  const image = useEditorStore((s) => s.image);
  const regions = useEditorStore((s) => s.regions);
  const setExportOpen = useEditorStore((s) => s.setExportOpen);
  const pushToast = useEditorStore((s) => s.pushToast);

  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [quality, setQuality] = useState(0.92);
  const [rendering, setRendering] = useState(false);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !sourceImage || !image) return;
    let cancelled = false;
    setRendering(true);

    renderLosslessExport(sourceImage, regions, image.name, { format, quality })
      .then((res) => {
        if (!cancelled) setResult(res);
      })
      .catch((err) => {
        if (!cancelled) {
          pushToast('error', err instanceof Error ? err.message : '渲染导出图失败');
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, sourceImage, image, regions, format, quality, pushToast]);

  if (!isOpen || !image) return null;

  const canShare = supportsNativeFileShare();
  const isNativeApk = isAndroidNativeApk();

  const handleDownload = () => {
    if (!result) return;
    try {
      const saved = saveExportedImage(result);
      if (saved.mode === 'android_gallery') {
        pushToast('success', `已无损保存至手机相册：${saved.detail}`);
      } else {
        pushToast('success', `已导出原图分辨率文件：${saved.detail}`);
      }
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : '保存失败');
    }
  };

  const handleShare = async () => {
    if (!result) return;
    try {
      const status = await shareExportedImage(result.blob, result.filename, result.dataUrl);
      if (status === 'shared') {
        pushToast('success', '已调用系统分享面板');
      } else if (status === 'unsupported') {
        triggerFileDownload(result.blob, result.filename);
        pushToast('info', '当前浏览器不支持文件分享，已切换为直接下载');
      }
    } catch {
      triggerFileDownload(result.blob, result.filename);
      pushToast('info', '系统分享未可用，已触发直接下载保存');
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await copyImageBlobToClipboard(result.blob);
      setCopied(true);
      pushToast('success', '已复制无损成品到剪贴板');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : '复制失败');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={() => setExportOpen(false)}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-surface-900 border border-slate-700/80 shadow-2xl overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">无损原分辨率导出</h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              输出尺寸：{image.width} × {image.height} px (1:1 原图分辨率)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExportOpen(false)}
            className="h-9 w-9 rounded-xl bg-surface-800 hover:bg-surface-700 text-slate-300 flex items-center justify-center"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Preview */}
        <div className="p-5 space-y-4">
          <div className="relative h-52 sm:h-60 rounded-2xl bg-surface-950 border border-slate-800 flex items-center justify-center overflow-hidden p-2">
            {rendering || !result ? (
              <div className="flex flex-col items-center gap-2 text-slate-400 text-xs">
                <Loader2 className="h-6 w-6 animate-spin text-brand-400" />
                <span>正在合成原分辨率高清成图...</span>
              </div>
            ) : (
              <img
                src={result.dataUrl}
                alt="导出预览"
                className="max-h-full max-w-full object-contain rounded-lg shadow-lg"
              />
            )}
            {result && !rendering && (
              <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/75 text-[11px] font-mono text-slate-200 backdrop-blur-md">
                {format.toUpperCase()} · {formatBytes(result.sizeBytes)}
              </span>
            )}
          </div>

          {/* Format selector */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setFormat('png')}
              className={`p-3 rounded-xl border text-left transition ${
                format === 'png'
                  ? 'bg-brand-600/20 border-brand-500 text-white'
                  : 'bg-surface-800 border-slate-700/80 text-slate-300'
              }`}
            >
              <div className="text-xs font-bold">PNG（无损高清）</div>
              <div className="text-[11px] text-slate-400 mt-0.5">文字边缘最锐利，推荐</div>
            </button>
            <button
              type="button"
              onClick={() => setFormat('jpeg')}
              className={`p-3 rounded-xl border text-left transition ${
                format === 'jpeg'
                  ? 'bg-brand-600/20 border-brand-500 text-white'
                  : 'bg-surface-800 border-slate-700/80 text-slate-300'
              }`}
            >
              <div className="text-xs font-bold">JPG（体积小巧）</div>
              <div className="text-[11px] text-slate-400 mt-0.5">适合照片与移动端快速分享</div>
            </button>
          </div>

          {format === 'jpeg' && (
            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>JPG 压缩画质</span>
                <span className="font-mono text-slate-200">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1}
                step={0.02}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full magic-slider"
              />
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              disabled={!result || rendering}
              onClick={handleDownload}
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition"
            >
              <Download className="h-4 w-4" />
              <span>{isNativeApk ? '保存到手机相册' : '直接下载保存'}</span>
            </button>

            {canShare && (
              <button
                type="button"
                disabled={!result || rendering}
                onClick={handleShare}
                className="flex-1 min-h-[46px] px-4 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition"
              >
                <Share2 className="h-4 w-4" />
                <span>分享 / 存至相册</span>
              </button>
            )}

            <button
              type="button"
              disabled={!result || rendering}
              onClick={handleCopy}
              className="min-h-[46px] px-4 rounded-xl bg-surface-800 hover:bg-surface-700 disabled:opacity-50 border border-slate-700 text-slate-200 text-sm font-medium flex items-center justify-center gap-2 transition"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? '已复制' : '复制图片'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
