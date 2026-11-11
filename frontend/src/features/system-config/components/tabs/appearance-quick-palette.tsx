'use client';

import { Check, Moon, Pipette, Sun } from 'lucide-react';
import { useState } from 'react';

import {
  buildThemeFromSeed,
  detectActiveSeed,
  detectPaletteMode,
  PALETTE_PRESETS,
  type PaletteMode,
} from '../../lib/appearance-palette';
import type { AppearanceTheme } from '../../types/appearance-theme.types';

const MODES: Array<{ mode: PaletteMode; label: string; icon: typeof Sun }> = [
  { mode: 'light', label: 'Sáng', icon: Sun },
  { mode: 'dark', label: 'Tối', icon: Moon },
];

function Swatch({
  label,
  selected,
  swatch,
  onClick,
}: {
  label: string;
  selected: boolean;
  swatch: AppearanceTheme;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      title={label}
      onClick={onClick}
      className="focus-visible:ring-accent relative flex aspect-square items-center justify-center rounded-2xl bg-slate-100 p-3 transition-colors hover:bg-slate-200 focus-visible:ring-2"
    >
      <span className="relative block size-full overflow-hidden rounded-full border border-slate-300">
        <span className="absolute inset-x-0 top-0 h-1/2" style={{ background: swatch.primary }} />
        <span
          className="absolute bottom-0 left-0 h-1/2 w-1/2"
          style={{ background: swatch.primarySoft }}
        />
        <span
          className="absolute right-0 bottom-0 h-1/2 w-1/2"
          style={{ background: swatch.secondary }}
        />
      </span>
      {selected && (
        <span className="bg-accent text-accent-on absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full">
          <Check className="size-3" aria-hidden="true" />
        </span>
      )}
    </button>
  );
}

export function AppearanceQuickPalette({
  theme,
  onChange,
}: {
  theme: AppearanceTheme;
  onChange: (theme: AppearanceTheme) => void;
}) {
  const currentMode = detectPaletteMode(theme);
  const [customSeed, setCustomSeed] = useState('#0B57D0');
  const apply = (seed: string, nextMode: PaletteMode = currentMode) =>
    onChange(buildThemeFromSeed(seed, nextMode, theme));
  const isSelected = (seed: string) =>
    buildThemeFromSeed(seed, currentMode, theme).primary === theme.primary &&
    buildThemeFromSeed(seed, currentMode, theme).background === theme.background;
  const isPresetSelected = PALETTE_PRESETS.some((preset) => isSelected(preset.seed));

  return (
    <div className="mt-4 space-y-4">
      <div
        role="group"
        aria-label="Chế độ sáng hoặc tối"
        className="flex rounded-full border border-slate-200 p-1"
      >
        {MODES.map(({ mode: value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={currentMode === value}
            onClick={() => {
              const activeSeed = detectActiveSeed(theme, currentMode);
              apply(activeSeed ?? customSeed, value);
            }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-colors ${
              currentMode === value
                ? 'bg-accent-soft text-accent'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {currentMode === value ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Icon className="size-4" aria-hidden="true" />
            )}
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 lg:grid-cols-8">
        {PALETTE_PRESETS.map((preset) => (
          <Swatch
            key={preset.seed}
            label={preset.label}
            selected={isSelected(preset.seed)}
            swatch={buildThemeFromSeed(preset.seed, currentMode, theme)}
            onClick={() => apply(preset.seed)}
          />
        ))}
        <label
          title="Màu tùy chọn"
          className="focus-within:ring-accent relative flex aspect-square cursor-pointer items-center justify-center rounded-2xl bg-slate-100 transition-colors focus-within:ring-2 hover:bg-slate-200"
        >
          <span
            className="flex size-3/4 items-center justify-center rounded-full border border-slate-300"
            style={{
              background: isPresetSelected ? undefined : theme.primary,
              backgroundImage: isPresetSelected
                ? 'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)'
                : undefined,
            }}
          >
            <Pipette className="size-4 text-white drop-shadow" aria-hidden="true" />
          </span>
          {!isPresetSelected && (
            <span className="bg-accent text-accent-on absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full">
              <Check className="size-3" aria-hidden="true" />
            </span>
          )}
          <input
            type="color"
            aria-label="Chọn màu tùy chọn"
            value={customSeed}
            onChange={(event) => {
              setCustomSeed(event.target.value);
              apply(event.target.value);
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}
