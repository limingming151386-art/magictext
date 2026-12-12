import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';
import type { BBox, OcrLanguage } from '../../types/editor';
import type { OcrDetection, OcrProgressCallback } from './types';

let cachedWorker: Worker | null = null;
let cachedLang: string | null = null;
let activeProgressCallback: OcrProgressCallback | null = null;

function mapStatusText(status: string): string {
  switch (status) {
    case 'loading tesseract core':
      return '正在加载本地 OCR 核心引擎...';
    case 'initializing tesseract':
      return '正在初始化 OCR 引擎...';
    case 'loading language traineddata':
      return '正在加载文字语言包（首次需缓存，后续可离线）...';
    case 'initializing api':
      return '正在准备识别环境...';
    case 'recognizing text':
      return '正在智能识别图片中的文字...';
    default:
      return status || '正在处理...';
  }
}

async function getOrCreateWorker(
  lang: OcrLanguage,
  onProgress?: OcrProgressCallback,
): Promise<Worker> {
  activeProgressCallback = onProgress ?? null;

  if (cachedWorker && cachedLang === lang) {
    return cachedWorker;
  }

  if (cachedWorker) {
    try {
      await cachedWorker.terminate();
    } catch {
      // Ignore cleanup errors
    }
    cachedWorker = null;
    cachedLang = null;
  }

  const worker = await createWorker(lang, OEM.LSTM_ONLY, {
    logger: (msg) => {
      if (activeProgressCallback) {
        const pct = Math.round((msg.progress || 0) * 100);
        activeProgressCallback(mapStatusText(msg.status), pct);
      }
    },
  });

  cachedWorker = worker;
  cachedLang = lang;
  return worker;
}

/**
 * Tesseract often adds single spaces between Chinese glyphs in chi_sim+eng mode.
 * Clean those up while preserving spaces inside English words/numbers.
 */
function cleanOcrText(raw: string): string {
  return raw
    .replace(/\r?\n+/g, ' ')
    .replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2')
    .replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function computeLineAngle(baseline?: {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  has_baseline: boolean;
}): number {
  if (!baseline || !baseline.has_baseline) return 0;
  const dx = baseline.x1 - baseline.x0;
  const dy = baseline.y1 - baseline.y0;
  if (Math.abs(dx) < 20) return 0;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  // Snap tiny horizontal OCR jitter to 0°
  if (Math.abs(deg) < 1.5 || Math.abs(deg) > 45) return 0;
  return Math.round(deg * 10) / 10;
}

function buildWorkingCanvas(sourceCanvas: HTMLCanvasElement, maxDim = 1600): {
  canvas: HTMLCanvasElement;
  scale: number;
} {
  const { width, height } = sourceCanvas;
  const longest = Math.max(width, height);
  if (longest <= maxDim) {
    return { canvas: sourceCanvas, scale: 1 };
  }
  const scale = maxDim / longest;
  const scaled = document.createElement('canvas');
  scaled.width = Math.round(width * scale);
  scaled.height = Math.round(height * scale);
  const ctx = scaled.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, 0, 0, scaled.width, scaled.height);
  return { canvas: scaled, scale };
}

/**
 * Check if boxes significantly overlap to prevent duplicate detections.
 */
function boxIoU(a: BBox, b: BBox): number {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.width, b.x + b.width);
  const y1 = Math.min(a.y + a.height, b.y + b.height);
  const interW = Math.max(0, x1 - x0);
  const interH = Math.max(0, y1 - y0);
  const inter = interW * interH;
  if (inter === 0) return 0;
  const union = a.width * a.height + b.width * b.height - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Run pure frontend local OCR using Tesseract.js inside a Web Worker.
 * Automatically downscales oversized mobile photos for fast recognition
 * and maps line-level bounding boxes back to exact original image coordinates.
 */
export async function runLocalTesseractOcr(
  sourceCanvas: HTMLCanvasElement,
  lang: OcrLanguage,
  onProgress?: OcrProgressCallback,
): Promise<OcrDetection[]> {
  const worker = await getOrCreateWorker(lang, onProgress);
  await worker.setParameters({
    tessedit_pageseg_mode: PSM.SPARSE_TEXT,
    preserve_interword_spaces: '0',
  });

  const { canvas: workCanvas, scale } = buildWorkingCanvas(sourceCanvas, 1600);
  const result = await worker.recognize(workCanvas);
  const lines = result.data.lines || [];

  const detections: OcrDetection[] = [];
  const invScale = 1 / scale;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const cleaned = cleanOcrText(line.text || '');
    if (!cleaned) continue;

    const rawW = (line.bbox.x1 - line.bbox.x0) * invScale;
    const rawH = (line.bbox.y1 - line.bbox.y0) * invScale;

    // Filter tiny noise artifacts and empty low-confidence boxes
    if (rawW < 10 || rawH < 8) continue;
    if ((line.confidence ?? 0) < 28 && cleaned.length <= 2) continue;

    // Slight breathing padding so tight glyph ascenders/descenders are cleanly covered
    const padX = Math.min(6, Math.max(2, Math.round(rawH * 0.08)));
    const padY = Math.min(5, Math.max(2, Math.round(rawH * 0.08)));
    const x = Math.max(0, Math.floor(line.bbox.x0 * invScale - padX));
    const y = Math.max(0, Math.floor(line.bbox.y0 * invScale - padY));
    const x2 = Math.min(sourceCanvas.width, Math.ceil(line.bbox.x1 * invScale + padX));
    const y2 = Math.min(sourceCanvas.height, Math.ceil(line.bbox.y1 * invScale + padY));

    const bbox: BBox = {
      x,
      y,
      width: Math.max(12, x2 - x),
      height: Math.max(10, y2 - y),
    };

    const duplicate = detections.some((d) => boxIoU(d.bbox, bbox) > 0.68);
    if (duplicate) continue;

    detections.push({
      id: `ocr-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      text: cleaned,
      bbox,
      confidence: Math.round(line.confidence ?? 0),
      angle: computeLineAngle(line.baseline),
    });
  }

  return detections;
}

/**
 * Run targeted OCR on a user-drawn manual bounding box crop.
 * Automatically boosts contrast & inverts dark backgrounds for crisp reading.
 */
export async function recognizeManualCrop(
  sourceCanvas: HTMLCanvasElement,
  bbox: BBox,
  lang: OcrLanguage,
): Promise<string> {
  try {
    const worker = await getOrCreateWorker(lang);
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
    });

    const pad = 10;
    const x = Math.max(0, Math.floor(bbox.x - pad));
    const y = Math.max(0, Math.floor(bbox.y - pad));
    const w = Math.min(sourceCanvas.width - x, Math.ceil(bbox.width + pad * 2));
    const h = Math.min(sourceCanvas.height - y, Math.ceil(bbox.height + pad * 2));
    if (w < 8 || h < 8) return '';

    const crop = document.createElement('canvas');
    // Upscale tiny crops so Tesseract reads small labels accurately
    const upscale = h < 48 ? 2 : 1;
    crop.width = w * upscale;
    crop.height = h * upscale;
    const ctx = crop.getContext('2d')!;
    ctx.drawImage(sourceCanvas, x, y, w, h, 0, 0, crop.width, crop.height);

    // Check average border luminance; if dark background, invert crop for higher OCR accuracy
    const sample = ctx.getImageData(0, 0, crop.width, crop.height);
    const d = sample.data;
    let lumaSum = 0;
    const stride = Math.max(1, Math.floor((d.length / 4) / 200));
    let count = 0;
    for (let p = 0; p < d.length; p += stride * 4) {
      lumaSum += 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
      count++;
    }
    if (count > 0 && lumaSum / count < 115) {
      for (let i = 0; i < d.length; i += 4) {
        d[i] = 255 - d[i];
        d[i + 1] = 255 - d[i + 1];
        d[i + 2] = 255 - d[i + 2];
      }
      ctx.putImageData(sample, 0, 0);
    }

    const res = await worker.recognize(crop);
    return cleanOcrText(res.data.text || '');
  } catch {
    return '';
  }
}
