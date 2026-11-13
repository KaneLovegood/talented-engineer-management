'use client';

import { ChevronDown, Moon, RotateCcw, SlidersHorizontal, Sun } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

import {
  applyChromePreset,
  buildThemeFromSeed,
  detectActivePresetId,
  detectPaletteMode,
  type PaletteMode,
} from '../../lib/appearance-palette';
import { DEFAULT_APPEARANCE_THEME, loadGoogleFontFamily } from '../../lib/appearance-theme';
import type { AppearanceTheme } from '../../types/appearance-theme.types';
import {
  COLOR_SECTIONS,
  ColorFieldRow,
  ResetButton,
  TOAST_FIELDS,
} from './appearance-color-fields';
import { AppearanceFontSection } from './appearance-font-section';
import type { ToastMode } from './appearance-preview';
import { AppearanceQuickPalette } from './appearance-quick-palette';

const FONT_SIZES = [
  { size: 12, label: 'Nhỏ' },
  { size: 14, label: 'Vừa' },
  { size: 16, label: 'Chuẩn' },
  { size: 18, label: 'Lớn' },
  { size: 20, label: 'Cực lớn' },
] as const;

function getFontSizeLabel(size: number): string {
  return FONT_SIZES.find((s) => s.size === size)?.label ?? (size <= 15 ? 'Vừa' : 'Lớn');
}

export function AppearanceTab({
  theme,
  onChange,
}: {
  theme: AppearanceTheme;
  onChange: (theme: AppearanceTheme) => void;
}) {
  const [toastMode, setToastMode] = useState<ToastMode>('success');
  const [fontFamilyInput, setFontFamilyInput] = useState(theme.fontFamily);
  const [prevThemeFont, setPrevThemeFont] = useState(theme.fontFamily);
  const [fontStatus, setFontStatus] = useState('');
  const [isLoadingFont, setIsLoadingFont] = useState(false);
  const [isPaletteExpanded, setIsPaletteExpanded] = useState(true);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

  if (theme.fontFamily !== prevThemeFont) {
    setPrevThemeFont(theme.fontFamily);
    setFontFamilyInput(theme.fontFamily);
  }

  const currentMode: PaletteMode = detectPaletteMode(theme);
  const activePresetId = detectActivePresetId(theme, currentMode);
  const isCustomActive = activePresetId === null;

  const colorSections = [
    ...COLOR_SECTIONS,
    {
      title: 'Toast',
      description: 'Màu thông báo theo loại được chọn.',
      fields: TOAST_FIELDS[toastMode],
    },
  ];

  const update = <K extends keyof AppearanceTheme>(key: K, value: AppearanceTheme[K]) => {
    onChange({ ...theme, [key]: value });
  };

  const handleModeSwitch = (mode: PaletteMode) => {
    if (mode === currentMode) {
      return;
    }
    if (isCustomActive) {
      onChange(buildThemeFromSeed(theme.primary, mode, theme));
    } else {
      onChange(applyChromePreset(activePresetId ?? 'chrome-blue', mode, theme));
    }
  };

  const resetColors = () =>
    onChange({
      ...theme,
      ...Object.fromEntries(
        (Object.keys(DEFAULT_APPEARANCE_THEME) as Array<keyof AppearanceTheme>)
          .filter((k) => k !== 'fontFamily' && k !== 'baseFontSize')
          .map((k) => [k, DEFAULT_APPEARANCE_THEME[k]]),
      ),
    });

  const resetTypography = () =>
    onChange({
      ...theme,
      fontFamily: DEFAULT_APPEARANCE_THEME.fontFamily,
      baseFontSize: DEFAULT_APPEARANCE_THEME.baseFontSize,
    });

  const confirmFontFamily = async (name?: string) => {
    const next = (name ?? fontFamilyInput).trim();
    if (!next) {
      return;
    }
    setFontFamilyInput(next);
    setIsLoadingFont(true);
    setFontStatus('Đang kiểm tra font…');
    try {
      await loadGoogleFontFamily(next);
      update('fontFamily', next);
      setFontStatus(`Đã áp dụng font ${next} thành công.`);
    } catch (error) {
      setFontFamilyInput(theme.fontFamily);
      setFontStatus(error instanceof Error ? error.message : 'Không thể tải font này.');
    } finally {
      setIsLoadingFont(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Google Chrome Settings Style Container */}
      <div className="border-line bg-surface divide-line/60 divide-y overflow-hidden rounded-2xl border shadow-xs">
        {/* ROW 1: Chế độ hiển thị (Sáng / Tối) */}
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-1">
            <h2 className="text-fg text-base font-semibold">Chế độ giao diện</h2>
            <p className="text-fg-muted text-sm">
              Tùy chỉnh tông màu Sáng hoặc Tối cho toàn bộ hệ thống
            </p>
          </div>
          <div className="border-line bg-surface-2 inline-flex items-center gap-1 rounded-full border p-1">
            <button
              type="button"
              onClick={() => handleModeSwitch('light')}
              aria-pressed={currentMode === 'light'}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                currentMode === 'light'
                  ? 'bg-surface text-accent shadow-xs'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Sun className="size-4" />
              Sáng
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('dark')}
              aria-pressed={currentMode === 'dark'}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                currentMode === 'dark'
                  ? 'bg-surface text-accent shadow-xs'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Moon className="size-4" />
              Tối
            </button>
          </div>
        </div>

        {/* ROW 2: Chủ đề màu sắc (Google Chrome Palette) */}
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <h2 className="text-fg text-base font-semibold">Chủ đề & Bảng màu</h2>
                <span
                  className="size-3 rounded-full border border-black/10 shadow-2xs"
                  style={{ backgroundColor: theme.primary }}
                  title="Màu chính hiện tại"
                />
              </div>
              <p className="text-fg-muted text-sm">Tuỳ chỉnh màu sắc theo sở thích của bạn</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetColors}
                className="rounded-full text-xs font-medium"
              >
                <RotateCcw className="size-3.5" />
                Đặt lại về mặc định
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsPaletteExpanded((v) => !v)}
                className="rounded-full text-xs"
                aria-expanded={isPaletteExpanded}
              >
                {isPaletteExpanded ? 'Thu gọn' : 'Tùy chỉnh màu'}
                <ChevronDown
                  className={`size-3.5 transition-transform ${isPaletteExpanded ? 'rotate-180' : ''}`}
                />
              </Button>
            </div>
          </div>

          {isPaletteExpanded && (
            <div className="border-line/60 bg-surface-2/40 mt-3 rounded-xl border p-4 sm:p-5">
              <AppearanceQuickPalette theme={theme} onChange={onChange} />

              <div className="border-line/60 mt-4 border-t pt-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-expanded={isAdvancedOpen}
                  aria-controls="appearance-advanced-colors"
                  onClick={() => setIsAdvancedOpen((open) => !open)}
                  className="text-fg-muted hover:text-fg gap-1.5 rounded-lg text-xs"
                >
                  <SlidersHorizontal className="size-3.5" />
                  Điều chỉnh chuyên sâu từng mã màu
                  <ChevronDown
                    className={`size-3.5 transition-transform ${isAdvancedOpen ? 'rotate-180' : ''}`}
                  />
                </Button>

                {isAdvancedOpen && (
                  <div id="appearance-advanced-colors" className="mt-4 grid gap-4">
                    {colorSections.map((section) => (
                      <section
                        key={section.title}
                        className="border-line bg-surface rounded-xl border p-4 shadow-2xs"
                      >
                        <div className="border-line flex items-center justify-between gap-2 border-b pb-3">
                          {section.title === 'Toast' ? (
                            <div className="flex min-w-0 items-center gap-3">
                              <h3 className="text-fg text-sm font-semibold">Thông báo</h3>
                              <select
                                aria-label="Loại thông báo"
                                value={toastMode}
                                onChange={(e) => setToastMode(e.target.value as ToastMode)}
                                className="border-line bg-surface h-8 rounded-md border px-2 text-xs outline-none"
                              >
                                <option value="success">Thành công</option>
                                <option value="info">Thông tin</option>
                                <option value="warning">Cảnh báo</option>
                                <option value="error">Lỗi</option>
                              </select>
                            </div>
                          ) : (
                            <h3 className="text-fg text-sm font-semibold">{section.title}</h3>
                          )}
                          <ResetButton
                            label="Đặt lại"
                            onClick={() =>
                              onChange({
                                ...theme,
                                ...Object.fromEntries(
                                  section.fields.map(({ key }) => [
                                    key,
                                    DEFAULT_APPEARANCE_THEME[key],
                                  ]),
                                ),
                              })
                            }
                          />
                        </div>
                        <div className="divide-line/60 divide-y">
                          {section.fields.map((field) => (
                            <ColorFieldRow
                              key={field.key}
                              field={field}
                              value={theme[field.key]}
                              onChange={(val) => update(field.key, val)}
                            />
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ROW 3: Font chữ hệ thống (Standard Fonts & Custom Google Font) */}
        <AppearanceFontSection
          theme={theme}
          fontFamilyInput={fontFamilyInput}
          fontStatus={fontStatus}
          isLoadingFont={isLoadingFont}
          onFontFamilyInputChange={setFontFamilyInput}
          onConfirmFontFamily={confirmFontFamily}
          onResetStatus={() => setFontStatus('')}
        />

        {/* ROW 4: Cỡ chữ cơ bản (Base Font Size) */}
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-fg text-base font-semibold">Cỡ chữ cơ bản</h2>
              <p className="text-fg-muted text-sm">
                Hiện tại:{' '}
                <span className="text-fg font-semibold">
                  {theme.baseFontSize}px · {getFontSizeLabel(theme.baseFontSize)}
                </span>
              </p>
            </div>
            <ResetButton label="Về cỡ chuẩn (16px)" onClick={resetTypography} />
          </div>

          <div className="border-line/80 bg-surface-2/40 rounded-xl border p-4">
            <div className="px-2">
              <Slider
                aria-label="Cỡ chữ cơ bản"
                thumbAriaLabel="Kéo để điều chỉnh cỡ chữ cơ bản"
                min={12}
                max={20}
                step={2}
                marks={[12, 14, 16, 18, 20]}
                value={theme.baseFontSize}
                onValueChange={(val) => {
                  if (typeof val === 'number') {
                    update('baseFontSize', val);
                  }
                }}
              />
            </div>
            <div className="border-line/60 mt-3 grid grid-cols-5 gap-1.5 border-t pt-2.5">
              {FONT_SIZES.map(({ size, label }) => {
                const isActive = theme.baseFontSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => update('baseFontSize', size)}
                    aria-pressed={isActive}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-lg p-1.5 transition-all ${
                      isActive
                        ? 'bg-accent-soft text-accent ring-accent/30 font-semibold ring-1'
                        : 'text-fg-muted hover:bg-surface hover:text-fg'
                    }`}
                  >
                    <span className="text-xs">{label}</span>
                    <span className="text-[11px] opacity-75">{size}px</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
