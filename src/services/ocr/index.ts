import type { OcrRunRequest, OcrRunResult } from './types';
import { runCloudOcr } from './cloudOcr';
import { runLocalTesseractOcr, recognizeManualCrop } from './tesseractOcr';

/**
 * Unified OCR dispatcher:
 * Runs configured Cloud OCR when selected & configured; automatically falls back
 * to pure-frontend Tesseract.js local OCR if no API Key is set or if cloud fails.
 */
export async function performOcr(req: OcrRunRequest): Promise<OcrRunResult> {
  const { sourceCanvas, settings, onProgress } = req;

  if (settings.ocrEngine === 'cloud') {
    const hasConfig =
      Boolean(settings.ocrApiEndpoint.trim()) ||
      (settings.ocrApiProvider === 'openai_vision' && Boolean(settings.ocrApiKey.trim()));

    if (hasConfig) {
      try {
        const detections = await runCloudOcr(sourceCanvas, settings, onProgress);
        return { detections, engineUsed: 'cloud' };
      } catch (err) {
        const reason = err instanceof Error ? err.message : '请求失败';
        const detections = await runLocalTesseractOcr(
          sourceCanvas,
          settings.ocrLanguage,
          onProgress,
        );
        return {
          detections,
          engineUsed: 'local',
          fallbackNotice: `云端 OCR 调用失败（${reason}），已自动回退至本地 Tesseract.js 识别`,
        };
      }
    }

    const detections = await runLocalTesseractOcr(
      sourceCanvas,
      settings.ocrLanguage,
      onProgress,
    );
    return {
      detections,
      engineUsed: 'local',
      fallbackNotice: '未配置云端 OCR API Key，已自动使用本地 Tesseract.js 离线识别',
    };
  }

  const detections = await runLocalTesseractOcr(
    sourceCanvas,
    settings.ocrLanguage,
    onProgress,
  );
  return { detections, engineUsed: 'local' };
}

export { recognizeManualCrop };
export type { OcrDetection, OcrRunRequest, OcrRunResult } from './types';
