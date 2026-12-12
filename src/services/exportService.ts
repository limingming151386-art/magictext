import Konva from 'konva';
import type { TextRegion } from '../types/editor';
import { loadHtmlImage } from './sampleGenerator';

export interface ExportOptions {
  format: 'png' | 'jpeg';
  quality: number; // 0.6 .. 1.0 (for jpeg)
}

export interface ExportResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  filename: string;
  sizeBytes: number;
}

/**
 * Render the final edited image at exact 1:1 original resolution using a detached
 * offscreen Konva.Stage so text wrapping, kerning, rotation, stroke, and patches
 * match the interactive WYSIWYG canvas pixel-for-pixel with zero UI overlays.
 */
export async function renderLosslessExport(
  sourceImage: HTMLImageElement,
  regions: TextRegion[],
  originalName: string,
  options: ExportOptions,
): Promise<ExportResult> {
  const width = sourceImage.naturalWidth;
  const height = sourceImage.naturalHeight;

  // Ensure all custom web/local fonts are loaded before offscreen rasterization
  if (document.fonts) {
    await document.fonts.ready;
  }

  const editingRegions = regions.filter((r) => r.status === 'editing');

  // Preload all inpaint patch images concurrently
  const patchImages = await Promise.all(
    editingRegions.map(async (region) => {
      if (!region.inpaintPatch) return null;
      try {
        const img = await loadHtmlImage(region.inpaintPatch.dataUrl);
        return { region, img };
      } catch {
        return null;
      }
    }),
  );

  // Create detached hidden container for offscreen Konva Stage
  const hostDiv = document.createElement('div');
  hostDiv.style.position = 'fixed';
  hostDiv.style.left = '-99999px';
  hostDiv.style.top = '-99999px';
  hostDiv.style.width = `${width}px`;
  hostDiv.style.height = `${height}px`;
  hostDiv.style.pointerEvents = 'none';
  document.body.appendChild(hostDiv);

  const stage = new Konva.Stage({
    container: hostDiv,
    width,
    height,
  });

  try {
    const baseLayer = new Konva.Layer();
    // For JPEG, paint an opaque white backdrop first in case source PNG had alpha
    if (options.format === 'jpeg') {
      baseLayer.add(
        new Konva.Rect({
          x: 0,
          y: 0,
          width,
          height,
          fill: '#ffffff',
        }),
      );
    }

    baseLayer.add(
      new Konva.Image({
        image: sourceImage,
        x: 0,
        y: 0,
        width,
        height,
      }),
    );

    for (const item of patchImages) {
      if (!item || !item.region.inpaintPatch) continue;
      const p = item.region.inpaintPatch;
      baseLayer.add(
        new Konva.Image({
          image: item.img,
          x: p.x,
          y: p.y,
          width: p.width,
          height: p.height,
        }),
      );
    }

    const textLayer = new Konva.Layer();
    for (const region of editingRegions) {
      const fontStyleStr =
        region.style.fontWeight === 'bold' && region.style.fontStyle === 'italic'
          ? 'italic bold'
          : region.style.fontWeight === 'bold'
            ? 'bold'
            : region.style.fontStyle === 'italic'
              ? 'italic'
              : 'normal';

      textLayer.add(
        new Konva.Text({
          text: region.text || '',
          x: region.x,
          y: region.y,
          width: Math.max(24, region.width),
          fontFamily: region.style.fontFamily,
          fontSize: region.style.fontSize,
          fontStyle: fontStyleStr,
          fill: region.style.fill,
          align: region.style.align,
          rotation: region.style.rotation,
          letterSpacing: region.style.letterSpacing,
          lineHeight: region.style.lineHeight,
          opacity: region.style.opacity,
          stroke: region.style.strokeWidth > 0 ? region.style.strokeColor : undefined,
          strokeWidth: region.style.strokeWidth > 0 ? region.style.strokeWidth : 0,
          fillAfterStrokeEnabled: true,
        }),
      );
    }

    stage.add(baseLayer);
    stage.add(textLayer);
    stage.draw();

    const outCanvas = stage.toCanvas({
      x: 0,
      y: 0,
      width,
      height,
      pixelRatio: 1,
    });

    const mimeType = options.format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => {
      outCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('导出图片编码失败'))),
        mimeType,
        options.format === 'jpeg' ? options.quality : undefined,
      );
    });

    const dataUrl = outCanvas.toDataURL(
      mimeType,
      options.format === 'jpeg' ? options.quality : undefined,
    );

    const baseName = originalName.replace(/\.[^.]+$/, '') || 'magictext';
    const ext = options.format === 'jpeg' ? 'jpg' : 'png';
    const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
    const filename = `${baseName}_magictext_${stamp}.${ext}`;

    return {
      blob,
      dataUrl,
      width,
      height,
      filename,
      sizeBytes: blob.size,
    };
  } finally {
    stage.destroy();
    hostDiv.remove();
  }
}

interface MagicTextNativeBridge {
  saveImageToGallery: (base64Data: string, filename: string, mimeType: string) => string;
  shareImage: (base64Data: string, filename: string, mimeType: string) => string;
}

declare global {
  interface Window {
    MagicTextNative?: MagicTextNativeBridge;
  }
}

export function isAndroidNativeApk(): boolean {
  return typeof window !== 'undefined' && Boolean(window.MagicTextNative);
}

export function saveExportedImage(
  result: Pick<ExportResult, 'blob' | 'dataUrl' | 'filename'>,
): { mode: 'android_gallery' | 'browser_download'; detail: string } {
  if (typeof window !== 'undefined' && window.MagicTextNative) {
    const res = window.MagicTextNative.saveImageToGallery(
      result.dataUrl,
      result.filename,
      result.blob.type || 'image/png',
    );
    if (res.startsWith('OK:')) {
      return { mode: 'android_gallery', detail: res.slice(3) };
    }
    throw new Error(res.startsWith('ERR:') ? res.slice(4) : '保存至手机相册失败');
  }

  triggerFileDownload(result.blob, result.filename);
  return { mode: 'browser_download', detail: result.filename };
}

export function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function supportsNativeFileShare(): boolean {
  if (isAndroidNativeApk()) return true;
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
}

export async function shareExportedImage(
  blob: Blob,
  filename: string,
  dataUrl?: string,
): Promise<'shared' | 'unsupported' | 'cancelled'> {
  if (typeof window !== 'undefined' && window.MagicTextNative && dataUrl) {
    const res = window.MagicTextNative.shareImage(
      dataUrl,
      filename,
      blob.type || 'image/png',
    );
    if (res === 'OK') return 'shared';
    throw new Error(res.startsWith('ERR:') ? res.slice(4) : '调起系统分享失败');
  }

  if (!supportsNativeFileShare()) return 'unsupported';
  const file = new File([blob], filename, { type: blob.type });
  if (!navigator.canShare({ files: [file] })) {
    return 'unsupported';
  }
  try {
    await navigator.share({
      title: 'MagicText 导出图片',
      text: '由 MagicText 智能修改并导出',
      files: [file],
    });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    throw err;
  }
}

export async function copyImageBlobToClipboard(blob: Blob): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('当前浏览器不支持直接复制图片到剪贴板');
  }
  // Clipboard API requires image/png for broad browser support
  let pngBlob = blob;
  if (blob.type !== 'image/png') {
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadHtmlImage(url);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      pngBlob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG 转换失败'))), 'image/png'),
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
