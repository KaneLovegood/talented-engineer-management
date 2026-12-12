'use client';

import { Check, Pipette } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

import {
  applyChromePreset,
  buildThemeFromSeed,
  CHROME_PALETTES,
  detectActivePresetId,
  detectPaletteMode,
  type PaletteMode,
} from '../../lib/appearance-palette';
import type { AppearanceTheme } from '../../types/appearance-theme.types';

function CompactSwatch({
  label,
  primary,
  secondary,
  selected,
  onSelect,
}: {
  label: string;
  primary: string;
  secondary: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={selected}
      onClick={onSelect}
      className="group focus-visible:outline-fg grid min-h-10 min-w-0 cursor-pointer place-items-center rounded-full focus-visible:outline-2 disabled:cursor-wait"
    >
      <span
        className={cn(
          'relative grid aspect-square w-full max-w-10 place-items-center overflow-hidden rounded-full transition-transform motion-safe:group-hover:scale-105 motion-safe:group-active:scale-95',
          selected && 'ring-accent ring-offset-surface ring-2 ring-offset-2',
        )}
        style={{ backgroundColor: primary }}
      >
        <span
          aria-hidden="true"
          className="absolute top-[70%] -right-1/2 h-full w-[180%] -rotate-45"
          style={{ backgroundColor: secondary }}
        />
        {selected && (
          <Check
            className="text-accent-on relative size-5 rounded-full p-0.5 stroke-[3]"
            style={{ backgroundColor: primary }}
            aria-hidden="true"
          />
        )}
      </span>
    </button>
  );
}

export function AppearanceCompactPalette({
  theme,
  activePresetId,
  onChange,
}: {
  theme: AppearanceTheme;
  activePresetId: string | null;
  onChange: (theme: AppearanceTheme) => void;
}) {
  const currentMode = detectPaletteMode(theme);
  const isCustomActive = activePresetId === null;
  const [custom, setCustom] = useState<{ seed: string; primary: string } | null>(null);
  const handleCustomColor = (seed: string) => {
    const next = buildThemeFromSeed(seed, currentMode, theme);
    // Preserve the picker position when the palette adjusts the seed's lightness.
    setCustom({ seed, primary: next.primary });
    onChange(next);
  };

  return (
    <div
      role="group"
      aria-label="Chọn bảng màu"
      className="grid grid-cols-4 gap-x-2 gap-y-3 p-1 @min-[20rem]/controls:grid-cols-8"
    >
      {CHROME_PALETTES.map((preset) => (
        <CompactSwatch
          key={preset.id}
          label={preset.label}
          primary={preset[currentMode].primary}
          secondary={preset[currentMode].swatch.bottomRight}
          selected={activePresetId === preset.id}
          onSelect={() => onChange(applyChromePreset(preset.id, currentMode, theme))}
        />
      ))}
      <label
        title="Màu tùy chọn"
        className="focus-within:outline-fg relative grid min-h-10 cursor-pointer place-items-center rounded-full focus-within:outline-2"
      >
        <span
          className={cn(
            'grid aspect-square w-full max-w-10 place-items-center rounded-full border transition-colors',
            isCustomActive
              ? 'border-accent bg-accent text-accent-on ring-accent ring-offset-surface ring-2 ring-offset-2'
              : 'border-line-strong text-fg-muted hover:bg-surface-2 border-dashed',
          )}
        >
          <Pipette className="size-4" aria-hidden="true" />
        </span>
        <input
          type="color"
          aria-label="Chọn màu tùy chọn"
          value={
            isCustomActive && custom?.primary === theme.primary ? custom.seed : theme.primary
          }
          onChange={(event) => handleCustomColor(event.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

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
      className={`relative flex aspect-square cursor-pointer items-center justify-center rounded-full p-2.5 transition-all outline-none ${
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
          className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full shadow-xs"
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
  columnsClassName = 'grid-cols-4 gap-2.5 sm:grid-cols-6 lg:grid-cols-8',
}: {
  theme: AppearanceTheme;
  onChange: (theme: AppearanceTheme) => void;
  columnsClassName?: string;
}) {
  const currentMode = detectPaletteMode(theme);
  const activePresetId = detectActivePresetId(theme, currentMode);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    () => activePresetId ?? 'chrome-blue',
  );
  const [customSeed, setCustomSeed] = useState(() => theme.primary || '#0B57D0');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (activePresetId) {
      setSelectedPresetId(activePresetId);
    } else {
      setSelectedPresetId(null);
      if (theme.primary) {
        setCustomSeed(theme.primary);
      }
    }
  }, [activePresetId, theme.primary]);

  const currentSelectedId = activePresetId ?? selectedPresetId;
  const isCustomActive = currentSelectedId === null;

  const handlePresetClick = (presetId: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setSelectedPresetId(presetId);
    onChange(applyChromePreset(presetId, currentMode, theme));
  };

  const handleCustomColor = (seed: string) => {
    setSelectedPresetId(null);
    setCustomSeed(seed);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      onChange(buildThemeFromSeed(seed, currentMode, theme));
    }, 300);
  };

  return (
    <div className="space-y-4">
      <div className={`grid ${columnsClassName}`}>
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
                  boxShadow: `0 0 0 2px ${currentMode === 'dark' ? '#93B4E8' : customSeed}`,
                  backgroundColor: currentMode === 'dark' ? '#282E36' : `${customSeed}18`,
                }
              : undefined
          }
          className={`relative flex aspect-square cursor-pointer items-center justify-center rounded-full p-2.5 transition-all outline-none ${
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
              background: isCustomActive
                ? customSeed
                : currentMode === 'dark'
                  ? '#1A3B66'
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
                background: currentMode === 'dark' ? '#A8C7FA' : customSeed,
                color: currentMode === 'dark' ? '#041E49' : '#FFFFFF',
              }}
              className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full shadow-xs"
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
