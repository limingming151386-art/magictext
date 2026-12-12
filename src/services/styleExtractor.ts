import type { BBox, TextStyle } from '../types/editor';
import { BUILTIN_FONTS } from './fontManager';

export interface ExtractedStyleResult {
  style: TextStyle;
  bgColor: string;
  fgColor: string;
  borderStdDev: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function perceptualDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db);
}

/**
 * Sample an exact (or 3x3 averaged) pixel color from the source canvas in image coordinates.
 */
export function samplePixelHex(canvas: HTMLCanvasElement, imgX: number, imgY: number): string {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '#ffffff';
  const x = clamp(Math.round(imgX), 0, canvas.width - 1);
  const y = clamp(Math.round(imgY), 0, canvas.height - 1);
  const data = ctx.getImageData(x, y, 1, 1).data;
  return rgbToHex(data[0], data[1], data[2]);
}

/**
 * Automatically extract text color, background color, font size, weight, and
 * background texture variance from a bounding box on the original image canvas.
 */
export function extractTextStyleFromRegion(
  canvas: HTMLCanvasElement,
  bbox: BBox,
  textHint = '',
  angleHint = 0,
): ExtractedStyleResult {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const imgW = canvas.width;
  const imgH = canvas.height;

  const x0 = clamp(Math.floor(bbox.x), 0, imgW - 1);
  const y0 = clamp(Math.floor(bbox.y), 0, imgH - 1);
  const x1 = clamp(Math.ceil(bbox.x + bbox.width), x0 + 1, imgW);
  const y1 = clamp(Math.ceil(bbox.y + bbox.height), y0 + 1, imgH);

  // 1. Sample 4px outer ring around bbox to estimate clean background RGB & variance
  const ring = 4;
  const sx0 = clamp(x0 - ring, 0, imgW - 1);
  const sy0 = clamp(y0 - ring, 0, imgH - 1);
  const sx1 = clamp(x1 + ring, sx0 + 1, imgW);
  const sy1 = clamp(y1 + ring, sy0 + 1, imgH);
  const sw = sx1 - sx0;
  const sh = sy1 - sy0;

  const patchData = ctx.getImageData(sx0, sy0, sw, sh).data;

  const bgRs: number[] = [];
  const bgGs: number[] = [];
  const bgBs: number[] = [];

  for (let py = 0; py < sh; py++) {
    const absY = sy0 + py;
    const isRowOutside = absY < y0 || absY >= y1;
    for (let px = 0; px < sw; px++) {
      const absX = sx0 + px;
      if (isRowOutside || absX < x0 || absX >= x1) {
        const idx = (py * sw + px) * 4;
        bgRs.push(patchData[idx]);
        bgGs.push(patchData[idx + 1]);
        bgBs.push(patchData[idx + 2]);
      }
    }
  }

  const bgR = bgRs.length ? median(bgRs) : 255;
  const bgG = bgGs.length ? median(bgGs) : 255;
  const bgB = bgBs.length ? median(bgBs) : 255;
  const bgColor = rgbToHex(bgR, bgG, bgB);

  // Measure border color standard deviation (texture complexity metric)
  let varSum = 0;
  for (let i = 0; i < bgRs.length; i++) {
    const dr = bgRs[i] - bgR;
    const dg = bgGs[i] - bgG;
    const db = bgBs[i] - bgB;
    varSum += (dr * dr + dg * dg + db * db) / 3;
  }
  const borderStdDev = bgRs.length ? Math.sqrt(varSum / bgRs.length) : 0;

  // 2. Scan interior pixels for high-contrast foreground ink strokes
  const bw = Math.max(1, x1 - x0);
  const bh = Math.max(1, y1 - y0);
  const candidates: Array<{ dist: number; r: number; g: number; b: number }> = [];
  const rowInkCounts = new Uint32Array(bh);

  // Downsample step for very large boxes to stay blazing fast on Android
  const step = bw * bh > 90000 ? 2 : 1;

  for (let ly = 0; ly < bh; ly += step) {
    const py = y0 - sy0 + ly;
    for (let lx = 0; lx < bw; lx += step) {
      const px = x0 - sx0 + lx;
      const idx = (py * sw + px) * 4;
      const r = patchData[idx];
      const g = patchData[idx + 1];
      const b = patchData[idx + 2];
      const dist = perceptualDist(r, g, b, bgR, bgG, bgB);
      if (dist > 45) {
        candidates.push({ dist, r, g, b });
        rowInkCounts[ly] += step;
      }
    }
  }

  let fgColor: string;
  if (candidates.length >= 6) {
    candidates.sort((a, b) => b.dist - a.dist);
    // Use top 22% most contrasting pixels (stroke cores, avoiding anti-alias halo)
    const topCount = Math.max(4, Math.floor(candidates.length * 0.22));
    const top = candidates.slice(0, topCount);
    const fgR = median(top.map((p) => p.r));
    const fgG = median(top.map((p) => p.g));
    const fgB = median(top.map((p) => p.b));
    fgColor = rgbToHex(fgR, fgG, fgB);
  } else {
    // Fallback high-contrast color based on background perceived luminance
    const luma = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
    fgColor = luma > 140 ? '#111827' : '#ffffff';
  }

  // 3. Estimate glyph cap-height & font weight from vertical ink projection
  const minRowThreshold = Math.max(1, bw * 0.015);
  let inkTop = -1;
  let inkBottom = -1;
  let totalInkPixels = 0;

  for (let ly = 0; ly < bh; ly += step) {
    if (rowInkCounts[ly] >= minRowThreshold) {
      if (inkTop === -1) inkTop = ly;
      inkBottom = ly;
      totalInkPixels += rowInkCounts[ly];
    }
  }

  const inkHeight = inkTop !== -1 && inkBottom > inkTop ? inkBottom - inkTop + step : bh * 0.78;
  const hasCjk = /[\u4e00-\u9fff]/.test(textHint);
  const scaleFactor = hasCjk ? 1.06 : 1.18;
  const estimatedFontSize = clamp(Math.round(inkHeight * scaleFactor), 14, 240);

  // Stroke density inside tight ink area -> estimate Bold vs Regular
  const tightArea = Math.max(1, bw * Math.max(1, inkHeight));
  const inkDensity = (totalInkPixels * step) / tightArea;
  const estimatedWeight: 'normal' | 'bold' = inkDensity > 0.27 ? 'bold' : 'normal';

  const style: TextStyle = {
    fontFamily: BUILTIN_FONTS[0].family,
    fontSize: estimatedFontSize,
    fill: fgColor,
    fontWeight: estimatedWeight,
    fontStyle: 'normal',
    align: 'left',
    rotation: Math.round(angleHint * 10) / 10,
    letterSpacing: 0,
    lineHeight: 1.2,
    opacity: 1,
    strokeColor: '#000000',
    strokeWidth: 0,
  };

  return {
    style,
    bgColor,
    fgColor,
    borderStdDev,
  };
}
