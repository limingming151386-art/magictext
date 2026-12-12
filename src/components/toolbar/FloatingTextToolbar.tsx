import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  ChevronDown,
  ChevronUp,
  Eraser,
  FileUp,
  Italic,
  Move,
  Palette,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Undo,
} from 'lucide-react';
import type { InpaintAlgorithm, TextRegion } from '../../types/editor';
import { useEditorStore } from '../../store/useEditorStore';
import { importLocalFontFile } from '../../services/fontManager';
import { ColorPickerControl } from './ColorPickerControl';
import { NudgePad } from './NudgePad';

type MobileTab = 'content' | 'font' | 'color' | 'layout' | 'adjust';

interface FloatingTextToolbarProps {
  region: TextRegion | null;
  textInputRef: React.RefObject<HTMLTextAreaElement>;
  onReInpaint: (regionId: string, mode: InpaintAlgorithm, padding: number) => void;
  onSelectRegionFromList: (region: TextRegion) => void;
}

const INPAINT_MODES: Array<{ value: InpaintAlgorithm; label: string }> = [
  { value: 'auto', label: '智能自动' },
  { value: 'bilinear', label: '渐变插值' },
  { value: 'blur', label: '柔和模糊' },
  { value: 'diffusion', label: '纹理扩散' },
  { value: 'api', label: 'AI API' },
];

export const FloatingTextToolbar: React.FC<FloatingTextToolbarProps> = ({
  region,
  textInputRef,
  onReInpaint,
  onSelectRegionFromList,
}) => {
  const [mobileTab, setMobileTab] = useState<MobileTab>('content');
  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  const [manualFontInput, setManualFontInput] = useState('');
  const [isImportingFont, setIsImportingFont] = useState(false);
  const fontFileInputRef = useRef<HTMLInputElement | null>(null);

  const regions = useEditorStore((s) => s.regions);
  const fonts = useEditorStore((s) => s.fonts);
  const toolMode = useEditorStore((s) => s.toolMode);
  const inpaintingRegionId = useEditorStore((s) => s.inpaintingRegionId);
  const defaultInpaintMode = useEditorStore((s) => s.settings.inpaintMode);

  const updateRegion = useEditorStore((s) => s.updateRegion);
  const updateRegionStyle = useEditorStore((s) => s.updateRegionStyle);
  const nudgeRegion = useEditorStore((s) => s.nudgeRegion);
  const revertRegionToDetected = useEditorStore((s) => s.revertRegionToDetected);
  const deleteRegion = useEditorStore((s) => s.deleteRegion);
  const selectRegion = useEditorStore((s) => s.selectRegion);
  const setToolMode = useEditorStore((s) => s.setToolMode);
  const addCustomFont = useEditorStore((s) => s.addCustomFont);
  const pushToast = useEditorStore((s) => s.pushToast);

  const handleApplyManualFont = () => {
    const trimmed = manualFontInput.trim();
    if (!trimmed || !region) return;
    const id = `manual-font-${trimmed.toLowerCase().replace(/\s+/g, '-')}`;
    addCustomFont({
      id,
      family: trimmed,
      label: `${trimmed} (手动指定)`,
      source: 'manual',
    });
    updateRegionStyle(region.id, { fontFamily: trimmed }, true);
    setManualFontInput('');
    pushToast('success', `已应用本地字体：${trimmed}`);
  };

  const handleImportFontFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !region) return;

    setIsImportingFont(true);
    try {
      const entry = await importLocalFontFile(file);
      addCustomFont(entry);
      updateRegionStyle(region.id, { fontFamily: entry.family }, true);
      pushToast('success', `已成功导入字体「${entry.label}」并自动应用`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '字体文件加载失败';
      pushToast('error', msg);
    } finally {
      setIsImportingFont(false);
    }
  };

  const effectiveInpaintMode = region?.inpaintModeOverride ?? defaultInpaintMode;
  const isBusyInpainting = Boolean(region && inpaintingRegionId === region.id);

  const fontFileInput = (
    <input
      ref={fontFileInputRef}
      type="file"
      accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
      className="hidden"
      onChange={handleImportFontFile}
    />
  );

  // Shared section renderers (used in both Desktop inspector & Mobile tabbed bottom sheet)
  const renderContentSection = (r: TextRegion) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-slate-300">修改文字内容</label>
        {r.originalText && r.text !== r.originalText && (
          <button
            type="button"
            onClick={() => updateRegion(r.id, { text: r.originalText }, true)}
            className="text-[11px] text-sky-400 hover:text-sky-300 transition"
          >
            恢复识别原文
          </button>
        )}
      </div>
      <textarea
        ref={textInputRef}
        rows={2}
        value={r.text}
        placeholder="输入新的文字内容..."
        onChange={(e) => updateRegion(r.id, { text: e.target.value }, false)}
        className="w-full rounded-xl bg-surface-800 border border-slate-700 focus:border-brand-500 px-3 py-2.5 text-sm text-white placeholder-slate-500 resize-none focus:outline-none"
      />
      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
        <span className="truncate">
          原文：{r.originalText || '（手动框选区域）'}
        </span>
        {r.text && (
          <button
            type="button"
            onClick={() => updateRegion(r.id, { text: '' }, true)}
            className="shrink-0 text-slate-400 hover:text-rose-400 transition"
          >
            清空（仅去字）
          </button>
        )}
      </div>
    </div>
  );

  const renderFontSection = (r: TextRegion) => (
    <div className="space-y-3">
      {/* Font size slider + +/- */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-medium text-slate-300">字体大小</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateRegionStyle(
                  r.id,
                  { fontSize: Math.max(10, r.style.fontSize - 2) },
                  true,
                )
              }
              className="h-8 w-8 rounded-lg bg-surface-800 border border-slate-700 text-slate-200 font-bold active:bg-surface-600"
            >
              -
            </button>
            <span className="w-12 text-center text-xs font-mono text-white">
              {Math.round(r.style.fontSize)}px
            </span>
            <button
              type="button"
              onClick={() =>
                updateRegionStyle(
                  r.id,
                  { fontSize: Math.min(260, r.style.fontSize + 2) },
                  true,
                )
              }
              className="h-8 w-8 rounded-lg bg-surface-800 border border-slate-700 text-slate-200 font-bold active:bg-surface-600"
            >
              +
            </button>
          </div>
        </div>
        <input
          type="range"
          min={10}
          max={220}
          step={1}
          value={Math.min(220, Math.max(10, Math.round(r.style.fontSize)))}
          onChange={(e) => updateRegionStyle(r.id, { fontSize: Number(e.target.value) })}
          className="w-full magic-slider"
        />
      </div>

      {/* Font selector dropdown */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300">选择字体</label>
        <select
          value={r.style.fontFamily}
          onChange={(e) => updateRegionStyle(r.id, { fontFamily: e.target.value }, true)}
          className="w-full h-11 rounded-xl bg-surface-800 border border-slate-700 px-3 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
        >
          {fonts.map((f) => (
            <option key={f.id} value={f.family}>
              {f.label}
            </option>
          ))}
          {!fonts.some((f) => f.family === r.style.fontFamily) && (
            <option value={r.style.fontFamily}>{r.style.fontFamily} (自定义)</option>
          )}
        </select>
      </div>

      {/* Manual local font name input + Import local .ttf/.otf file button */}
      <div className="space-y-2 pt-1 border-t border-slate-800">
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={manualFontInput}
            onChange={(e) => setManualFontInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApplyManualFont();
              }
            }}
            placeholder="输入本地字体名 (如 思源黑体 / Roboto)"
            className="flex-1 min-w-0 h-10 rounded-xl bg-surface-800 border border-slate-700 px-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-brand-500"
          />
          <button
            type="button"
            disabled={!manualFontInput.trim()}
            onClick={handleApplyManualFont}
            className="h-10 px-3 rounded-xl bg-surface-700 hover:bg-brand-600 disabled:opacity-40 text-xs font-medium text-white shrink-0 transition"
          >
            应用
          </button>
        </div>

        <button
          type="button"
          disabled={isImportingFont}
          onClick={() => fontFileInputRef.current?.click()}
          className="w-full min-h-[42px] px-3 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/40 text-indigo-200 text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition"
        >
          <FileUp className="h-4 w-4" />
          <span>{isImportingFont ? '正在解析字体文件...' : '导入本地字体文件 (.ttf / .otf)'}</span>
        </button>
      </div>
    </div>
  );

  const renderColorSection = (r: TextRegion) => (
    <ColorPickerControl
      color={r.style.fill}
      sampledFgColor={r.sampledFgColor}
      sampledBgColor={r.sampledBgColor}
      isEyedropperActive={toolMode === 'eyedropper'}
      onChange={(hex) => updateRegionStyle(r.id, { fill: hex })}
      onToggleEyedropper={() => setToolMode(toolMode === 'eyedropper' ? 'select' : 'eyedropper')}
    />
  );

  const renderLayoutSection = (r: TextRegion) => (
    <div className="space-y-3">
      {/* Style toggles & alignment */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 bg-surface-800 p-1 rounded-xl border border-slate-700/80">
          <button
            type="button"
            onClick={() =>
              updateRegionStyle(
                r.id,
                { fontWeight: r.style.fontWeight === 'bold' ? 'normal' : 'bold' },
                true,
              )
            }
            title="加粗"
            className={`h-9 w-10 rounded-lg flex items-center justify-center transition ${
              r.style.fontWeight === 'bold'
                ? 'bg-brand-600 text-white'
                : 'text-slate-300 hover:bg-surface-700'
            }`}
          >
            <Bold className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              updateRegionStyle(
                r.id,
                { fontStyle: r.style.fontStyle === 'italic' ? 'normal' : 'italic' },
                true,
              )
            }
            title="斜体"
            className={`h-9 w-10 rounded-lg flex items-center justify-center transition ${
              r.style.fontStyle === 'italic'
                ? 'bg-brand-600 text-white'
                : 'text-slate-300 hover:bg-surface-700'
            }`}
          >
            <Italic className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 flex items-center gap-1 bg-surface-800 p-1 rounded-xl border border-slate-700/80">
          {(
            [
              ['left', AlignLeft],
              ['center', AlignCenter],
              ['right', AlignRight],
            ] as const
          ).map(([align, Icon]) => (
            <button
              key={align}
              type="button"
              onClick={() => updateRegionStyle(r.id, { align }, true)}
              className={`flex-1 h-9 rounded-lg flex items-center justify-center transition ${
                r.style.align === align
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-300 hover:bg-surface-700'
              }`}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {/* Rotation angle slider */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-medium text-slate-300 flex items-center gap-1">
            <RotateCw className="h-3.5 w-3.5 text-slate-400" />
            旋转角度
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-white">{r.style.rotation}°</span>
            {r.style.rotation !== 0 && (
              <button
                type="button"
                onClick={() => updateRegionStyle(r.id, { rotation: 0 }, true)}
                className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-0.5"
              >
                <RotateCcw className="h-3 w-3" />
                归零
              </button>
            )}
          </div>
        </div>
        <input
          type="range"
          min={-180}
          max={180}
          step={0.5}
          value={r.style.rotation}
          onChange={(e) => updateRegionStyle(r.id, { rotation: Number(e.target.value) })}
          className="w-full magic-slider"
        />
      </div>

      {/* Letter spacing & box width */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-0.5">
            <span>字间距</span>
            <span className="font-mono text-slate-200">{r.style.letterSpacing}</span>
          </div>
          <input
            type="range"
            min={-4}
            max={24}
            step={0.5}
            value={r.style.letterSpacing}
            onChange={(e) => updateRegionStyle(r.id, { letterSpacing: Number(e.target.value) })}
            className="w-full magic-slider"
          />
        </div>
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-0.5">
            <span>不透明度</span>
            <span className="font-mono text-slate-200">
              {Math.round(r.style.opacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={r.style.opacity}
            onChange={(e) => updateRegionStyle(r.id, { opacity: Number(e.target.value) })}
            className="w-full magic-slider"
          />
        </div>
      </div>
    </div>
  );

  const renderAdjustAndInpaintSection = (r: TextRegion) => (
    <div className="space-y-3">
      <NudgePad x={r.x} y={r.y} onNudge={(dx, dy) => nudgeRegion(r.id, dx, dy)} />

      {/* Background Erasure / Inpainting fine-tune */}
      <div className="rounded-2xl bg-surface-800/80 border border-slate-700/70 p-2.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
            <Eraser className="h-3.5 w-3.5 text-cyan-400" />
            背景修补算法
          </span>
          {r.inpaintPatch && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              当前：{r.inpaintPatch.method}
            </span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-1">
          {INPAINT_MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              disabled={isBusyInpainting}
              onClick={() => onReInpaint(r.id, m.value, r.inpaintPadding)}
              className={`min-h-[34px] px-1 rounded-lg text-[11px] font-medium transition ${
                effectiveInpaintMode === m.value
                  ? 'bg-cyan-600 text-white'
                  : 'bg-surface-900 text-slate-300 hover:bg-surface-700'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-0.5">
            <span>擦除边缘外扩 (去除残留字边)</span>
            <span className="font-mono text-slate-200">{r.inpaintPadding}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={16}
            step={1}
            value={r.inpaintPadding}
            onChange={(e) => {
              const pad = Number(e.target.value);
              onReInpaint(r.id, effectiveInpaintMode, pad);
            }}
            className="w-full magic-slider"
          />
        </div>
      </div>

      {/* Revert / Delete actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => revertRegionToDetected(r.id)}
          className="flex-1 min-h-[40px] rounded-xl bg-surface-800 hover:bg-surface-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 transition"
        >
          <Undo className="h-3.5 w-3.5" />
          <span>还原此区域</span>
        </button>
        <button
          type="button"
          onClick={() => deleteRegion(r.id)}
          className="min-h-[40px] px-3.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-xs font-medium text-rose-300 flex items-center justify-center gap-1.5 transition"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>移除</span>
        </button>
      </div>
    </div>
  );

  const mobileTabs: Array<{ id: MobileTab; label: string; icon: React.ReactNode }> = [
    { id: 'content', label: '内容', icon: <Type className="h-4 w-4" /> },
    { id: 'font', label: '字体', icon: <Sliders className="h-4 w-4" /> },
    { id: 'color', label: '颜色', icon: <Palette className="h-4 w-4" /> },
    { id: 'layout', label: '排版', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'adjust', label: '微调', icon: <Move className="h-4 w-4" /> },
  ];

  return (
    <>
      {fontFileInput}

      {/* DESKTOP RIGHT INSPECTOR PANEL (md+) */}
      <aside className="hidden md:flex flex-col w-80 shrink-0 border-l border-slate-800/90 bg-surface-900/95 z-20 overflow-hidden">
        {region && region.status === 'editing' ? (
          <div className="flex flex-col h-full">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-400" />
                <span className="text-sm font-semibold text-white">文字属性编辑</span>
              </div>
              <button
                type="button"
                onClick={() => selectRegion(null)}
                className="text-xs px-2.5 py-1 rounded-lg bg-surface-800 hover:bg-surface-700 text-slate-300 transition"
              >
                完成
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {renderContentSection(region)}
              <div className="h-px bg-slate-800" />
              {renderFontSection(region)}
              <div className="h-px bg-slate-800" />
              <div>
                <div className="text-xs font-medium text-slate-300 mb-2">文字颜色</div>
                {renderColorSection(region)}
              </div>
              <div className="h-px bg-slate-800" />
              {renderLayoutSection(region)}
              <div className="h-px bg-slate-800" />
              {renderAdjustAndInpaintSection(region)}
            </div>
          </div>
        ) : (
          <div className="flex flex-col h-full">
            <div className="px-4 py-3 border-b border-slate-800 shrink-0">
              <h2 className="text-sm font-semibold text-white">文字图层 ({regions.length})</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                点击画布中的高亮文字框即可一键擦除并替换文字
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {regions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-700/80 bg-surface-800/40 p-5 text-center space-y-2 mt-4">
                  <Sparkles className="h-6 w-6 text-brand-400 mx-auto" />
                  <div className="text-xs font-medium text-slate-200">等待识别或框选文字</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    点击顶部「识别文字」自动检测，或使用左侧「手动框选」直接涂抹修改艺术字。
                  </p>
                </div>
              ) : (
                regions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRegionFromList(item)}
                    className="w-full text-left p-2.5 rounded-xl border border-slate-800 bg-surface-800/70 hover:border-brand-500/60 hover:bg-surface-700/70 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-100 truncate">
                        {item.text || item.originalText || '（空白擦除区域）'}
                      </span>
                      <span
                        className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-full ${
                          item.status === 'editing'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {item.status === 'editing' ? '已修改' : '待点击'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1 font-mono">
                      {Math.round(item.bbox.width)}×{Math.round(item.bbox.height)} px
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </aside>

      {/* MOBILE FLOATING BOTTOM SHEET (< md) */}
      {region && region.status === 'editing' && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 pb-safe px-2">
          <div className="rounded-t-3xl rounded-b-2xl bg-surface-900/95 backdrop-blur-xl border border-slate-700/80 shadow-floating overflow-hidden">
            {/* Compact Header + Tab Bar */}
            <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-800/90 gap-1">
              <button
                type="button"
                onClick={() => setMobileCollapsed((c) => !c)}
                className="h-10 w-10 shrink-0 rounded-xl bg-surface-800 text-slate-300 flex items-center justify-center active:bg-surface-700"
                aria-label={mobileCollapsed ? '展开编辑栏' : '收起编辑栏'}
              >
                {mobileCollapsed ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ChevronDown className="h-5 w-5" />
                )}
              </button>

              <div className="flex-1 flex items-center justify-around gap-1 overflow-x-auto">
                {mobileTabs.map((tab) => {
                  const active = !mobileCollapsed && mobileTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setMobileTab(tab.id);
                        setMobileCollapsed(false);
                      }}
                      className={`min-h-[42px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
                        active
                          ? 'bg-brand-600 text-white'
                          : 'text-slate-300 active:bg-surface-800'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => selectRegion(null)}
                className="h-10 px-3 shrink-0 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 active:scale-95 transition"
              >
                <Check className="h-4 w-4" />
                <span>完成</span>
              </button>
            </div>

            {/* Active Tab Body */}
            {!mobileCollapsed && (
              <div className="p-3.5 max-h-[42vh] overflow-y-auto">
                {mobileTab === 'content' && renderContentSection(region)}
                {mobileTab === 'font' && renderFontSection(region)}
                {mobileTab === 'color' && renderColorSection(region)}
                {mobileTab === 'layout' && renderLayoutSection(region)}
                {mobileTab === 'adjust' && renderAdjustAndInpaintSection(region)}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
