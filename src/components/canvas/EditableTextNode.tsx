import React, { useEffect, useRef } from 'react';
import { Text as KonvaText, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { TextRegion } from '../../types/editor';

interface EditableTextNodeProps {
  region: TextRegion;
  isSelected: boolean;
  isInteractive: boolean;
  isMobile: boolean;
  fontRevision: number;
  onSelect: () => void;
  onChangeGeometry: (patch: {
    x: number;
    y: number;
    width: number;
    rotation: number;
    fontSize?: number;
  }) => void;
  onDoubleClickText: () => void;
}

export const EditableTextNode: React.FC<EditableTextNodeProps> = ({
  region,
  isSelected,
  isInteractive,
  isMobile,
  fontRevision,
  onSelect,
  onChangeGeometry,
  onDoubleClickText,
}) => {
  const textRef = useRef<Konva.Text | null>(null);
  const trRef = useRef<Konva.Transformer | null>(null);

  useEffect(() => {
    if (isSelected && trRef.current && textRef.current) {
      trRef.current.nodes([textRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, region.text, region.style, region.width, fontRevision]);

  // Force redraw when custom fonts finish loading
  useEffect(() => {
    textRef.current?.getLayer()?.batchDraw();
  }, [fontRevision]);

  const fontStyleStr =
    region.style.fontWeight === 'bold' && region.style.fontStyle === 'italic'
      ? 'italic bold'
      : region.style.fontWeight === 'bold'
        ? 'bold'
        : region.style.fontStyle === 'italic'
          ? 'italic'
          : 'normal';

  return (
    <>
      <KonvaText
        ref={textRef}
        id={`text-node-${region.id}`}
        text={region.text || ' '}
        x={region.x}
        y={region.y}
        width={Math.max(24, region.width)}
        fontFamily={region.style.fontFamily}
        fontSize={region.style.fontSize}
        fontStyle={fontStyleStr}
        fill={region.style.fill}
        align={region.style.align}
        rotation={region.style.rotation}
        letterSpacing={region.style.letterSpacing}
        lineHeight={region.style.lineHeight}
        opacity={region.style.opacity}
        stroke={region.style.strokeWidth > 0 ? region.style.strokeColor : undefined}
        strokeWidth={region.style.strokeWidth > 0 ? region.style.strokeWidth : 0}
        fillAfterStrokeEnabled={true}
        draggable={isInteractive}
        listening={isInteractive}
        onClick={(e) => {
          e.cancelBubble = true;
          onSelect();
        }}
        onTap={(e) => {
          e.cancelBubble = true;
          onSelect();
        }}
        onDblClick={(e) => {
          e.cancelBubble = true;
          onSelect();
          onDoubleClickText();
        }}
        onDblTap={(e) => {
          e.cancelBubble = true;
          onSelect();
          onDoubleClickText();
        }}
        onDragEnd={(e) => {
          onChangeGeometry({
            x: Math.round(e.target.x()),
            y: Math.round(e.target.y()),
            width: Math.max(24, Math.round(region.width)),
            rotation: region.style.rotation,
          });
        }}
        onTransformEnd={() => {
          const node = textRef.current;
          if (!node) return;
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();

          // Reset node scale to 1 and bake into width + fontSize so text stays crisp
          node.scaleX(1);
          node.scaleY(1);

          const nextWidth = Math.max(24, Math.round(node.width() * scaleX));
          const isCornerScale = Math.abs(scaleY - 1) > 0.02;
          const nextFontSize = isCornerScale
            ? Math.max(10, Math.min(320, Math.round(region.style.fontSize * scaleY)))
            : undefined;

          onChangeGeometry({
            x: Math.round(node.x()),
            y: Math.round(node.y()),
            width: nextWidth,
            rotation: Math.round(node.rotation() * 10) / 10,
            fontSize: nextFontSize,
          });
        }}
      />

      {isSelected && isInteractive && (
        <Transformer
          ref={trRef}
          rotateEnabled={true}
          enabledAnchors={[
            'top-left',
            'top-right',
            'bottom-left',
            'bottom-right',
            'middle-left',
            'middle-right',
          ]}
          anchorSize={isMobile ? 20 : 11}
          anchorCornerRadius={isMobile ? 10 : 3}
          anchorStroke="#2563eb"
          anchorFill="#ffffff"
          anchorStrokeWidth={2}
          borderStroke="#3b82f6"
          borderStrokeWidth={1.5}
          borderDash={[6, 4]}
          rotateAnchorOffset={isMobile ? 34 : 24}
          padding={6}
          boundBoxFunc={(oldBox, newBox) => {
            if (newBox.width < 24 || newBox.height < 14) {
              return oldBox;
            }
            return newBox;
          }}
        />
      )}
    </>
  );
};
