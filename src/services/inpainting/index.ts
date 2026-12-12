import type { InpaintRequest, InpaintResponse } from './types';
import { runLocalInpaint } from './localInpaint';
import { runApiInpaint } from './apiInpaint';

/**
 * Unified background erasure & inpainting dispatcher.
 * Attempts external AI Inpainting API when explicitly selected and configured;
 * otherwise runs fast, offline-capable local smart inpainting with automatic fallback.
 */
export async function performInpaint(req: InpaintRequest): Promise<InpaintResponse> {
  const effectiveMode = req.mode;

  if (effectiveMode === 'api') {
    const hasConfig =
      Boolean(req.settings.inpaintApiEndpoint.trim()) ||
      (req.settings.inpaintApiProvider === 'openai' && Boolean(req.settings.inpaintApiKey.trim()));

    if (hasConfig) {
      try {
        const patch = await runApiInpaint(req.sourceCanvas, req.bbox, req.padding, req.settings);
        return { patch };
      } catch (err) {
        const message = err instanceof Error ? err.message : '未知错误';
        const patch = runLocalInpaint(req.sourceCanvas, req.bbox, req.padding, 'auto');
        return {
          patch,
          fallbackNotice: `AI 修复 API 调用失败（${message}），已自动回退至本地智能背景修补`,
        };
      }
    }

    const patch = runLocalInpaint(req.sourceCanvas, req.bbox, req.padding, 'auto');
    return {
      patch,
      fallbackNotice: '未配置 AI 修复 API Key/地址，已自动使用本地智能背景修补（可在设置中配置）',
    };
  }

  const patch = runLocalInpaint(req.sourceCanvas, req.bbox, req.padding, effectiveMode);
  return { patch };
}

export type { InpaintRequest, InpaintResponse };
