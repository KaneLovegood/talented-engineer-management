'use client';

import { Eye, Info, Laptop, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';

import { DEFAULT_APPEARANCE_THEME, loadGoogleFontFamily } from '../../lib/appearance-theme';
import type { AppearanceTheme } from '../../types/appearance-theme.types';
import { AppearancePreview, type PreviewMode, type ToastMode } from './appearance-preview';

type ColorKey = Exclude<keyof AppearanceTheme, 'fontFamily' | 'baseFontSize'>;
interface ColorField {
  description: string;
  key: ColorKey;
  label: string;
}

const COLOR_SECTIONS: Array<{ description: string; fields: ColorField[]; title: string }> = [
  {
    description:
      'Màu thương hiệu dùng cho điểm nhấn, trạng thái đang chọn và các thành phần nổi bật.',
    title: 'Màu thương hiệu',
    fields: [
      { key: 'primary', label: 'Màu chính', description: 'Màu thương hiệu của hệ thống.' },
      {
        key: 'primaryHover',
        label: 'Màu chính khi rê chuột',
        description: 'Màu nhấn khi rê chuột.',
      },
      {
        key: 'primarySoft',
        label: 'Nền màu chính nhạt',
        description: 'Nền tab và vùng được chọn.',
      },
    ],
  },
  {
    description: 'Màu chữ và nền của nút chính, nút phụ trên toàn hệ thống.',
    title: 'Màu nút',
    fields: [
      {
        key: 'primaryForeground',
        label: 'Chữ trên nút chính',
        description: 'Màu chữ của nút chính.',
      },
      { key: 'secondary', label: 'Màu phụ', description: 'Màu của nút và hành động phụ.' },
      {
        key: 'secondaryForeground',
        label: 'Chữ trên nút phụ',
        description: 'Màu chữ của nút phụ.',
      },
    ],
  },
  {
    description: 'Màu nền trang, bề mặt thẻ, chữ và đường viền các thành phần.',
    title: 'Nền, chữ và đường viền',
    fields: [
      { key: 'background', label: 'Nền trang', description: 'Canvas chung của ứng dụng.' },
      { key: 'surface', label: 'Nền thẻ', description: 'Thẻ, hộp thoại và bề mặt chính.' },
      { key: 'surfaceMuted', label: 'Nền phụ', description: 'Nền vùng phụ và hàng dữ liệu.' },
      { key: 'text', label: 'Chữ chính', description: 'Tiêu đề và nội dung chính.' },
      { key: 'textMuted', label: 'Chữ phụ', description: 'Mô tả, nhãn và nội dung phụ.' },
      { key: 'border', label: 'Đường viền', description: 'Đường phân cách và viền điều khiển.' },
    ],
  },
  {
    description: 'Màu tiêu đề bảng, chữ tiêu đề và nền hàng khi rê chuột.',
    title: 'Bảng dữ liệu',
    fields: [
      {
        key: 'tableHeader',
        label: 'Nền header bảng',
        description: 'Header bảng trên toàn hệ thống.',
      },
      {
        key: 'tableHeaderText',
        label: 'Chữ header bảng',
        description: 'Chữ và biểu tượng header.',
      },
      {
        key: 'tableRowHover',
        label: 'Hàng khi rê chuột',
        description: 'Nền hàng đang được trỏ tới.',
      },
    ],
  },
];

const TOAST_FIELDS: Record<ToastMode, ColorField[]> = {
  success: [
    { key: 'toastSuccessBackground', label: 'Nền', description: 'Nền toast thành công.' },
    { key: 'toastSuccessText', label: 'Chữ', description: 'Nội dung toast thành công.' },
    { key: 'toastSuccessBorder', label: 'Viền', description: 'Viền toast thành công.' },
  ],
  info: [
    { key: 'toastInfoBackground', label: 'Nền', description: 'Nền toast thông tin.' },
    { key: 'toastInfoText', label: 'Chữ', description: 'Nội dung toast thông tin.' },
    { key: 'toastInfoBorder', label: 'Viền', description: 'Viền toast thông tin.' },
  ],
  warning: [
    { key: 'toastWarningBackground', label: 'Nền', description: 'Nền toast cảnh báo.' },
    { key: 'toastWarningText', label: 'Chữ', description: 'Nội dung toast cảnh báo.' },
    { key: 'toastWarningBorder', label: 'Viền', description: 'Viền toast cảnh báo.' },
  ],
  error: [
    { key: 'toastErrorBackground', label: 'Nền', description: 'Nền toast lỗi.' },
    { key: 'toastErrorText', label: 'Chữ', description: 'Nội dung toast lỗi.' },
    { key: 'toastErrorBorder', label: 'Viền', description: 'Viền toast lỗi.' },
  ],
};
function ResetButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} className="gap-1.5">
      <RotateCcw aria-hidden="true" className="size-3.5" />
      {label}
    </Button>
  );
}

function ColorFieldRow({
  field,
  value,
  onChange,
}: {
  field: ColorField;
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const isValid = /^#[\da-f]{6}$/i.test(draft);

  return (
    <div className="flex min-w-0 items-center justify-between gap-3 py-2.5">
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
          {field.label}
          <SimpleTooltip content={field.description}>
            <button
              type="button"
              aria-label={`Giải thích ${field.label}`}
              className="hover:text-accent text-slate-500"
            >
              <Info className="size-3.5" />
            </button>
          </SimpleTooltip>
        </span>
        <span className="mt-0.5 block text-xs text-slate-500">{field.description}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <input
          aria-label={`Chọn màu ${field.label}`}
          type="color"
          value={isValid ? draft : value}
          onChange={(event) => {
            const next = event.target.value.toUpperCase();
            setDraft(next);
            onChange(next);
          }}
          className="size-9 cursor-pointer rounded-md border border-slate-200 bg-white p-1"
        />
        <input
          aria-label={`Mã màu ${field.label}`}
          value={draft}
          onChange={(event) => {
            const next = event.target.value.toUpperCase();
            setDraft(next);
            if (/^#[\da-f]{6}$/i.test(next)) {
              onChange(next);
            }
          }}
          onBlur={() => {
            if (!isValid) {
              setDraft(value);
            }
          }}
          maxLength={7}
          className="h-9 w-[5.75rem] rounded-md border border-slate-200 bg-white px-2 font-mono text-xs uppercase outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-700/20"
        />
      </span>
    </div>
  );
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

  const confirmFontFamily = async () => {
    const next = fontFamilyInput.trim();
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
                  list="appearance-font-options"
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
                  placeholder="Nhập tên font hoặc chọn font có sẵn"
                  className="h-10 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-3 font-normal outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-700/20"
                />
                <datalist id="appearance-font-options">
                  <option value="Be Vietnam Pro" />
                  <option value="Arial" />
                  <option value="Georgia" />
                  <option value="system-ui" />
                </datalist>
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
              <span role="status" className="block min-h-4 text-xs font-normal text-slate-500">
                {fontStatus ||
                  'Font Google được tải khi xác nhận và tên font sẽ lưu cùng cấu hình hệ thống.'}
              </span>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-slate-800">
              Cỡ chữ cơ bản{' '}
              <span className="font-mono text-xs text-slate-500">{theme.baseFontSize}px</span>
              <input
                aria-label="Cỡ chữ cơ bản"
                type="range"
                min="12"
                max="20"
                step="1"
                value={theme.baseFontSize}
                onChange={(event) => update('baseFontSize', Number(event.target.value))}
                className="h-10 w-full accent-blue-800"
              />
              <span className="flex justify-between text-xs font-normal text-slate-500">
                <span>12 px</span>
                <span>20 px</span>
              </span>
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Màu sắc</h2>
              <p className="mt-1 text-sm text-slate-500">
                Tùy chỉnh màu thương hiệu, nội dung, bảng và thông báo.
              </p>
            </div>
            <ResetButton label="Đặt lại tất cả" onClick={resetColors} />
          </div>
        </section>

        <div className="grid gap-4">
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
