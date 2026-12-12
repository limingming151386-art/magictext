import React from 'react';
import { Pipette } from 'lucide-react';

interface ColorPickerControlProps {
  color: string;
  sampledFgColor?: string;
  sampledBgColor?: string;
  isEyedropperActive: boolean;
  onChange: (hex: string) => void;
  onToggleEyedropper: () => void;
}

const PRESET_COLORS = [
  '#ffffff',
  '#0f172a',
  '#1f2937',
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#0ea5e9',
  '#2563eb',
  '#8b5cf6',
  '#ec4899',
  '#785a3a',
];

export const ColorPickerControl: React.FC<ColorPickerControlProps> = ({
  color,
  sampledFgColor,
  sampledBgColor,
  isEyedropperActive,
  onChange,
  onToggleEyedropper,
}) => {
  const swatches = [
    ...(sampledFgColor ? [{ hex: sampledFgColor, label: '原字色' }] : []),
    ...PRESET_COLORS.filter(
      (c) => c.toLowerCase() !== (sampledFgColor || '').toLowerCase(),
    ).map((hex) => ({ hex, label: hex })),
  ];

  return (
    <div className="space-y-3">
      {/* Primary custom color + eyedropper row */}
      <div className="flex items-center gap-2">
        <label className="relative h-11 w-14 shrink-0 rounded-xl overflow-hidden border border-slate-600 cursor-pointer shadow-inner">
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#ffffff'}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <span
            className="block w-full h-full"
            style={{ backgroundColor: color }}
          />
        </label>

        <input
          type="text"
          value={color}
          onChange={(e) => {
            const v = e.target.value.trim();
            if (/^#[0-9a-fA-F]{0,6}$/.test(v)) {
              onChange(v);
            }
          }}
          aria-label="十六进制颜色值"
          className="h-11 flex-1 min-w-0 px-3 rounded-xl bg-surface-800 border border-slate-700 text-sm font-mono text-slate-100 focus:outline-none focus:border-brand-500"
        />

        <button
          type="button"
          onClick={onToggleEyedropper}
          className={`h-11 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition ${
            isEyedropperActive
              ? 'bg-amber-500 text-slate-950 border-amber-400'
              : 'bg-surface-800 hover:bg-surface-700 text-slate-200 border-slate-700'
          }`}
        >
          <Pipette className="h-4 w-4" />
          <span>吸管</span>
        </button>
      </div>

      {/* Swatches */}
      <div className="flex flex-wrap gap-2">
        {swatches.map((sw) => {
          const active = sw.hex.toLowerCase() === color.toLowerCase();
          return (
            <button
              key={sw.hex}
              type="button"
              onClick={() => onChange(sw.hex)}
              title={sw.label}
              className={`relative h-9 w-9 rounded-full border-2 transition active:scale-90 ${
                active
                  ? 'border-brand-400 scale-110 shadow-md shadow-brand-500/40'
                  : 'border-slate-600/80 hover:border-slate-300'
              }`}
              style={{ backgroundColor: sw.hex }}
            >
              {sw.label === '原字色' && (
                <span className="absolute -bottom-1 -right-1 px-1 rounded bg-brand-600 text-[8px] font-bold text-white leading-tight">
                  原
                </span>
              )}
            </button>
          );
        })}
      </div>

      {sampledBgColor && (
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <span>采样背景参考色：</span>
          <span
            className="inline-block h-3.5 w-3.5 rounded-full border border-slate-500"
            style={{ backgroundColor: sampledBgColor }}
          />
          <span className="font-mono">{sampledBgColor}</span>
        </div>
      )}
    </div>
  );
};
