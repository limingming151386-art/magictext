import React, { useCallback, useEffect, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import type { BBox, ImageAsset, InpaintAlgorithm, TextRegion } from './types/editor';
import { useEditorStore } from './store/useEditorStore';
import {
  fileToImageAsset,
  generateBuiltinSample,
  imageToCanvas,
  loadHtmlImage,
} from './services/sampleGenerator';
import { BUILTIN_FONTS, restorePersistedFonts } from './services/fontManager';
import { extractTextStyleFromRegion, samplePixelHex } from './services/styleExtractor';
import { performInpaint } from './services/inpainting';
import { performOcr, recognizeManualCrop } from './services/ocr';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { TopBar } from './components/layout/TopBar';
import { DesktopToolRail } from './components/layout/DesktopToolRail';
import { MobileQuickBar } from './components/layout/MobileQuickBar';
import { EmptyWorkspace } from './components/canvas/EmptyWorkspace';
import { EditorCanvas, type EditorCanvasHandle } from './components/canvas/EditorCanvas';
import { FloatingTextToolbar } from './components/toolbar/FloatingTextToolbar';
import { SettingsModal } from './components/modals/SettingsModal';
import { ExportModal } from './components/modals/ExportModal';
import { StatusToast } from './components/modals/StatusToast';

export default function App() {
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );
  const [isDragOver, setIsDragOver] = useState(false);

  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasHandleRef = useRef<EditorCanvasHandle | null>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);
  const dragDepthRef = useRef(0);

  const image = useEditorStore((s) => s.image);
  const regions = useEditorStore((s) => s.regions);
  const selectedRegionId = useEditorStore((s) => s.selectedRegionId);

  const setImage = useEditorStore((s) => s.setImage);
  const setOcrProgress = useEditorStore((s) => s.setOcrProgress);
  const setDetectedRegions = useEditorStore((s) => s.setDetectedRegions);
  const addRegion = useEditorStore((s) => s.addRegion);
  const selectRegion = useEditorStore((s) => s.selectRegion);
  const updateRegion = useEditorStore((s) => s.updateRegion);
  const updateRegionStyle = useEditorStore((s) => s.updateRegionStyle);
  const setToolMode = useEditorStore((s) => s.setToolMode);
  const setInpaintingRegionId = useEditorStore((s) => s.setInpaintingRegionId);
  const mergeRestoredFonts = useEditorStore((s) => s.mergeRestoredFonts);
  const pushToast = useEditorStore((s) => s.pushToast);

  const { canInstall, isOnline, promptInstall } = usePwaInstall();

  const selectedRegion = regions.find((r) => r.id === selectedRegionId) ?? null;

  // Responsive breakpoint listener
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Restore any imported local .ttf/.otf font files from IndexedDB
  useEffect(() => {
    restorePersistedFonts().then((restored) => {
      if (restored.length > 0) {
        mergeRestoredFonts(restored);
      }
    });
  }, [mergeRestoredFonts]);

  // Run OCR against current sourceCanvas
  const runOcrOnCanvas = useCallback(
    async (canvas: HTMLCanvasElement) => {
      const settings = useEditorStore.getState().settings;
      const engineLabel =
        settings.ocrEngine === 'cloud' ? '云端 OCR 识别' : '本地 Tesseract.js 识别';

      setOcrProgress({
        active: true,
        phase: '正在启动文字识别引擎...',
        progress: 5,
        engineLabel,
      });

      try {
        const res = await performOcr({
          sourceCanvas: canvas,
          settings,
          onProgress: (phase, progress) => {
            setOcrProgress({ active: true, phase, progress, engineLabel });
          },
        });

        if (res.fallbackNotice) {
          pushToast('warning', res.fallbackNotice);
        }

        const mapped: TextRegion[] = res.detections.map((d) => ({
          id: d.id,
          source: 'ocr',
          bbox: d.bbox,
          originalText: d.text,
          confidence: d.confidence,
          status: 'detected',
          text: d.text,
          x: d.bbox.x,
          y: d.bbox.y,
          width: Math.max(d.bbox.width + 16, 48),
          inpaintPadding: settings.inpaintPadding,
          style: {
            fontFamily: BUILTIN_FONTS[0].family,
            fontSize: Math.max(14, Math.round(d.bbox.height * 0.82)),
            fill: '#ffffff',
            fontWeight: 'normal',
            fontStyle: 'normal',
            align: 'left',
            rotation: d.angle || 0,
            letterSpacing: 0,
            lineHeight: 1.2,
            opacity: 1,
            strokeColor: '#000000',
            strokeWidth: 0,
          },
        }));

        setDetectedRegions(mapped, true);

        if (mapped.length > 0) {
          pushToast(
            'success',
            `已识别 ${mapped.length} 处文字区域，点击任意蓝框即可自动去字并编辑`,
          );
        } else {
          pushToast(
            'info',
            '未自动检测到清晰文字，可使用「手动框选」工具框选任意区域进行修改',
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'OCR 识别失败';
        pushToast('error', `文字识别异常：${msg}（仍可使用手动框选直接修改）`);
      } finally {
        setOcrProgress({ active: false, phase: '', progress: 0 });
      }
    },
    [setOcrProgress, setDetectedRegions, pushToast],
  );

  // Load any ImageAsset (uploaded file, pasted image, or built-in sample)
  const loadAsset = useCallback(
    async (asset: ImageAsset) => {
      try {
        const imgEl = await loadHtmlImage(asset.src);
        const canvas = imageToCanvas(imgEl);
        sourceCanvasRef.current = canvas;
        setSourceImage(imgEl);
        setImage(asset);
        pushToast('info', `已加载图片 (${asset.width} × ${asset.height})，正在自动识别文字...`);
        void runOcrOnCanvas(canvas);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : '图片加载失败');
      }
    },
    [setImage, pushToast, runOcrOnCanvas],
  );

  const handleSelectFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        pushToast('warning', '请选择有效的图片文件（PNG / JPG / WebP）');
        return;
      }
      try {
        const asset = await fileToImageAsset(file);
        await loadAsset(asset);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : '读取图片文件失败');
      }
    },
    [loadAsset, pushToast],
  );

  const handleLoadSample = useCallback(
    async (sampleId: string) => {
      const asset = generateBuiltinSample(sampleId);
      await loadAsset(asset);
    },
    [loadAsset],
  );

  const handleRunOcr = useCallback(() => {
    if (!sourceCanvasRef.current) return;
    void runOcrOnCanvas(sourceCanvasRef.current);
  }, [runOcrOnCanvas]);

  // Activate a detected OCR box: sample style + auto erase background + switch to editing mode
  const handleActivateDetectedRegion = useCallback(
    async (region: TextRegion) => {
      const canvas = sourceCanvasRef.current;
      if (!canvas) return;
      const settings = useEditorStore.getState().settings;
      const padding = region.inpaintPadding ?? settings.inpaintPadding;

      const extracted = extractTextStyleFromRegion(
        canvas,
        region.bbox,
        region.originalText,
        region.style.rotation,
      );

      setInpaintingRegionId(region.id);
      try {
        const inpaintRes = await performInpaint({
          sourceCanvas: canvas,
          bbox: region.bbox,
          padding,
          mode: region.inpaintModeOverride ?? settings.inpaintMode,
          settings,
        });

        if (inpaintRes.fallbackNotice) {
          pushToast('warning', inpaintRes.fallbackNotice);
        }

        const updatedRegion: TextRegion = {
          ...region,
          status: 'editing',
          inpaintPatch: inpaintRes.patch,
          inpaintPadding: padding,
          sampledBgColor: extracted.bgColor,
          sampledFgColor: extracted.fgColor,
          x: region.bbox.x,
          y: Math.max(
            0,
            Math.round(region.bbox.y + (region.bbox.height - extracted.style.fontSize) * 0.35),
          ),
          width: Math.max(region.bbox.width + 24, 60),
          style: {
            ...extracted.style,
            rotation: region.style.rotation,
          },
        };

        updateRegion(region.id, updatedRegion, true);
        selectRegion(region.id);
        canvasHandleRef.current?.ensureRegionVisibleAboveBottomBar(updatedRegion);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : '背景擦除失败');
      } finally {
        setInpaintingRegionId(null);
      }
    },
    [setInpaintingRegionId, updateRegion, selectRegion, pushToast],
  );

  // Create a manually drawn marquee box (works for artistic text or missed lines)
  const handleCreateManualBox = useCallback(
    async (bbox: BBox) => {
      const canvas = sourceCanvasRef.current;
      if (!canvas) return;
      const settings = useEditorStore.getState().settings;
      const id = `manual-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

      const extracted = extractTextStyleFromRegion(canvas, bbox, '', 0);

      setInpaintingRegionId(id);
      try {
        const inpaintRes = await performInpaint({
          sourceCanvas: canvas,
          bbox,
          padding: settings.inpaintPadding,
          mode: settings.inpaintMode,
          settings,
        });

        if (inpaintRes.fallbackNotice) {
          pushToast('warning', inpaintRes.fallbackNotice);
        }

        const placeholder = '点击输入新文字';
        const newRegion: TextRegion = {
          id,
          source: 'manual',
          bbox,
          originalText: '',
          confidence: 100,
          status: 'editing',
          inpaintPatch: inpaintRes.patch,
          inpaintPadding: settings.inpaintPadding,
          sampledBgColor: extracted.bgColor,
          sampledFgColor: extracted.fgColor,
          text: placeholder,
          x: bbox.x,
          y: Math.max(0, Math.round(bbox.y + (bbox.height - extracted.style.fontSize) * 0.3)),
          width: Math.max(bbox.width + 20, 80),
          style: extracted.style,
        };

        addRegion(newRegion, true);
        setToolMode('select');
        canvasHandleRef.current?.ensureRegionVisibleAboveBottomBar(newRegion);

        // Background targeted OCR on the manual box crop so user gets original text automatically
        recognizeManualCrop(canvas, bbox, settings.ocrLanguage).then((recognized) => {
          if (!recognized) return;
          const latest = useEditorStore.getState().regions.find((r) => r.id === id);
          if (latest && latest.text === placeholder) {
            useEditorStore.getState().updateRegion(
              id,
              { text: recognized, originalText: recognized },
              false,
            );
          }
        });
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : '手动框选擦除失败');
      } finally {
        setInpaintingRegionId(null);
      }
    },
    [addRegion, setToolMode, setInpaintingRegionId, pushToast],
  );

  // Re-run background erasure with a new algorithm or padding for an active region
  const handleReInpaint = useCallback(
    async (regionId: string, mode: InpaintAlgorithm, padding: number) => {
      const canvas = sourceCanvasRef.current;
      const target = useEditorStore.getState().regions.find((r) => r.id === regionId);
      if (!canvas || !target) return;

      const settings = useEditorStore.getState().settings;
      setInpaintingRegionId(regionId);
      try {
        const res = await performInpaint({
          sourceCanvas: canvas,
          bbox: target.bbox,
          padding,
          mode,
          settings,
        });
        if (res.fallbackNotice) {
          pushToast('warning', res.fallbackNotice);
        }
        updateRegion(
          regionId,
          {
            inpaintPatch: res.patch,
            inpaintModeOverride: mode,
            inpaintPadding: padding,
          },
          true,
        );
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : '重新修补背景失败');
      } finally {
        setInpaintingRegionId(null);
      }
    },
    [setInpaintingRegionId, updateRegion, pushToast],
  );

  // Eyedropper pixel color sampling
  const handleSampleEyedropper = useCallback(
    (imgX: number, imgY: number) => {
      const canvas = sourceCanvasRef.current;
      const currentSelectedId = useEditorStore.getState().selectedRegionId;
      if (!canvas || !currentSelectedId) return;
      const hex = samplePixelHex(canvas, imgX, imgY);
      updateRegionStyle(currentSelectedId, { fill: hex }, true);
      setToolMode('select');
      pushToast('success', `已吸取颜色 ${hex}`);
    },
    [updateRegionStyle, setToolMode, pushToast],
  );

  const handleSelectRegionFromList = useCallback(
    (item: TextRegion) => {
      if (item.status === 'detected') {
        void handleActivateDetectedRegion(item);
      } else {
        selectRegion(item.id);
        canvasHandleRef.current?.ensureRegionVisibleAboveBottomBar(item);
      }
    },
    [handleActivateDetectedRegion, selectRegion],
  );

  const handleFitView = useCallback(() => {
    canvasHandleRef.current?.fitToScreen();
  }, []);

  const handleFocusTextInput = useCallback(() => {
    setTimeout(() => {
      textInputRef.current?.focus();
      textInputRef.current?.select();
    }, 40);
  }, []);

  // Desktop keyboard shortcuts & Ctrl+V clipboard image paste
  useKeyboardShortcuts({
    onPasteImageFile: handleSelectFile,
    onFitView: handleFitView,
  });

  // Global window drag & drop for Windows desktop
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDragOver(true);
    }
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragOver(false);
    }
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleSelectFile(file);
    }
  };

  return (
    <div
      className="h-full w-full flex flex-col bg-surface-950 text-slate-100 overflow-hidden select-none"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <TopBar
        canInstallPwa={canInstall}
        isOnline={isOnline}
        onInstallPwa={() => void promptInstall()}
        onSelectFile={handleSelectFile}
        onRunOcr={handleRunOcr}
      />

      <main className="relative flex-1 flex min-h-0 overflow-hidden">
        {!image || !sourceImage ? (
          <EmptyWorkspace
            onSelectFile={handleSelectFile}
            onLoadSample={handleLoadSample}
          />
        ) : (
          <>
            <DesktopToolRail
              onFitView={handleFitView}
              onZoomIn={() => canvasHandleRef.current?.zoomIn()}
              onZoomOut={() => canvasHandleRef.current?.zoomOut()}
            />

            <EditorCanvas
              ref={canvasHandleRef}
              sourceImage={sourceImage}
              isMobile={isMobile}
              onActivateDetectedRegion={handleActivateDetectedRegion}
              onCreateManualBox={handleCreateManualBox}
              onSampleEyedropper={handleSampleEyedropper}
              onFocusTextInput={handleFocusTextInput}
            />

            <FloatingTextToolbar
              region={selectedRegion}
              textInputRef={textInputRef}
              onReInpaint={handleReInpaint}
              onSelectRegionFromList={handleSelectRegionFromList}
            />

            {(!selectedRegion || selectedRegion.status !== 'editing') && (
              <MobileQuickBar onFitView={handleFitView} />
            )}
          </>
        )}
      </main>

      {/* Modals & Toasts */}
      <SettingsModal />
      <ExportModal sourceImage={sourceImage} />
      <StatusToast />

      {/* Full-window Drag & Drop Overlay */}
      {isDragOver && (
        <div className="fixed inset-0 z-50 bg-brand-950/80 backdrop-blur-md border-4 border-dashed border-brand-400 flex flex-col items-center justify-center gap-3 pointer-events-none">
          <div className="h-16 w-16 rounded-2xl bg-brand-600/30 border border-brand-400/60 flex items-center justify-center">
            <UploadCloud className="h-9 w-9 text-brand-300" />
          </div>
          <div className="text-xl font-bold text-white">松手即可导入图片到 MagicText</div>
          <div className="text-sm text-brand-200">支持 PNG / JPG / WebP，保留原分辨率</div>
        </div>
      )}
    </div>
  );
}
