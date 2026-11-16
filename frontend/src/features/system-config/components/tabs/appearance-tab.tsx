'use client';

import { Check, ChevronDown, Moon, RotateCcw, Save, SlidersHorizontal, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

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
  type ColorKey,
  type ColorSectionConfig,
  type ColorSectionId,
  ResetButton,
  TOAST_FIELDS,
} from './appearance-color-fields';
import { AppearanceFontSection } from './appearance-font-section';
import { InteractiveColorPreview, type ToastMode } from './appearance-preview';
import { AppearanceQuickPalette } from './appearance-quick-palette';

const TOAST_MODE_OPTIONS: ReadonlyArray<{ label: string; value: ToastMode }> = [
  { value: 'success', label: 'Thành công' },
  { value: 'info', label: 'Thông tin' },
  { value: 'warning', label: 'Cảnh báo' },
  { value: 'error', label: 'Lỗi' },
];

const ALL_TOAST_KEYS: ColorKey[] = Object.values(TOAST_FIELDS)
  .flat()
  .map((field) => field.key);

function getSectionKeys(section: ColorSectionConfig): ColorKey[] {
  return section.id === 'toast' ? ALL_TOAST_KEYS : section.fields.map((field) => field.key);
}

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
  onChange: (theme: AppearanceTheme, replaceColors?: boolean) => void;
}) {
  const [toastMode, setToastMode] = useState<ToastMode>('success');
  const [fontFamilyInput, setFontFamilyInput] = useState(theme.fontFamily);
  const [prevThemeFont, setPrevThemeFont] = useState(theme.fontFamily);
  const [fontStatus, setFontStatus] = useState('');
  const [isLoadingFont, setIsLoadingFont] = useState(false);
  const [isPaletteExpanded, setIsPaletteExpanded] = useState(true);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [draftTheme, setDraftTheme] = useState(theme);
  const [prevTheme, setPrevTheme] = useState(theme);
  const [savedSectionId, setSavedSectionId] = useState<ColorSectionId | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (theme.fontFamily !== prevThemeFont) {
    setPrevThemeFont(theme.fontFamily);
    setFontFamilyInput(theme.fontFamily);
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

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) {
        clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const currentMode: PaletteMode = detectPaletteMode(theme);
  const activePresetId = detectActivePresetId(theme, currentMode);
  const isCustomActive = activePresetId === null;

  const colorSections: ColorSectionConfig[] = [
    ...COLOR_SECTIONS,
    {
      id: 'toast',
      title: 'Thông báo (Toast)',
      description: 'Nhấp vào màu ở các mũi tên chỉ nền, chữ hoặc viền để mở bộ chọn màu.',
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
    const next = isCustomActive
      ? buildThemeFromSeed(theme.primary, mode, theme)
      : applyChromePreset(activePresetId ?? 'chrome-blue', mode, theme);
    setDraftTheme(next);
    onChange(next, true);
  };

  const resetColors = () => {
    const next = {
      ...theme,
      ...Object.fromEntries(
        (Object.keys(DEFAULT_APPEARANCE_THEME) as Array<keyof AppearanceTheme>)
          .filter((k) => k !== 'fontFamily' && k !== 'baseFontSize')
          .map((k) => [k, DEFAULT_APPEARANCE_THEME[k]]),
      ),
    };
    setDraftTheme(next);
    onChange(next, true);
  };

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
              Phối lại màu cho tất cả thành phần trong giao diện cá nhân
            </p>
          </div>
          <div className="border-line bg-surface-2 inline-flex items-center gap-1 self-start rounded-full border p-1">
            <button
              type="button"
              onClick={() => handleModeSwitch('light')}
              aria-pressed={currentMode === 'light'}
              className={`inline-flex min-w-[84px] cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                currentMode === 'light'
                  ? 'bg-surface text-accent shadow-xs'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Sun className="size-4 shrink-0" />
              <span>Sáng</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('dark')}
              aria-pressed={currentMode === 'dark'}
              className={`inline-flex min-w-[84px] cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                currentMode === 'dark'
                  ? 'bg-surface text-accent shadow-xs'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Moon className="size-4 shrink-0" />
              <span>Tối</span>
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
                shape="pill"
                size="sm"
                onClick={resetColors}
                className="rounded-full px-3.5 text-xs font-medium"
              >
                <RotateCcw className="size-3.5" />
                Đặt lại về mặc định
              </Button>
              <Button
                type="button"
                variant="ghost"
                shape="pill"
                size="sm"
                onClick={() => setIsPaletteExpanded((v) => !v)}
                className="rounded-full px-3.5 text-xs"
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
              <AppearanceQuickPalette
                theme={theme}
                onChange={(next) => {
                  setDraftTheme(next);
                  onChange(next, true);
                }}
              />

              <div className="border-line/60 mt-4 flex flex-col border-t pt-3">
                <Button
                  type="button"
                  variant="outline"
                  shape="pill"
                  size="sm"
                  aria-expanded={isAdvancedOpen}
                  aria-controls="appearance-advanced-colors"
                  onClick={() => setIsAdvancedOpen((open) => !open)}
                  className="border-accent/40 text-accent hover:bg-accent-soft/50 hover:text-accent w-fit max-w-full gap-1.5 self-start rounded-full px-3.5 text-xs font-semibold"
                >
                  <SlidersHorizontal className="size-3.5 shrink-0" />
                  <span className="sm:hidden">Tùy chỉnh chuyên sâu</span>
                  <span className="hidden sm:inline">Điều chỉnh chuyên sâu theo thành phần</span>
                  <ChevronDown
                    className={`size-3.5 shrink-0 transition-transform ${isAdvancedOpen ? 'rotate-180' : ''}`}
                  />
                </Button>

                {isAdvancedOpen && (
                  <div id="appearance-advanced-colors" className="mt-4 grid gap-4">
                    {colorSections.map((section) => {
                      const sectionKeys = getSectionKeys(section);
                      const hasChanges = sectionKeys.some(
                        (key) => draftTheme[key].toUpperCase() !== theme[key].toUpperCase(),
                      );
                      const isSaved = savedSectionId === section.id && !hasChanges;
                      let saveVariant: 'drive-primary' | 'drive-tonal' | 'outline' = 'outline';
                      if (hasChanges) {
                        saveVariant = 'drive-primary';
                      } else if (isSaved) {
                        saveVariant = 'drive-tonal';
                      }

                      const handleSaveSection = () => {
                        const patch = Object.fromEntries(
                          sectionKeys.map((key) => [key, draftTheme[key]]),
                        ) as Partial<AppearanceTheme>;
                        onChange({ ...theme, ...patch });
                        setSavedSectionId(section.id);
                        if (savedTimerRef.current) {
                          clearTimeout(savedTimerRef.current);
                        }
                        savedTimerRef.current = setTimeout(() => setSavedSectionId(null), 1500);
                      };

                      const handleResetSection = () => {
                        const defaultPatch = Object.fromEntries(
                          sectionKeys.map((key) => [key, DEFAULT_APPEARANCE_THEME[key]]),
                        ) as Partial<AppearanceTheme>;
                        setDraftTheme((prev) => ({ ...prev, ...defaultPatch }));
                        onChange({ ...theme, ...defaultPatch });
                        if (savedSectionId === section.id) {
                          setSavedSectionId(null);
                        }
                      };

                      return (
                        <section
                          key={section.id}
                          className="border-line bg-surface rounded-xl border p-4 shadow-2xs sm:p-5"
                        >
                          <div className="border-line flex flex-wrap items-start justify-between gap-3 border-b pb-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <h3 className="text-fg text-sm font-semibold">{section.title}</h3>
                                {section.id === 'toast' && (
                                  <div
                                    role="group"
                                    aria-label="Loại thông báo"
                                    className="border-line bg-surface-2 inline-flex flex-wrap items-center gap-0.5 rounded-full border p-0.5"
                                  >
                                    {TOAST_MODE_OPTIONS.map((option) => {
                                      const active = toastMode === option.value;
                                      return (
                                        <button
                                          key={option.value}
                                          type="button"
                                          aria-pressed={active}
                                          onClick={() => setToastMode(option.value)}
                                          className={`cursor-pointer rounded-full px-2.5 py-1 text-xs transition-all ${
                                            active
                                              ? 'bg-surface text-accent font-semibold shadow-2xs'
                                              : 'text-fg-muted hover:text-fg'
                                          }`}
                                        >
                                          {option.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                              <p className="text-fg-muted text-xs">{section.description}</p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <ResetButton label="Đặt lại" onClick={handleResetSection} />
                              <Button
                                type="button"
                                variant={saveVariant}
                                shape="pill"
                                size="sm"
                                disabled={!hasChanges && !isSaved}
                                onClick={handleSaveSection}
                                className="gap-1.5 rounded-full px-3.5"
                              >
                                {isSaved ? (
                                  <>
                                    <Check aria-hidden="true" className="size-3.5" />
                                    Đã lưu
                                  </>
                                ) : (
                                  <>
                                    <Save aria-hidden="true" className="size-3.5" />
                                    Lưu
                                  </>
                                )}
                              </Button>
                            </div>
                          </div>

                          <InteractiveColorPreview
                            sectionId={section.id}
                            theme={draftTheme}
                            toastMode={toastMode}
                            fields={section.fields}
                            onChangeColor={(key, val) =>
                              setDraftTheme((prev) => ({ ...prev, [key]: val }))
                            }
                          />
                        </section>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ROW 3: Font chữ (Standard Fonts & Custom Google Font) */}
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
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-full px-2 py-1.5 transition-all ${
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
