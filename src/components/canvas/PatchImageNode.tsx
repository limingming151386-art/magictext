import React, { useEffect, useState } from 'react';
import { Image as KonvaImage } from 'react-konva';
import type { InpaintPatch } from '../../types/editor';

interface PatchImageNodeProps {
  patch: InpaintPatch;
}

export const PatchImageNode: React.FC<PatchImageNodeProps> = ({ patch }) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let active = true;
    const el = new Image();
    el.onload = () => {
      if (active) setImg(el);
    };
    el.src = patch.dataUrl;
    return () => {
      active = false;
    };
  }, [patch.dataUrl]);

  if (!img) return null;

  return (
    <KonvaImage
      image={img}
      x={patch.x}
      y={patch.y}
      width={patch.width}
      height={patch.height}
      listening={false}
    />
  );
};
