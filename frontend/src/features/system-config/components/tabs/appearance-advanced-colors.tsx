'use client';

import { ChevronDown, Save, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { type DrivePillTab, DrivePillTabs } from '@/components/ui/drive-toolbar';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';

import { contrastRatio, DEFAULT_APPEARANCE_THEME } from '../../lib/appearance-theme';
import type {
  AppearanceTheme,
  ColorSectionId,
  ToastMode,
} from '../../types/appearance-theme.types';
import {
  COLOR_SECTIONS,
  type ColorKey,
  type ColorSectionConfig,
  ResetButton,
  TOAST_FIELDS,
} from './appearance-color-fields';
import { InteractiveColorPreview } from './appearance-preview';

const TOAST_MODES = [
  { key: 'success', label: 'Thành công' },
  { key: 'info', label: 'Thông tin' },
  { key: 'warning', label: 'Cảnh báo' },
  { key: 'error', label: 'Lỗi' },
] as const;

const SECTION_LABELS: Record<ColorSectionId, string> = {
  brand: 'Màu nhấn',
  button: 'Nút thao tác',
  sidebar: 'Điều hướng',
  content: 'Tiêu đề và liên kết',
  surface: 'Nền và chữ',
  table: 'Bảng dữ liệu',
  toast: 'Thông báo',
};

const ALL_TOAST_KEYS = Object.values(TOAST_FIELDS)
  .flat()
  .map((field) => field.key);

// Only flag a text/background pair being edited, never block a personal color choice.
type ContrastPair = [ColorKey, ColorKey, string];
const CONTRAST_PAIRS: Record<ColorSectionId, ContrastPair[]> = {
  brand: [
    ['primary', 'primarySoft', 'vùng nhấn'],
    ['primaryForeground', 'primary', 'màu nhấn chính'],
    ['primaryForeground', 'primaryHover', 'màu nhấn khi rê chuột'],
  ],
  button: [
    ['primaryForeground', 'buttonBackground', 'nút chính'],
    ['primaryForeground', 'buttonHover', 'nút chính khi rê chuột'],
    ['secondaryForeground', 'secondary', 'nút phụ'],
    ['secondaryForeground', 'secondaryHover', 'nút phụ khi rê chuột'],
  ],
  sidebar: [
    ['sidebarText', 'sidebarBackground', 'thanh điều hướng'],
    ['sidebarHeading', 'sidebarBackground', 'tiêu đề nhóm'],
    ['sidebarActiveText', 'sidebarActiveBackground', 'mục đang chọn'],
    ['sidebarText', 'sidebarHover', 'mục khi rê chuột'],
  ],
  content: [
    ['headingColor', 'surface', 'tiêu đề trang'],
    ['linkColor', 'surface', 'liên kết'],
  ],
  surface: [
    ['text', 'surface', 'chữ chính'],
    ['textMuted', 'surface', 'chữ phụ'],
    ['textMuted', 'surfaceMuted', 'nền phụ'],
    ['text', 'background', 'nền trang'],
  ],
  table: [
    ['tableHeaderText', 'tableHeader', 'tiêu đề bảng'],
    ['text', 'tableRowHover', 'hàng khi rê chuột'],
  ],
  toast: TOAST_MODES.map<ContrastPair>(({ key, label }) => {
    const [background, text] = TOAST_FIELDS[key];
    return [text.key, background.key, `thông báo “${label}”`];
  }),
};

function getSectionKeys(section: ColorSectionConfig): ColorKey[] {
  return section.id === 'toast' ? ALL_TOAST_KEYS : section.fields.map((field) => field.key);
}

function ColorGroupPicker<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: ReadonlyArray<DrivePillTab<T>>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <>
      <Select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-11 cursor-pointer rounded-xl font-medium @min-[40rem]/advanced:hidden"
      >
        {items.map((item) => (
          <option key={item.key} value={item.key}>
            {item.label}
            {item.dotColor && ' (chưa lưu)'}
          </option>
        ))}
      </Select>
      <div className="hidden @min-[40rem]/advanced:block">
        <DrivePillTabs
          ariaLabel={label}
          className="flex-wrap overflow-visible [&_[role=tab]]:min-h-10"
          items={items}
          value={value}
          onChange={onChange}
        />
      </div>
    </>
  );
}

export function AppearanceAdvancedColors({
  theme,
  draft,
  onDraftChange,
  onChange,
}: {
  theme: AppearanceTheme;
  draft: AppearanceTheme;
  onDraftChange: (draft: AppearanceTheme) => void;
  onChange: (theme: AppearanceTheme) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<ColorSectionId>('brand');
  const [toastMode, setToastMode] = useState<ToastMode>('success');
  const sections: ColorSectionConfig[] = [
    ...COLOR_SECTIONS,
    {
      id: 'toast',
      title: 'Thông báo',
      description: 'Chọn loại thông báo để chỉnh màu nền, chữ và viền.',
      fields: TOAST_FIELDS[toastMode],
    },
  ];
  const current = sections.find((section) => section.id === activeId) ?? sections[0];
  const changed = sections.filter((section) =>
    getSectionKeys(section).some((key) => draft[key].toUpperCase() !== theme[key].toUpperCase()),
  );
  const lowContrast = CONTRAST_PAIRS[activeId].find(
    ([text, background]) =>
      (draft[text] !== theme[text] || draft[background] !== theme[background]) &&
      contrastRatio(draft[text], draft[background]) < 4.5,
  );

  const applySection = (source: AppearanceTheme) => {
    const patch = Object.fromEntries(getSectionKeys(current).map((key) => [key, source[key]]));
    onDraftChange({ ...draft, ...patch });
    onChange({ ...theme, ...patch });
  };

  return (
    <section className="border-line/70 @container/advanced border-t pt-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="appearance-advanced-colors"
        onClick={() => setOpen((value) => !value)}
        className="text-fg hover:bg-surface-2/65 focus-visible:outline-accent flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-4 text-left transition-colors focus-visible:outline-2"
      >
        <SlidersHorizontal className="text-accent size-5 shrink-0" aria-hidden="true" />
        <span className="flex-1 text-sm font-semibold">
          Tùy chỉnh màu nâng cao
          {changed.length > 0 && (
            <span className="text-fg-muted mt-0.5 block text-xs font-normal">
              {changed.length} nhóm chưa lưu
            </span>
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn('text-fg-muted size-4 shrink-0 transition-transform', open && 'rotate-180')}
        />
      </button>

      <div id="appearance-advanced-colors" hidden={!open}>
        {open && (
          <div className="space-y-4 pt-2">
            <ColorGroupPicker<ColorSectionId>
              label="Thành phần giao diện"
              value={activeId}
              onChange={setActiveId}
              items={sections.map((section) => ({
                key: section.id,
                label: SECTION_LABELS[section.id],
                dotColor: changed.includes(section) ? 'bg-accent' : undefined,
              }))}
            />

            <div className="border-line/65 bg-surface rounded-2xl border p-3 @min-[21rem]/advanced:p-4 @min-[40rem]/advanced:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1 basis-72">
                  <h3 className="text-fg text-sm font-semibold">{current.title}</h3>
                  <p className="text-fg-muted mt-1 text-xs leading-relaxed">
                    {current.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 @max-[17rem]/advanced:w-full @max-[17rem]/advanced:[&>button]:flex-1 @max-[17rem]/advanced:[&>button]:px-2">
                  <ResetButton
                    label="Đặt lại"
                    onClick={() => applySection(DEFAULT_APPEARANCE_THEME)}
                  />
                  <Button
                    type="button"
                    variant="drive-primary"
                    shape="pill"
                    size="pill-sm"
                    disabled={!changed.includes(current)}
                    onClick={() => applySection(draft)}
                  >
                    <Save aria-hidden="true" className="size-3.5" />
                    Lưu màu
                  </Button>
                </div>
              </div>

              {activeId === 'toast' && (
                <div className="mt-4">
                  <ColorGroupPicker<ToastMode>
                    label="Loại thông báo"
                    items={TOAST_MODES}
                    onChange={setToastMode}
                    value={toastMode}
                  />
                </div>
              )}
              {lowContrast && changed.includes(current) && (
                <p
                  role="status"
                  className="bg-warn-soft text-fg mt-4 flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs leading-relaxed"
                >
                  <TriangleAlert className="text-warn mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  Chữ ở {lowContrast[2]} có thể khó đọc. Hãy tăng độ tương phản giữa chữ và nền.
                </p>
              )}
              <InteractiveColorPreview
                key={current.id}
                sectionId={current.id}
                theme={draft}
                toastMode={toastMode}
                fields={current.fields}
                onChangeColor={(key, value) => onDraftChange({ ...draft, [key]: value })}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
