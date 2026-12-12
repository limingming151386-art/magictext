import React from 'react';
import { Cpu, Eraser, KeyRound, ScanText, ShieldCheck, X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';
import type {
  ApiInpaintProviderType,
  ApiOcrProviderType,
  InpaintAlgorithm,
  OcrEngineMode,
  OcrLanguage,
} from '../../types/editor';

export const SettingsModal: React.FC = () => {
  const isOpen = useEditorStore((s) => s.isSettingsOpen);
  const settings = useEditorStore((s) => s.settings);
  const setSettingsOpen = useEditorStore((s) => s.setSettingsOpen);
  const updateSettings = useEditorStore((s) => s.updateSettings);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={() => setSettingsOpen(false)}
    >
      <div
        className="w-full sm:max-w-xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-surface-900 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-brand-400" />
            <h2 className="text-base font-bold text-white">OCR 与 AI 去字引擎设置</h2>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="h-9 w-9 rounded-xl bg-surface-800 hover:bg-surface-700 text-slate-300 flex items-center justify-center"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 pb-safe">
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 flex items-start gap-2.5 text-xs text-emerald-200 leading-relaxed">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>
              <strong>内置本地零配置模式已默认开启：</strong>不填写任何 API Key 即可使用本地
              Tesseract.js OCR 与智能背景吸色修补。所有填写的 API Key 仅保存在当前设备的浏览器本地存储中。
            </span>
          </div>

          {/* Section 1: OCR */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <ScanText className="h-4 w-4 text-sky-400" />
              文字识别 (OCR)
            </h3>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['local', 'Tesseract.js 本地识别', '离线免费 · 默认兜底'],
                  ['cloud', '外部 Cloud OCR API', '高精度复杂排版'],
                ] as Array<[OcrEngineMode, string, string]>
              ).map(([mode, title, desc]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateSettings({ ocrEngine: mode })}
                  className={`p-3 rounded-xl border text-left transition ${
                    settings.ocrEngine === mode
                      ? 'bg-brand-600/20 border-brand-500 text-white'
                      : 'bg-surface-800/70 border-slate-700/80 text-slate-300 hover:bg-surface-800'
                  }`}
                >
                  <div className="text-xs font-semibold">{title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{desc}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">本地识别语言包</label>
                <select
                  value={settings.ocrLanguage}
                  onChange={(e) =>
                    updateSettings({ ocrLanguage: e.target.value as OcrLanguage })
                  }
                  className="w-full h-10 rounded-xl bg-surface-800 border border-slate-700 px-3 text-xs text-slate-100"
                >
                  <option value="chi_sim+eng">简体中文 + 英文 (推荐)</option>
                  <option value="eng">仅英文 / 数字 (极速)</option>
                  <option value="chi_sim">仅简体中文</option>
                </select>
              </div>

              {settings.ocrEngine === 'cloud' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">云端接口协议</label>
                  <select
                    value={settings.ocrApiProvider}
                    onChange={(e) =>
                      updateSettings({ ocrApiProvider: e.target.value as ApiOcrProviderType })
                    }
                    className="w-full h-10 rounded-xl bg-surface-800 border border-slate-700 px-3 text-xs text-slate-100"
                  >
                    <option value="openai_vision">OpenAI Vision 兼容接口</option>
                    <option value="custom">自定义 REST OCR 接口</option>
                  </select>
                </div>
              )}
            </div>

            {settings.ocrEngine === 'cloud' && (
              <div className="space-y-2.5 p-3.5 rounded-xl bg-surface-800/60 border border-slate-700/70">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">OCR Endpoint URL</label>
                  <input
                    type="url"
                    value={settings.ocrApiEndpoint}
                    onChange={(e) => updateSettings({ ocrApiEndpoint: e.target.value })}
                    placeholder="https://api.openai.com/v1/chat/completions"
                    className="w-full h-10 rounded-lg bg-surface-900 border border-slate-700 px-3 text-xs text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                      <KeyRound className="h-3 w-3" /> API Key
                    </label>
                    <input
                      type="password"
                      value={settings.ocrApiKey}
                      onChange={(e) => updateSettings({ ocrApiKey: e.target.value })}
                      placeholder="sk-..."
                      className="w-full h-10 rounded-lg bg-surface-900 border border-slate-700 px-3 text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">模型名称</label>
                    <input
                      type="text"
                      value={settings.ocrApiModel}
                      onChange={(e) => updateSettings({ ocrApiModel: e.target.value })}
                      placeholder="gpt-4o-mini"
                      className="w-full h-10 rounded-lg bg-surface-900 border border-slate-700 px-3 text-xs text-slate-100"
                    />
                  </div>
                </div>
              </div>
            )}
          </section>

          <div className="h-px bg-slate-800" />

          {/* Section 2: Background Erasure / Inpainting */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Eraser className="h-4 w-4 text-cyan-400" />
              背景擦除与修补 (Inpainting)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">默认修补模式</label>
                <select
                  value={settings.inpaintMode}
                  onChange={(e) =>
                    updateSettings({ inpaintMode: e.target.value as InpaintAlgorithm })
                  }
                  className="w-full h-10 rounded-xl bg-surface-800 border border-slate-700 px-3 text-xs text-slate-100"
                >
                  <option value="auto">本地智能自动（渐变插值 + 纹理扩散）</option>
                  <option value="bilinear">纯色/渐变四边平滑插值</option>
                  <option value="blur">边缘采样 + 高斯模糊过渡</option>
                  <option value="diffusion">本地多尺度谐波扩散（轻纹理）</option>
                  <option value="api">外部 AI 无痕去字 API（复杂背景）</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                  <span>默认擦除外扩边距</span>
                  <span className="font-mono text-slate-200">{settings.inpaintPadding}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={14}
                  step={1}
                  value={settings.inpaintPadding}
                  onChange={(e) => updateSettings({ inpaintPadding: Number(e.target.value) })}
                  className="w-full magic-slider"
                />
              </div>
            </div>

            {/* External AI Inpainting API Config (Always accessible to pre-configure) */}
            <div className="space-y-2.5 p-3.5 rounded-xl bg-surface-800/60 border border-slate-700/70">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  外部 AI 图像修复 API 配置（可选）
                </span>
                <span className="text-[10px] text-slate-400">支持 LaMa / OpenAI / 自定义</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">API 服务类型</label>
                  <select
                    value={settings.inpaintApiProvider}
                    onChange={(e) =>
                      updateSettings({
                        inpaintApiProvider: e.target.value as ApiInpaintProviderType,
                      })
                    }
                    className="w-full h-10 rounded-lg bg-surface-900 border border-slate-700 px-3 text-xs text-slate-100"
                  >
                    <option value="lama">LaMa / IOPaint 服务</option>
                    <option value="openai">OpenAI Image Edits API</option>
                    <option value="custom">第三方自定义 Inpainting API</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">模型参数</label>
                  <input
                    type="text"
                    value={settings.inpaintApiModel}
                    onChange={(e) => updateSettings({ inpaintApiModel: e.target.value })}
                    placeholder={settings.inpaintApiProvider === 'openai' ? 'gpt-image-1' : 'lama'}
                    className="w-full h-10 rounded-lg bg-surface-900 border border-slate-700 px-3 text-xs text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Inpainting Endpoint URL</label>
                <input
                  type="url"
                  value={settings.inpaintApiEndpoint}
                  onChange={(e) => updateSettings({ inpaintApiEndpoint: e.target.value })}
                  placeholder={
                    settings.inpaintApiProvider === 'lama'
                      ? 'http://localhost:8080/api/v1/inpaint'
                      : settings.inpaintApiProvider === 'openai'
                        ? 'https://api.openai.com/v1/images/edits'
                        : 'https://your-inpaint-service.com/api/inpaint'
                  }
                  className="w-full h-10 rounded-lg bg-surface-900 border border-slate-700 px-3 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                  <KeyRound className="h-3 w-3" /> Inpainting API Key
                </label>
                <input
                  type="password"
                  value={settings.inpaintApiKey}
                  onChange={(e) => updateSettings({ inpaintApiKey: e.target.value })}
                  placeholder="填入 API Key（未填时自动使用本地修补）"
                  className="w-full h-10 rounded-lg bg-surface-900 border border-slate-700 px-3 text-xs text-slate-100"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 flex justify-end shrink-0 bg-surface-900">
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="min-h-[42px] px-6 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-semibold transition"
          >
            保存并返回
          </button>
        </div>
      </div>
    </div>
  );
};
