import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Image as KonvaImage, Layer, Rect, Stage, Text as KonvaText } from 'react-konva';
import type Konva from 'konva';
import type { BBox, TextRegion } from '../../types/editor';
import { useEditorStore } from '../../store/useEditorStore';
import { computeFitViewport, useCanvasGestures } from '../../hooks/useCanvasGestures';
import { PatchImageNode } from './PatchImageNode';
import { EditableTextNode } from './EditableTextNode';
import { OcrBoxLayer } from './OcrBoxLayer';

export interface EditorCanvasHandle {
  fitToScreen: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  ensureRegionVisibleAboveBottomBar: (region: TextRegion) => void;
}

interface EditorCanvasProps {
  sourceImage: HTMLImageElement;
  isMobile: boolean;
  onActivateDetectedRegion: (region: TextRegion) => void;
  onCreateManualBox: (bbox: BBox) => void;
  onSampleEyedropper: (imgX: number, imgY: number) => void;
  onFocusTextInput: () => void;
}

export const EditorCanvas = React.forwardRef<EditorCanvasHandle, EditorCanvasProps>(
  (
    {
      sourceImage,
      isMobile,
      onActivateDetectedRegion,
      onCreateManualBox,
      onSampleEyedropper,
      onFocusTextInput,
    },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const stageRef = useRef<Konva.Stage | null>(null);

    const [stageSize, setStageSize] = useState({ width: 800, height: 600 });
    const [draftBox, setDraftBox] = useState<BBox | null>(null);
    const drawStartRef = useRef<{ x: number; y: number } | null>(null);

    const image = useEditorStore((s) => s.image);
    const regions = useEditorStore((s) => s.regions);
    const selectedRegionId = useEditorStore((s) => s.selectedRegionId);
    const toolMode = useEditorStore((s) => s.toolMode);
    const viewport = useEditorStore((s) => s.viewport);
    const isComparingOriginal = useEditorStore((s) => s.isComparingOriginal);
    const showOcrBoxes = useEditorStore((s) => s.settings.showOcrBoxes);
    const fontRevision = useEditorStore((s) => s.fontRevision);

    const setViewport = useEditorStore((s) => s.setViewport);
    const selectRegion = useEditorStore((s) => s.selectRegion);
    const updateRegion = useEditorStore((s) => s.updateRegion);

    const { isPinchingRef, handleWheel, handleTouchMovePinch, resetPinch, zoomByFactor } =
      useCanvasGestures({
        viewport,
        setViewport,
        stageRef,
      });

    // Track container resize cleanly
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const updateSize = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setStageSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
        }
      };
      updateSize();
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    const fitToScreen = useCallback(() => {
      if (!image) return;
      const el = containerRef.current;
      const w = el?.clientWidth || stageSize.width;
      const h = el?.clientHeight || stageSize.height;
      const vp = computeFitViewport(w, h, image.width, image.height, isMobile);
      setViewport(vp);
    }, [image, stageSize.width, stageSize.height, isMobile, setViewport]);

    // Auto fit whenever a new image is loaded
    const fittedImageIdRef = useRef<string | null>(null);
    useEffect(() => {
      if (image && stageSize.width > 0 && stageSize.height > 0 && fittedImageIdRef.current !== image.id) {
        fittedImageIdRef.current = image.id;
        const vp = computeFitViewport(
          stageSize.width,
          stageSize.height,
          image.width,
          image.height,
          isMobile,
        );
        setViewport(vp);
      }
    }, [image, stageSize.width, stageSize.height, isMobile, setViewport]);

    const ensureRegionVisibleAboveBottomBar = useCallback(
      (region: TextRegion) => {
        if (!isMobile) return;
        const currentVp = useEditorStore.getState().viewport;
        const bottomToolbarReserve = 248;
        const safeBottomY = stageSize.height - bottomToolbarReserve;
        const regionScreenBottom = currentVp.y + (region.y + region.bbox.height) * currentVp.scale;
        const regionScreenTop = currentVp.y + region.y * currentVp.scale;

        if (regionScreenBottom > safeBottomY) {
          const shift = regionScreenBottom - safeBottomY + 24;
          setViewport({
            ...currentVp,
            y: currentVp.y - shift,
          });
        } else if (regionScreenTop < 24) {
          setViewport({
            ...currentVp,
            y: currentVp.y + (24 - regionScreenTop),
          });
        }
      },
      [isMobile, stageSize.height, setViewport],
    );

    useImperativeHandle(
      ref,
      () => ({
        fitToScreen,
        zoomIn: () => zoomByFactor(1.25, stageSize.width, stageSize.height),
        zoomOut: () => zoomByFactor(0.8, stageSize.width, stageSize.height),
        ensureRegionVisibleAboveBottomBar,
      }),
      [fitToScreen, zoomByFactor, stageSize.width, stageSize.height, ensureRegionVisibleAboveBottomBar],
    );

    const screenToImageCoords = useCallback(
      (stage: Konva.Stage) => {
        const pointer = stage.getPointerPosition();
        if (!pointer || !image) return null;
        const ix = (pointer.x - viewport.x) / viewport.scale;
        const iy = (pointer.y - viewport.y) / viewport.scale;
        return {
          x: Math.max(0, Math.min(image.width, ix)),
          y: Math.max(0, Math.min(image.height, iy)),
        };
      },
      [viewport, image],
    );

    const handlePointerDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      // Ignore 2-finger pinch starts
      if ('touches' in e.evt && e.evt.touches.length > 1) {
        drawStartRef.current = null;
        setDraftBox(null);
        return;
      }

      const stage = stageRef.current;
      if (!stage) return;

      if (toolMode === 'eyedropper') {
        const pt = screenToImageCoords(stage);
        if (pt) onSampleEyedropper(pt.x, pt.y);
        return;
      }

      if (toolMode === 'manual_box') {
        const pt = screenToImageCoords(stage);
        if (pt) {
          drawStartRef.current = pt;
          setDraftBox({ x: pt.x, y: pt.y, width: 1, height: 1 });
        }
        return;
      }

      // Deselect if clicking empty stage or base image background
      const clickedTarget = e.target;
      if (clickedTarget === stage || clickedTarget.name() === 'base-source-image') {
        selectRegion(null);
      }
    };

    const handlePointerMove = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      if ('touches' in e.evt) {
        if (handleTouchMovePinch(e as Konva.KonvaEventObject<TouchEvent>)) {
          drawStartRef.current = null;
          setDraftBox(null);
          return;
        }
      }

      if (toolMode === 'manual_box' && drawStartRef.current) {
        const stage = stageRef.current;
        if (!stage) return;
        const pt = screenToImageCoords(stage);
        if (!pt) return;
        const sx = drawStartRef.current.x;
        const sy = drawStartRef.current.y;
        setDraftBox({
          x: Math.min(sx, pt.x),
          y: Math.min(sy, pt.y),
          width: Math.abs(pt.x - sx),
          height: Math.abs(pt.y - sy),
        });
      }
    };

    const handlePointerUp = () => {
      if (isPinchingRef.current) {
        resetPinch();
        return;
      }
      if (toolMode === 'manual_box' && drawStartRef.current && draftBox) {
        const finished = { ...draftBox };
        drawStartRef.current = null;
        setDraftBox(null);
        if (finished.width >= 14 && finished.height >= 10) {
          onCreateManualBox({
            x: Math.round(finished.x),
            y: Math.round(finished.y),
            width: Math.round(finished.width),
            height: Math.round(finished.height),
          });
        }
      }
    };

    const editingRegions = regions.filter((r) => r.status === 'editing');
    const stageDraggable =
      (toolMode === 'pan' || (toolMode === 'select' && !selectedRegionId)) && !isPinchingRef.current;

    const cursorClass =
      toolMode === 'pan'
        ? 'cursor-grab active:cursor-grabbing'
        : toolMode === 'manual_box' || toolMode === 'eyedropper'
          ? 'cursor-crosshair'
          : 'cursor-default';

    const invScale = 1 / Math.max(0.25, viewport.scale);

    return (
      <div
        ref={containerRef}
        className={`relative flex-1 overflow-hidden canvas-grid-bg canvas-touch-lock ${cursorClass}`}
      >
        <Stage
          ref={stageRef}
          width={stageSize.width}
          height={stageSize.height}
          x={viewport.x}
          y={viewport.y}
          scaleX={viewport.scale}
          scaleY={viewport.scale}
          draggable={stageDraggable}
          onDragEnd={(e) => {
            if (e.target === stageRef.current) {
              setViewport({
                ...viewport,
                x: e.target.x(),
                y: e.target.y(),
              });
            }
          }}
          onWheel={handleWheel}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onTouchStart={handlePointerDown}
          onTouchMove={handlePointerMove}
          onTouchEnd={handlePointerUp}
        >
          {/* Layer 1: Original Full-Res Image + Non-Destructive Inpaint Patches */}
          <Layer>
            <KonvaImage
              name="base-source-image"
              image={sourceImage}
              x={0}
              y={0}
              width={sourceImage.naturalWidth}
              height={sourceImage.naturalHeight}
              shadowColor="rgba(0,0,0,0.45)"
              shadowBlur={24}
            />

            {!isComparingOriginal &&
              editingRegions.map((region) =>
                region.inpaintPatch ? (
                  <PatchImageNode key={`${region.id}-${region.inpaintPatch.dataUrl.slice(-16)}`} patch={region.inpaintPatch} />
                ) : null,
              )}
          </Layer>

          {/* Layer 2: Editable WYSIWYG Text Nodes */}
          <Layer visible={!isComparingOriginal}>
            {editingRegions.map((region) => (
              <EditableTextNode
                key={region.id}
                region={region}
                isSelected={selectedRegionId === region.id}
                isInteractive={toolMode === 'select'}
                isMobile={isMobile}
                fontRevision={fontRevision}
                onSelect={() => {
                  selectRegion(region.id);
                  ensureRegionVisibleAboveBottomBar(region);
                }}
                onDoubleClickText={onFocusTextInput}
                onChangeGeometry={({ x, y, width, rotation, fontSize }) => {
                  updateRegion(
                    region.id,
                    (r) => ({
                      ...r,
                      x,
                      y,
                      width,
                      style: {
                        ...r.style,
                        rotation,
                        ...(fontSize !== undefined ? { fontSize } : {}),
                      },
                    }),
                    true,
                  );
                }}
              />
            ))}
          </Layer>

          {/* Layer 3: Interactive OCR Bounding Boxes & Manual Marquee Preview */}
          <Layer visible={!isComparingOriginal}>
            <OcrBoxLayer
              regions={regions}
              selectedRegionId={selectedRegionId}
              stageScale={viewport.scale}
              showDetectedBoxes={showOcrBoxes}
              isInteractive={toolMode === 'select'}
              onClickDetectedRegion={onActivateDetectedRegion}
            />

            {draftBox && (
              <>
                <Rect
                  x={draftBox.x}
                  y={draftBox.y}
                  width={draftBox.width}
                  height={draftBox.height}
                  fill="rgba(34, 211, 238, 0.18)"
                  stroke="#22d3ee"
                  strokeWidth={2 * invScale}
                  dash={[6 * invScale, 4 * invScale]}
                  listening={false}
                />
                <KonvaText
                  x={draftBox.x}
                  y={Math.max(0, draftBox.y - 22 * invScale)}
                  text={`${Math.round(draftBox.width)} × ${Math.round(draftBox.height)} px`}
                  fontSize={12 * invScale}
                  fill="#67e8f9"
                  fontStyle="bold"
                  listening={false}
                />
              </>
            )}
          </Layer>
        </Stage>

        {/* Subtle Contextual Mode Banner */}
        {toolMode === 'manual_box' && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-cyan-950/90 border border-cyan-500/50 text-cyan-200 text-xs font-medium shadow-lg backdrop-blur-md">
            手动框选模式：拖动框选任意文字区域即可擦除并编辑
          </div>
        )}

        {toolMode === 'eyedropper' && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-amber-950/90 border border-amber-500/50 text-amber-200 text-xs font-medium shadow-lg backdrop-blur-md">
            吸管取色模式：点击图片任意像素即可吸取文字颜色
          </div>
        )}

        {isComparingOriginal && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-emerald-950/90 border border-emerald-500/50 text-emerald-200 text-xs font-semibold shadow-lg backdrop-blur-md">
            正在预览原图（松手恢复编辑效果）
          </div>
        )}
      </div>
    );
  },
);

EditorCanvas.displayName = 'EditorCanvas';
