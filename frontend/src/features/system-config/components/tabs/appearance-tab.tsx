'use client';

import { ChevronDown, Moon, RotateCcw, Sun } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import {
  applyChromePreset,
  buildThemeFromSeed,
  CHROME_PALETTES,
  detectActivePresetId,
  detectPaletteMode,
  type PaletteMode,
} from '../../lib/appearance-palette';
import { DEFAULT_APPEARANCE_THEME } from '../../lib/appearance-theme';
import type { AppearanceTheme } from '../../types/appearance-theme.types';
import { AppearanceAdvancedColors } from './appearance-advanced-colors';
import { AppearanceFontSection } from './appearance-font-section';
import { AppearanceCompactPalette } from './appearance-quick-palette';
import { AppearanceWorkspacePreview } from './appearance-workspace-preview';

const MODES = [
  { id: 'light', label: 'Sáng', icon: Sun },
  { id: 'dark', label: 'Tối', icon: Moon },
] as const;

export function AppearanceTab({
  theme,
  onChange,
}: {
  theme: AppearanceTheme;
  onChange: (theme: AppearanceTheme, replaceColors?: boolean) => void;
}) {
  const [previewFont, setPreviewFont] = useState(theme.fontFamily);
  const [isPaletteExpanded, setIsPaletteExpanded] = useState(true);
  const [draftTheme, setDraftTheme] = useState(theme);
  const [prevTheme, setPrevTheme] = useState(theme);

  if (theme.fontFamily !== prevTheme.fontFamily) {
    setPreviewFont(theme.fontFamily);
  }

  if (theme !== prevTheme) {
    const nextDraft = { ...draftTheme };
    (Object.keys(theme) as Array<keyof AppearanceTheme>).forEach((key) => {
      if (theme[key] !== prevTheme[key]) {
        (nextDraft as Record<keyof AppearanceTheme, unknown>)[key] = theme[key];
      }
    });
    setPrevTheme(theme);
    setDraftTheme(nextDraft);
  }

  const currentMode = detectPaletteMode(theme);
  // The default blue and the Chrome preset have different borders and row hover colors.
  const defaultColors = (
    Object.keys(DEFAULT_APPEARANCE_THEME) as Array<keyof AppearanceTheme>
  ).every(
    (key) =>
      key === 'fontFamily' ||
      key === 'baseFontSize' ||
      theme[key].toUpperCase() === DEFAULT_APPEARANCE_THEME[key].toUpperCase(),
  );
  const activePresetId = defaultColors ? 'chrome-blue' : detectActivePresetId(theme, currentMode);
  const paletteLabel = defaultColors
    ? 'Xanh dương mặc định'
    : (CHROME_PALETTES.find((preset) => preset.id === activePresetId)?.label ?? 'Màu tùy chọn');

  const handleModeSwitch = (mode: PaletteMode) => {
    if (mode === currentMode) {
      return;
    }
    const next =
      activePresetId === null
        ? buildThemeFromSeed(theme.primary, mode, theme)
        : applyChromePreset(activePresetId, mode, theme);
    setDraftTheme(next);
    onChange(next, true);
  };

  const resetColors = () => {
    const next = {
      ...DEFAULT_APPEARANCE_THEME,
      fontFamily: theme.fontFamily,
      baseFontSize: theme.baseFontSize,
    };
    setDraftTheme(next);
    onChange(next, true);
  };

  return (
    <div className="@container/settings space-y-6">
      <div className="grid min-w-0 gap-6 @min-[42rem]/settings:grid-cols-12 @min-[60rem]/settings:gap-8">
        <div className="divide-line/70 @container/controls min-w-0 divide-y @min-[42rem]/settings:col-span-6">
          <section className="flex flex-wrap items-center justify-between gap-3 pb-5">
            <h2 className="text-fg text-base font-semibold">Chế độ hiển thị</h2>
            <div
              role="group"
              aria-label="Chế độ giao diện"
              className="bg-surface-2 inline-flex items-center gap-1 rounded-full p-1 @max-[20rem]/controls:w-full"
            >
              {MODES.map(({ id, label, icon: Icon }) => (
                <Button
                  key={id}
                  type="button"
                  variant="drive-ghost"
                  shape="pill"
                  size="pill-sm"
                  aria-pressed={currentMode === id}
                  onClick={() => handleModeSwitch(id)}
                  className={cn(
                    'min-w-20 flex-1',
                    currentMode === id
                      ? 'bg-surface text-accent hover:bg-surface shadow-xs'
                      : 'text-fg-muted',
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {label}
                </Button>
              ))}
            </div>
          </section>

          <section className="py-4">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <h2>
                <button
                  type="button"
                  aria-expanded={isPaletteExpanded}
                  aria-controls="appearance-palette"
                  onClick={() => setIsPaletteExpanded((value) => !value)}
                  className="text-fg hover:text-accent focus-visible:outline-accent flex min-h-9 cursor-pointer items-center gap-2 rounded-lg text-base font-semibold focus-visible:outline-2"
                >
                  Bảng màu
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      'text-fg-muted size-4 transition-transform',
                      isPaletteExpanded && 'rotate-180',
                    )}
                  />
                </button>
              </h2>
              <Button
                type="button"
                variant="drive-ghost"
                shape="pill"
                size="sm"
                className="text-fg-muted h-9 text-xs"
                aria-label="Đặt lại bảng màu"
                onClick={resetColors}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Đặt lại
              </Button>
            </div>
            <p className="text-fg-muted flex flex-wrap items-center gap-2 text-xs">
              {paletteLabel}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{theme.primary.toUpperCase()}</span>
            </p>
            <div id="appearance-palette" hidden={!isPaletteExpanded} className="mt-4">
              <AppearanceCompactPalette
                activePresetId={activePresetId}
                theme={theme}
                onChange={(next) => {
                  setDraftTheme(next);
                  onChange(next, true);
                }}
              />
            </div>
          </section>

          <div className="pt-4">
            <AppearanceFontSection
              theme={theme}
              previewFont={previewFont}
              onPreviewFontChange={setPreviewFont}
              onChange={(patch) => onChange({ ...theme, ...patch })}
            />
          </div>
        </div>

        <div className="grid min-w-0 @min-[42rem]/settings:col-span-6">
          <AppearanceWorkspacePreview theme={draftTheme} previewFont={previewFont} />
        </div>
      </div>

      <AppearanceAdvancedColors
        theme={theme}
        draft={draftTheme}
        onDraftChange={setDraftTheme}
        onChange={onChange}
      />
    </div>
  );
}
