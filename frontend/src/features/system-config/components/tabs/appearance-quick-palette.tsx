'use client';

import { Check, Moon, Pipette, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  applyChromePreset,
  buildThemeFromSeed,
  CHROME_PALETTES,
  detectActivePresetId,
  detectPaletteMode,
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
  primaryColor,
  mode,
  onClick,
}: {
  label: string;
  selected: boolean;
  swatch: { top: string; bottomLeft: string; bottomRight: string };
  primaryColor: string;
  mode: PaletteMode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      title={label}
      onClick={onClick}
      style={
        selected
          ? {
              boxShadow: `0 0 0 2px ${mode === 'dark' ? '#93B4E8' : primaryColor}`,
              backgroundColor: mode === 'dark' ? '#282E36' : `${primaryColor}18`,
            }
          : undefined
      }
      className={`relative flex aspect-square cursor-pointer items-center justify-center rounded-2xl p-2.5 transition-all outline-none ${
        selected
          ? ''
          : mode === 'dark'
            ? 'bg-[#1E242B] hover:bg-[#282E36] focus-visible:ring-2 focus-visible:ring-blue-400'
            : 'bg-[#F0F4F9] hover:bg-[#E2E8F0] focus-visible:ring-2 focus-visible:ring-blue-500'
      }`}
    >
      <span className="relative block size-full overflow-hidden rounded-full border border-black/10 shadow-2xs dark:border-white/15">
        <span className="absolute inset-x-0 top-0 h-1/2" style={{ background: swatch.top }} />
        <span
          className="absolute bottom-0 left-0 h-1/2 w-1/2"
          style={{ background: swatch.bottomLeft }}
        />
        <span
          className="absolute right-0 bottom-0 h-1/2 w-1/2"
          style={{ background: swatch.bottomRight }}
        />
      </span>
      {selected && (
        <span
          style={{
            background: mode === 'dark' ? '#A8C7FA' : primaryColor,
            color: mode === 'dark' ? '#041E49' : '#FFFFFF',
          }}
          className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full shadow-xs"
        >
          <Check className="size-2.5 stroke-[3]" aria-hidden="true" />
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
  const activePresetId = detectActivePresetId(theme, currentMode);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    () => activePresetId ?? 'chrome-blue',
  );
  const [customSeed, setCustomSeed] = useState('#0B57D0');

  useEffect(() => {
    if (activePresetId) {
      setSelectedPresetId(activePresetId);
    }
  }, [activePresetId]);

  const currentSelectedId = activePresetId ?? selectedPresetId;
  const isCustomActive = currentSelectedId === null;

  const handleModeChange = (nextMode: PaletteMode) => {
    if (nextMode === currentMode) {
      return;
    }
    if (isCustomActive) {
      onChange(buildThemeFromSeed(customSeed, nextMode, theme));
    } else {
      const targetId = currentSelectedId ?? 'chrome-blue';
      setSelectedPresetId(targetId);
      onChange(applyChromePreset(targetId, nextMode, theme));
    }
  };

  const handlePresetClick = (presetId: string) => {
    setSelectedPresetId(presetId);
    onChange(applyChromePreset(presetId, currentMode, theme));
  };

  const handleCustomColor = (seed: string) => {
    setSelectedPresetId(null);
    setCustomSeed(seed);
    onChange(buildThemeFromSeed(seed, currentMode, theme));
  };

  return (
    <div className="mt-4 space-y-4">
      <div
        role="group"
        aria-label="Chế độ sáng hoặc tối"
        className={`flex rounded-full border p-1 ${
          currentMode === 'dark' ? 'border-slate-700 bg-[#161B22]' : 'border-slate-200 bg-white'
        }`}
      >
        {MODES.map(({ mode: value, label, icon: Icon }) => {
          const isActive = currentMode === value;
          const inactiveClass =
            currentMode === 'dark'
              ? 'text-slate-400 hover:text-white hover:bg-slate-800'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100';

          return (
            <button
              key={value}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleModeChange(value)}
              style={
                isActive
                  ? {
                      background: value === 'dark' ? '#A8C7FA' : theme.primary,
                      color: value === 'dark' ? '#041E49' : '#FFFFFF',
                    }
                  : undefined
              }
              className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                isActive ? 'shadow-xs' : inactiveClass
              }`}
            >
              {isActive ? (
                <Check className="size-4 stroke-[2.5]" aria-hidden="true" />
              ) : (
                <Icon className="size-4" aria-hidden="true" />
              )}
              {label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 lg:grid-cols-8">
        {CHROME_PALETTES.map((preset) => {
          const swatch = preset[currentMode].swatch;
          const isSelected = currentSelectedId === preset.id;
          const primaryColor = preset[currentMode].primary;
          return (
            <Swatch
              key={preset.id}
              label={preset.label}
              selected={isSelected}
              swatch={swatch}
              primaryColor={primaryColor}
              mode={currentMode}
              onClick={() => handlePresetClick(preset.id)}
            />
          );
        })}
        <label
          title="Màu tùy chọn"
          style={
            isCustomActive
              ? {
                  boxShadow: `0 0 0 2px ${currentMode === 'dark' ? '#93B4E8' : theme.primary}`,
                  backgroundColor: currentMode === 'dark' ? '#282E36' : `${theme.primary}18`,
                }
              : undefined
          }
          className={`relative flex aspect-square cursor-pointer items-center justify-center rounded-2xl p-2.5 transition-all outline-none ${
            isCustomActive
              ? ''
              : currentMode === 'dark'
                ? 'bg-[#1E242B] focus-within:ring-2 focus-within:ring-blue-400 hover:bg-[#282E36]'
                : 'bg-[#F0F4F9] focus-within:ring-2 focus-within:ring-blue-500 hover:bg-[#E2E8F0]'
          }`}
        >
          <span
            className="flex size-full items-center justify-center rounded-full border border-black/10 shadow-2xs dark:border-white/15"
            style={{
              background: !isCustomActive
                ? currentMode === 'dark'
                  ? '#1A3B66'
                  : theme.primary
                : theme.primary,
            }}
          >
            <Pipette
              className={`size-4 ${currentMode === 'dark' ? 'text-[#A8C7FA]' : 'text-white'}`}
              aria-hidden="true"
            />
          </span>
          {isCustomActive && (
            <span
              style={{
                background: currentMode === 'dark' ? '#A8C7FA' : theme.primary,
                color: currentMode === 'dark' ? '#041E49' : '#FFFFFF',
              }}
              className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full shadow-xs"
            >
              <Check className="size-2.5 stroke-[3]" aria-hidden="true" />
            </span>
          )}
          <input
            type="color"
            aria-label="Chọn màu tùy chọn"
            value={customSeed}
            onChange={(event) => handleCustomColor(event.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}
