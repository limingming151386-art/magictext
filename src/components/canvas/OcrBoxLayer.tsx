import React, { useState } from 'react';
import { Group, Rect, Text as KonvaText } from 'react-konva';
import type { TextRegion } from '../../types/editor';

interface OcrBoxLayerProps {
  regions: TextRegion[];
  selectedRegionId: string | null;
  stageScale: number;
  showDetectedBoxes: boolean;
  isInteractive: boolean;
  onClickDetectedRegion: (region: TextRegion) => void;
}

export const OcrBoxLayer: React.FC<OcrBoxLayerProps> = ({
  regions,
  selectedRegionId,
  stageScale,
  showDetectedBoxes,
  isInteractive,
  onClickDetectedRegion,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (!showDetectedBoxes) return null;

  // Keep stroke thickness visually consistent across zoom levels
  const invScale = 1 / Math.max(0.25, stageScale);
  const strokeW = Math.min(4, Math.max(1.2, 2 * invScale));

  const detectedRegions = regions.filter((r) => r.status === 'detected');

  return (
    <>
      {detectedRegions.map((region) => {
        const isHovered = hoveredId === region.id;
        const isSelected = selectedRegionId === region.id;
        return (
          <Group
            key={region.id}
            listening={isInteractive}
            onMouseEnter={(e) => {
              setHoveredId(region.id);
              const container = e.target.getStage()?.container();
              if (container) container.style.cursor = 'pointer';
            }}
            onMouseLeave={(e) => {
              setHoveredId((prev) => (prev === region.id ? null : prev));
              const container = e.target.getStage()?.container();
              if (container) container.style.cursor = 'default';
            }}
            onClick={(e) => {
              e.cancelBubble = true;
              onClickDetectedRegion(region);
            }}
            onTap={(e) => {
              e.cancelBubble = true;
              onClickDetectedRegion(region);
            }}
          >
            <Rect
              x={region.bbox.x}
              y={region.bbox.y}
              width={region.bbox.width}
              height={region.bbox.height}
              fill={
                isHovered || isSelected
                  ? 'rgba(59, 130, 246, 0.24)'
                  : 'rgba(56, 189, 248, 0.12)'
              }
              stroke={isHovered || isSelected ? '#3b82f6' : '#38bdf8'}
              strokeWidth={strokeW}
              dash={[6 * invScale, 4 * invScale]}
              cornerRadius={4 * invScale}
            />
            {isHovered && (
              <Group x={region.bbox.x} y={Math.max(0, region.bbox.y - 24 * invScale)}>
                <Rect
                  width={Math.min(260 * invScale, Math.max(96 * invScale, region.bbox.width))}
                  height={22 * invScale}
                  fill="rgba(15, 23, 42, 0.9)"
                  cornerRadius={4 * invScale}
                />
                <KonvaText
                  text="点击擦除并修改"
                  x={6 * invScale}
                  y={4 * invScale}
                  fontSize={12 * invScale}
                  fill="#93c5fd"
                  fontFamily="sans-serif"
                  listening={false}
                />
              </Group>
            )}
          </Group>
        );
      })}
    </>
  );
};
