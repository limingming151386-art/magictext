import type { AppSettings, BBox, InpaintPatch } from '../../types/editor';
import { loadHtmlImage } from '../sampleGenerator';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('无法编码图像数据'));
    }, type);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('读取返回图像失败'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Call an external AI Inpainting API (LaMa / IOPaint, OpenAI Image Edits, or Custom REST).
 * Sends a cropped context region + binary mask so the AI model can seamlessly reconstruct
 * complex textures, then crops back the exact non-destructive patch.
 */
export async function runApiInpaint(
  sourceCanvas: HTMLCanvasElement,
  bbox: BBox,
  padding: number,
  settings: AppSettings,
): Promise<InpaintPatch> {
  const { inpaintApiProvider, inpaintApiEndpoint, inpaintApiKey, inpaintApiModel } = settings;

  const endpoint =
    inpaintApiEndpoint.trim() ||
    (inpaintApiProvider === 'openai'
      ? 'https://api.openai.com/v1/images/edits'
      : inpaintApiProvider === 'lama'
        ? 'http://localhost:8080/api/v1/inpaint'
        : '');

  if (!endpoint) {
    throw new Error('未配置外部图像修复 API 地址');
  }
  if (inpaintApiProvider !== 'lama' && !inpaintApiKey.trim()) {
    throw new Error('未填写外部图像修复 API Key');
  }

  const imgW = sourceCanvas.width;
  const imgH = sourceCanvas.height;

  // Exact target erase rectangle
  const rx = clamp(Math.floor(bbox.x - padding), 0, imgW - 1);
  const ry = clamp(Math.floor(bbox.y - padding), 0, imgH - 1);
  const rx2 = clamp(Math.ceil(bbox.x + bbox.width + padding), rx + 2, imgW);
  const ry2 = clamp(Math.ceil(bbox.y + bbox.height + padding), ry + 2, imgH);
  const rw = Math.max(2, rx2 - rx);
  const rh = Math.max(2, ry2 - ry);

  // Context crop around target region so AI sees surrounding textures
  const margin = Math.max(72, Math.round(Math.max(rw, rh) * 1.25));
  const cx0 = clamp(rx - margin, 0, imgW - 1);
  const cy0 = clamp(ry - margin, 0, imgH - 1);
  const cx1 = clamp(rx2 + margin, cx0 + 2, imgW);
  const cy1 = clamp(ry2 + margin, cy0 + 2, imgH);
  const cw = cx1 - cx0;
  const ch = cy1 - cy0;

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = cw;
  cropCanvas.height = ch;
  const cropCtx = cropCanvas.getContext('2d')!;
  cropCtx.drawImage(sourceCanvas, cx0, cy0, cw, ch, 0, 0, cw, ch);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = cw;
  maskCanvas.height = ch;
  const maskCtx = maskCanvas.getContext('2d')!;

  let resultImageUrl: string;

  if (inpaintApiProvider === 'openai') {
    // OpenAI /v1/images/edits requires a square RGBA PNG where alpha=0 marks masked pixels
    const sqSize = Math.min(1024, Math.max(256, Math.max(cw, ch)));
    const sqImg = document.createElement('canvas');
    sqImg.width = sqSize;
    sqImg.height = sqSize;
    sqImg.getContext('2d')!.drawImage(cropCanvas, 0, 0, cw, ch, 0, 0, sqSize, sqSize);

    const sqMask = document.createElement('canvas');
    sqMask.width = sqSize;
    sqMask.height = sqSize;
    const smCtx = sqMask.getContext('2d')!;
    smCtx.fillStyle = '#000000';
    smCtx.fillRect(0, 0, sqSize, sqSize);
    const scaleX = sqSize / cw;
    const scaleY = sqSize / ch;
    smCtx.clearRect(
      (rx - cx0) * scaleX,
      (ry - cy0) * scaleY,
      rw * scaleX,
      rh * scaleY,
    );

    const form = new FormData();
    form.append('image', await canvasToBlob(sqImg), 'image.png');
    form.append('mask', await canvasToBlob(sqMask), 'mask.png');
    form.append(
      'prompt',
      'Cleanly remove the text inside the masked area and seamlessly reconstruct the natural background texture with zero artifacts.',
    );
    if (inpaintApiModel.trim()) {
      form.append('model', inpaintApiModel.trim());
    }
    form.append('response_format', 'b64_json');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${inpaintApiKey.trim()}` },
      body: form,
    });
    if (!res.ok) {
      throw new Error(`OpenAI Inpainting HTTP ${res.status}`);
    }
    const json = await res.json();
    const b64 = json?.data?.[0]?.b64_json;
    const url = json?.data?.[0]?.url;
    if (b64) {
      resultImageUrl = `data:image/png;base64,${b64}`;
    } else if (url) {
      resultImageUrl = url;
    } else {
      throw new Error('OpenAI Inpainting 返回格式无效');
    }
  } else {
    // Standard white-on-black mask for LaMa / IOPaint & Custom REST APIs
    maskCtx.fillStyle = '#000000';
    maskCtx.fillRect(0, 0, cw, ch);
    maskCtx.fillStyle = '#ffffff';
    maskCtx.fillRect(rx - cx0, ry - cy0, rw, rh);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (inpaintApiKey.trim()) {
      headers.Authorization = `Bearer ${inpaintApiKey.trim()}`;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        image: cropCanvas.toDataURL('image/png'),
        mask: maskCanvas.toDataURL('image/png'),
        model: inpaintApiModel.trim() || 'lama',
        bbox: { x: rx - cx0, y: ry - cy0, width: rw, height: rh },
      }),
    });

    if (!res.ok) {
      throw new Error(`图像修复 API HTTP ${res.status}`);
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.startsWith('image/')) {
      const blob = await res.blob();
      resultImageUrl = await blobToDataUrl(blob);
    } else {
      const json = await res.json();
      const raw = json?.image || json?.image_base64 || json?.result || json?.data?.[0]?.b64_json;
      if (typeof raw !== 'string' || !raw) {
        throw new Error('修复 API 未返回有效图片字段');
      }
      resultImageUrl = raw.startsWith('data:') || raw.startsWith('http')
        ? raw
        : `data:image/png;base64,${raw}`;
    }
  }

  // Extract exact target patch rectangle from returned context image
  const returnedImg = await loadHtmlImage(resultImageUrl);
  const patchCanvas = document.createElement('canvas');
  patchCanvas.width = rw;
  patchCanvas.height = rh;
  const pCtx = patchCanvas.getContext('2d')!;
  const sx = ((rx - cx0) / cw) * returnedImg.naturalWidth;
  const sy = ((ry - cy0) / ch) * returnedImg.naturalHeight;
  const sw = (rw / cw) * returnedImg.naturalWidth;
  const sh = (rh / ch) * returnedImg.naturalHeight;
  pCtx.drawImage(returnedImg, sx, sy, sw, sh, 0, 0, rw, rh);

  return {
    x: rx,
    y: ry,
    width: rw,
    height: rh,
    dataUrl: patchCanvas.toDataURL('image/png'),
    method: 'api',
    padding,
  };
}
