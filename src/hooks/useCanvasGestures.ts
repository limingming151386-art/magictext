import { useCallback, useRef } from 'react';
import type Konva from 'konva';
import type { StageViewport } from '../types/editor';

export const MIN_SCALE = 0.08;
export const MAX_SCALE = 8;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeFitViewport(
  containerW: number,
  containerH: number,
  imgW: number,
  imgH: number,
  isMobile: boolean,
): StageViewport {
  if (containerW <= 0 || containerH <= 0 || imgW <= 0 || imgH <= 0) {
    return { x: 0, y: 0, scale: 1 };
  }
  const padX = isMobile ? 16 : 44;
  const padY = isMobile ? 20 : 44;
  const availW = Math.max(40, containerW - padX * 2);
  const availH = Math.max(40, containerH - padY * 2);
  const scale = clamp(Math.min(availW / imgW, availH / imgH), MIN_SCALE, 2);
  const x = (containerW - imgW * scale) / 2;
  const y = (containerH - imgH * scale) / 2;
  return { x, y, scale };
}

interface UseCanvasGesturesArgs {
  viewport: StageViewport;
  setViewport: (vp: StageViewport) => void;
  stageRef: React.RefObject<Konva.Stage | null>;
}

export function useCanvasGestures({
  viewport,
  setViewport,
  stageRef,
}: UseCanvasGesturesArgs) {
  const lastDistRef = useRef<number | null>(null);
  const lastCenterRef = useRef<{ x: number; y: number } | null>(null);
  const isPinchingRef = useRef(false);

  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;

      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      const oldScale = viewport.scale;
      // Trackpad pinch emits ctrlKey + small deltaY; mouse wheel uses standard step
      const scaleBy = e.evt.ctrlKey ? 1.045 : 1.1;
      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const nextScale = clamp(
        direction > 0 ? oldScale * scaleBy : oldScale / scaleBy,
        MIN_SCALE,
        MAX_SCALE,
      );

      const mousePointTo = {
        x: (pointer.x - viewport.x) / oldScale,
        y: (pointer.y - viewport.y) / oldScale,
      };

      setViewport({
        scale: nextScale,
        x: pointer.x - mousePointTo.x * nextScale,
        y: pointer.y - mousePointTo.y * nextScale,
      });
    },
    [viewport, setViewport, stageRef],
  );

  const handleTouchMovePinch = useCallback(
    (e: Konva.KonvaEventObject<TouchEvent>): boolean => {
      const touches = e.evt.touches;
      if (touches.length !== 2) return false;

      e.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return true;

      if (stage.isDragging()) {
        stage.stopDrag();
      }
      isPinchingRef.current = true;

      const rect = stage.container().getBoundingClientRect();
      const p1 = { x: touches[0].clientX - rect.left, y: touches[0].clientY - rect.top };
      const p2 = { x: touches[1].clientX - rect.left, y: touches[1].clientY - rect.top };

      const center = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);

      if (lastDistRef.current === null || lastCenterRef.current === null) {
        lastDistRef.current = dist;
        lastCenterRef.current = center;
        return true;
      }

      const oldScale = viewport.scale;
      const factor = lastDistRef.current > 0 ? dist / lastDistRef.current : 1;
      const nextScale = clamp(oldScale * factor, MIN_SCALE, MAX_SCALE);

      const pointTo = {
        x: (lastCenterRef.current.x - viewport.x) / oldScale,
        y: (lastCenterRef.current.y - viewport.y) / oldScale,
      };

      setViewport({
        scale: nextScale,
        x: center.x - pointTo.x * nextScale,
        y: center.y - pointTo.y * nextScale,
      });

      lastDistRef.current = dist;
      lastCenterRef.current = center;
      return true;
    },
    [viewport, setViewport, stageRef],
  );

  const resetPinch = useCallback(() => {
    lastDistRef.current = null;
    lastCenterRef.current = null;
    isPinchingRef.current = false;
  }, []);

  const zoomByFactor = useCallback(
    (factor: number, containerW: number, containerH: number) => {
      const cx = containerW / 2;
      const cy = containerH / 2;
      const oldScale = viewport.scale;
      const nextScale = clamp(oldScale * factor, MIN_SCALE, MAX_SCALE);
      const pointTo = {
        x: (cx - viewport.x) / oldScale,
        y: (cy - viewport.y) / oldScale,
      };
      setViewport({
        scale: nextScale,
        x: cx - pointTo.x * nextScale,
        y: cy - pointTo.y * nextScale,
      });
    },
    [viewport, setViewport],
  );

  return {
    isPinchingRef,
    handleWheel,
    handleTouchMovePinch,
    resetPinch,
    zoomByFactor,
  };
}
