import type { AppSettings, BBox } from '../../types/editor';
import type { OcrDetection, OcrProgressCallback } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeBox(
  raw: { x: number; y: number; width: number; height: number },
  imgW: number,
  imgH: number,
  normalized1000 = false,
): BBox {
  const sx = normalized1000 ? imgW / 1000 : 1;
  const sy = normalized1000 ? imgH / 1000 : 1;
  const x = clamp(Math.round(raw.x * sx), 0, imgW - 1);
  const y = clamp(Math.round(raw.y * sy), 0, imgH - 1);
  const width = clamp(Math.round(raw.width * sx), 10, imgW - x);
  const height = clamp(Math.round(raw.height * sy), 10, imgH - y);
  return { x, y, width, height };
}

/**
 * Pluggable external Cloud OCR adapter.
 * Supports:
 * 1) OpenAI-compatible Vision Chat API (returns structured JSON text boxes)
 * 2) Custom REST OCR API (returns { detections: [{ text, bbox: { x, y, width, height }, confidence?, angle? }] })
 */
export async function runCloudOcr(
  sourceCanvas: HTMLCanvasElement,
  settings: AppSettings,
  onProgress?: OcrProgressCallback,
): Promise<OcrDetection[]> {
  const { ocrApiProvider, ocrApiEndpoint, ocrApiKey, ocrApiModel } = settings;

  const endpoint =
    ocrApiEndpoint.trim() ||
    (ocrApiProvider === 'openai_vision'
      ? 'https://api.openai.com/v1/chat/completions'
      : '');

  if (!endpoint) {
    throw new Error('未配置外部 OCR API 地址');
  }
  if (!ocrApiKey.trim() && ocrApiProvider === 'openai_vision') {
    throw new Error('未填写外部 OCR API Key');
  }

  onProgress?.('正在上传图像至云端 OCR 服务...', 30);
  const dataUrl = sourceCanvas.toDataURL('image/jpeg', 0.9);
  const imgW = sourceCanvas.width;
  const imgH = sourceCanvas.height;

  if (ocrApiProvider === 'openai_vision') {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ocrApiKey.trim()}`,
      },
      body: JSON.stringify({
        model: ocrApiModel.trim() || 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a precise OCR detector. Return ONLY valid JSON: {"detections":[{"text":"...","x":0,"y":0,"width":100,"height":40,"angle":0}]} where x,y,width,height are normalized to a 0..1000 coordinate grid.',
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Detect every visible text line in this ${imgW}x${imgH} image and return tight bounding boxes in 0..1000 normalized coordinates.`,
              },
              {
                type: 'image_url',
                image_url: { url: dataUrl },
              },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`云端 OCR HTTP ${res.status}`);
    }

    onProgress?.('正在解析云端识别结果...', 85);
    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content;
    const parsed = typeof content === 'string' ? JSON.parse(content) : content;
    const list = Array.isArray(parsed?.detections) ? parsed.detections : [];

    return list
      .filter((item: Record<string, unknown>) => typeof item?.text === 'string' && item.text.trim())
      .map((item: Record<string, unknown>, idx: number) => ({
        id: `cloud-ocr-${Date.now().toString(36)}-${idx}`,
        text: String(item.text).trim(),
        bbox: normalizeBox(
          {
            x: Number(item.x) || 0,
            y: Number(item.y) || 0,
            width: Number(item.width) || 60,
            height: Number(item.height) || 24,
          },
          imgW,
          imgH,
          true,
        ),
        confidence: Number(item.confidence) || 95,
        angle: Number(item.angle) || 0,
      }));
  }

  // Generic Custom REST OCR endpoint
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (ocrApiKey.trim()) {
    headers.Authorization = `Bearer ${ocrApiKey.trim()}`;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      image: dataUrl,
      width: imgW,
      height: imgH,
      language: settings.ocrLanguage,
    }),
  });

  if (!res.ok) {
    throw new Error(`自定义 OCR 接口 HTTP ${res.status}`);
  }

  onProgress?.('正在解析 OCR 返回数据...', 85);
  const json = await res.json();
  const list = Array.isArray(json?.detections) ? json.detections : Array.isArray(json) ? json : [];

  return list
    .filter((item: Record<string, unknown>) => typeof item?.text === 'string' && item.text.trim())
    .map((item: Record<string, unknown>, idx: number) => {
      const box = (item.bbox as Record<string, number>) || item;
      return {
        id: `custom-ocr-${Date.now().toString(36)}-${idx}`,
        text: String(item.text).trim(),
        bbox: normalizeBox(
          {
            x: Number(box.x) || 0,
            y: Number(box.y) || 0,
            width: Number(box.width) || 60,
            height: Number(box.height) || 24,
          },
          imgW,
          imgH,
          false,
        ),
        confidence: Number(item.confidence) || 92,
        angle: Number(item.angle) || 0,
      };
    });
}
