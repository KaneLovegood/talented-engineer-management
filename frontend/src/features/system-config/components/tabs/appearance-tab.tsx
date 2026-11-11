'use client';

import { ChevronDown, Eye, Info, Laptop, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { SimpleTooltip } from '@/components/ui/tooltip';

import { DEFAULT_APPEARANCE_THEME, loadGoogleFontFamily } from '../../lib/appearance-theme';
import type { AppearanceTheme } from '../../types/appearance-theme.types';
import {
  COLOR_SECTIONS,
  ColorFieldRow,
  ResetButton,
  TOAST_FIELDS,
} from './appearance-color-fields';
import { AppearancePreview, type PreviewMode, type ToastMode } from './appearance-preview';
import { AppearanceQuickPalette } from './appearance-quick-palette';

function getFontSizeLabel(size: number): string {
  if (size <= 13) {
    return 'Nhỏ';
  }
  if (size <= 15) {
    return 'Vừa';
  }
  if (size === 16) {
    return 'Chuẩn';
  }
  if (size <= 18) {
    return 'Lớn';
  }
  return 'Cực lớn';
}

export function AppearanceTab({
  theme,
  onChange,
}: {
  theme: AppearanceTheme;
  onChange: (theme: AppearanceTheme) => void;
}) {
  const [previewMode, setPreviewMode] = useState<PreviewMode>('table');
  const [toastMode, setToastMode] = useState<ToastMode>('success');
  const [fontFamilyInput, setFontFamilyInput] = useState(theme.fontFamily);
  const [fontStatus, setFontStatus] = useState('');
  const [isLoadingFont, setIsLoadingFont] = useState(false);
  const [isFullPreviewOpen, setIsFullPreviewOpen] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const colorSections = [
    ...COLOR_SECTIONS,
    {
      title: 'Toast',
      description: 'Màu thông báo theo loại được chọn.',
      fields: TOAST_FIELDS[toastMode],
    },
  ];

  useEffect(() => setFontFamilyInput(theme.fontFamily), [theme.fontFamily]);

  const update = <K extends keyof AppearanceTheme>(key: K, value: AppearanceTheme[K]) => {
    onChange({ ...theme, [key]: value });
  };
  const resetColors = () =>
    onChange({
      ...theme,
      ...Object.fromEntries(
        (Object.keys(DEFAULT_APPEARANCE_THEME) as Array<keyof AppearanceTheme>)
          .filter((key) => key !== 'fontFamily' && key !== 'baseFontSize')
          .map((key) => [key, DEFAULT_APPEARANCE_THEME[key]]),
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
    setFontFamilyInput(next);
    setIsLoadingFont(true);
    setFontStatus('Đang kiểm tra font…');
    try {
      await loadGoogleFontFamily(next);
      update('fontFamily', next);
      setFontStatus('Font đã sẵn sàng trong bản xem trước.');
    } catch (error) {
      setFontFamilyInput(theme.fontFamily);
      setFontStatus(error instanceof Error ? error.message : 'Không thể tải font này.');
    } finally {
      setIsLoadingFont(false);
    }
  };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(560px,1.1fr)]">
      <div className="space-y-4">
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Font chữ và cỡ chữ</h2>
              <p className="mt-1 text-sm text-slate-500">
                Điều chỉnh kiểu chữ và kích thước trên toàn hệ thống.
              </p>
            </div>
            <ResetButton label="Đặt lại" onClick={resetTypography} />
          </div>
          <div className="mt-4 grid max-w-2xl gap-4">
            <label className="space-y-1.5 text-sm font-medium text-slate-800">
              Font chữ
              <div className="flex gap-2">
                <input
                  aria-label="Tên font chữ"
                  value={fontFamilyInput}
                  onChange={(event) => {
                    setFontFamilyInput(event.target.value);
                    setFontStatus('');
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void confirmFontFamily();
                    }
                  }}
                  placeholder="Nhập tên font Google, ví dụ Roboto"
                  className="h-10 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-3 font-normal outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-700/20"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isLoadingFont}
                  onClick={() => void confirmFontFamily()}
                >
                  {isLoadingFont ? 'Đang tải…' : 'Dùng font'}
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Font gợi ý">
                {['Be Vietnam Pro', 'Roboto', 'Inter', 'Open Sans', 'Arial', 'Georgia'].map(
                  (name) => (
                    <button
                      key={name}
                      type="button"
                      disabled={isLoadingFont}
                      aria-pressed={theme.fontFamily === name}
                      onClick={() => void confirmFontFamily(name)}
                      style={{ fontFamily: `'${name}', sans-serif` }}
                      className={`rounded-full border px-3 py-1 text-xs font-normal transition-colors ${
                        theme.fontFamily === name
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {name}
                    </button>
                  ),
                )}
              </div>
              <span role="status" className="block min-h-4 text-xs font-normal text-slate-500">
                {fontStatus ||
                  'Font Google được tải khi xác nhận và tên font sẽ lưu cùng cấu hình hệ thống.'}
              </span>
            </label>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm font-medium text-slate-800">
                <span>Cỡ chữ cơ bản</span>
                <span className="bg-accent-soft text-accent inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                  {theme.baseFontSize}px · {getFontSizeLabel(theme.baseFontSize)}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 sm:p-4">
                <div className="px-2 sm:px-3">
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

                <div className="mt-2.5 grid grid-cols-5 gap-1.5 border-t border-slate-200/60 pt-2.5">
                  {[
                    { size: 12, label: 'Nhỏ' },
                    { size: 14, label: 'Vừa' },
                    { size: 16, label: 'Chuẩn' },
                    { size: 18, label: 'Lớn' },
                    { size: 20, label: 'Cực lớn' },
                  ].map(({ size, label }) => {
                    const isActive = theme.baseFontSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => update('baseFontSize', size)}
                        aria-pressed={isActive}
                        className={`group flex cursor-pointer flex-col items-center justify-center rounded-lg px-1 py-1.5 text-center transition-all ${
                          isActive
                            ? 'bg-accent-soft text-accent ring-accent/30 font-semibold shadow-2xs ring-1'
                            : 'text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-2xs'
                        }`}
                      >
                        <span className="text-xs leading-tight font-medium">{label}</span>
                        <span
                          className={`font-mono text-[11px] leading-tight transition-colors ${
                            isActive
                              ? 'text-accent font-semibold'
                              : 'text-slate-400 group-hover:text-slate-600'
                          }`}
                        >
                          {size}px
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Màu sắc</h2>
            </div>
            <ResetButton label="Đặt lại tất cả" onClick={resetColors} />
          </div>
          <AppearanceQuickPalette theme={theme} onChange={onChange} />
          <div className="mt-4 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={isAdvancedOpen}
              aria-controls="appearance-advanced-colors"
              onClick={() => setIsAdvancedOpen((open) => !open)}
              className="gap-1.5"
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              Điều chỉnh chuyên sâu
              <ChevronDown
                className={`size-4 transition-transform ${isAdvancedOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </Button>
          </div>
        </section>

        <div id="appearance-advanced-colors" className={isAdvancedOpen ? 'grid gap-4' : 'hidden'}>
          {colorSections.map((section) => (
            <section
              key={section.title}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                {section.title === 'Toast' ? (
                  <div className="flex min-w-0 items-center gap-3">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {'Th\u00f4ng b\u00e1o'}
                    </h3>
                    <SimpleTooltip content={section.description}>
                      <button
                        type="button"
                        aria-label="Giải thích màu thông báo"
                        className="hover:text-accent text-slate-500"
                      >
                        <Info className="size-4" />
                      </button>
                    </SimpleTooltip>
                    <select
                      aria-label={'Lo\u1ea1i th\u00f4ng b\u00e1o c\u1ea7n ch\u1ec9nh m\u00e0u'}
                      value={toastMode}
                      onChange={(event) => setToastMode(event.target.value as ToastMode)}
                      className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-700/20"
                    >
                      <option value="success">{'Th\u00e0nh c\u00f4ng'}</option>
                      <option value="info">{'Th\u00f4ng tin'}</option>
                      <option value="warning">{'C\u1ea3nh b\u00e1o'}</option>
                      <option value="error">{'L\u1ed7i'}</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-semibold text-slate-900">{section.title}</h3>
                    <SimpleTooltip content={section.description}>
                      <button
                        type="button"
                        aria-label={`Giải thích ${section.title}`}
                        className="hover:text-accent text-slate-500"
                      >
                        <Info className="size-4" />
                      </button>
                    </SimpleTooltip>
                  </div>
                )}
                <ResetButton
                  label="Đặt lại"
                  onClick={() =>
                    onChange({
                      ...theme,
                      ...Object.fromEntries(
                        section.fields.map(({ key }) => [key, DEFAULT_APPEARANCE_THEME[key]]),
                      ),
                    })
                  }
                />
              </div>
              <div className="divide-y divide-slate-100">
                {section.fields.map((field) => (
                  <ColorFieldRow
                    key={`${field.key}:${theme[field.key]}`}
                    field={field}
                    value={theme[field.key]}
                    onChange={(value) => update(field.key, value)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <aside className="space-y-3 xl:sticky xl:top-5">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Eye className="size-3.5" aria-hidden="true" /> Xem trước
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Laptop className="size-4" /> Desktop
            </div>
          </div>
          <div className="border-b border-slate-100 px-4 py-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsFullPreviewOpen(true)}
            >
              <Eye className="size-4" /> Xem trước toàn trang
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div className="flex flex-wrap gap-1.5" aria-label="Chọn thành phần xem trước">
              {(
                [
                  ['button', 'Nút'],
                  ['table', 'Bảng'],
                  ['form', 'Biểu mẫu'],
                  ['toast', 'Toast'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={previewMode === mode}
                  onClick={() => setPreviewMode(mode)}
                  className={`focus-visible:ring-accent rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 ${
                    previewMode === mode
                      ? 'bg-accent-soft text-accent'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <AppearancePreview theme={theme} mode={previewMode} toastMode={toastMode} />
        </section>
      </aside>
      {isFullPreviewOpen && (
        <div
          className="fixed inset-0 z-[100] overflow-auto bg-slate-950/50 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Xem trước toàn trang"
        >
          <div className="mx-auto min-h-[calc(100dvh-1.5rem)] max-w-[1440px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:min-h-[calc(100dvh-3rem)]">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Info className="text-accent size-4" /> Bản xem trước toàn trang · chưa áp dụng
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Đóng bản xem trước"
                onClick={() => setIsFullPreviewOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>
            <AppearancePreview theme={theme} mode="page" toastMode={toastMode} />
          </div>
        </div>
      )}
    </div>
  );
}
