'use client';

import { Pipette, RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { contrastRatio } from '../../lib/appearance-theme';
import type {
  ColorField,
  ColorKey,
  ColorSectionConfig,
  ColorSectionId,
  ToastMode,
} from '../../types/appearance-theme.types';
import { SPECIALIZED_SECTIONS } from './appearance-specialized-fields';

export type { ColorField, ColorKey, ColorSectionConfig, ColorSectionId };

export const COLOR_SECTIONS: ColorSectionConfig[] = [
  {
    id: 'brand',
    title: 'Màu nhấn chung',
    description: 'Chọn ô màu hoặc nhấn trực tiếp vào vùng muốn đổi màu trong hình minh họa.',
    fields: [
      {
        key: 'primary',
        label: 'Màu chính',
        description: 'Màu nhấn chung cho các thành phần giao diện.',
      },
      {
        key: 'primaryHover',
        label: 'Màu khi rê chuột',
        description: 'Màu nhấn khi di chuột qua một thành phần.',
      },
      {
        key: 'primarySoft',
        label: 'Nền màu chính nhạt',
        description: 'Nền tab và mục đang được chọn.',
      },
    ],
  },
  ...SPECIALIZED_SECTIONS,
  {
    id: 'surface',
    title: 'Nền, chữ và đường viền',
    description: 'Chọn màu nền, chữ hoặc đường viền trong thẻ minh họa.',
    fields: [
      { key: 'background', label: 'Nền trang', description: 'Canvas chung của ứng dụng.' },
      { key: 'surface', label: 'Nền thẻ', description: 'Thẻ, hộp thoại và bề mặt chính.' },
      { key: 'surfaceMuted', label: 'Nền phụ', description: 'Nền vùng phụ và khung lọc.' },
      { key: 'text', label: 'Chữ chính', description: 'Tiêu đề và nội dung chính.' },
      { key: 'textMuted', label: 'Chữ phụ', description: 'Mô tả, nhãn và nội dung phụ.' },
      { key: 'border', label: 'Đường viền', description: 'Đường phân cách và viền điều khiển.' },
    ],
  },
  {
    id: 'table',
    title: 'Bảng dữ liệu',
    description: 'Chỉnh màu tiêu đề bảng và màu của hàng khi di chuột.',
    fields: [
      {
        key: 'tableHeader',
        label: 'Nền tiêu đề bảng',
        description: 'Nền tiêu đề bảng trên toàn hệ thống.',
      },
      {
        key: 'tableHeaderText',
        label: 'Chữ tiêu đề bảng',
        description: 'Chữ và biểu tượng trên tiêu đề bảng.',
      },
      {
        key: 'tableRowHover',
        label: 'Hàng khi rê chuột',
        description: 'Nền hàng bảng đang được trỏ tới.',
      },
    ],
  },
];

export const TOAST_FIELDS: Record<ToastMode, ColorField[]> = {
  success: [
    { key: 'toastSuccessBackground', label: 'Nền', description: 'Màu nền toast thành công.' },
    { key: 'toastSuccessText', label: 'Chữ', description: 'Màu chữ và biểu tượng thành công.' },
    { key: 'toastSuccessBorder', label: 'Viền', description: 'Màu đường viền toast thành công.' },
  ],
  info: [
    { key: 'toastInfoBackground', label: 'Nền', description: 'Màu nền toast thông tin.' },
    { key: 'toastInfoText', label: 'Chữ', description: 'Màu chữ và biểu tượng thông tin.' },
    { key: 'toastInfoBorder', label: 'Viền', description: 'Màu đường viền toast thông tin.' },
  ],
  warning: [
    { key: 'toastWarningBackground', label: 'Nền', description: 'Màu nền toast cảnh báo.' },
    { key: 'toastWarningText', label: 'Chữ', description: 'Màu chữ và biểu tượng cảnh báo.' },
    { key: 'toastWarningBorder', label: 'Viền', description: 'Màu đường viền toast cảnh báo.' },
  ],
  error: [
    { key: 'toastErrorBackground', label: 'Nền', description: 'Màu nền toast lỗi.' },
    { key: 'toastErrorText', label: 'Chữ', description: 'Màu chữ và biểu tượng lỗi.' },
    { key: 'toastErrorBorder', label: 'Viền', description: 'Màu đường viền toast lỗi.' },
  ],
};

export function ResetButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button
      type="button"
      variant="drive-outline"
      shape="pill"
      size="pill-sm"
      onClick={onClick}
      className="gap-1.5 rounded-full px-3.5"
    >
      <RotateCcw aria-hidden="true" className="size-3.5" />
      {label}
    </Button>
  );
}

export interface CalloutColorNodeProps {
  connectorRef: (el: HTMLSpanElement | null) => void;
  field: ColorField;
  inputRef?: (el: HTMLInputElement | null) => void;
  isHovered: boolean;
  onChange: (value: string) => void;
  onHoverChange: (hovered: boolean) => void;
  side: 'left' | 'right';
  value: string;
}

export function CalloutColorNode({
  field,
  value,
  side,
  isHovered,
  onHoverChange,
  onChange,
  connectorRef,
  inputRef,
}: CalloutColorNodeProps) {
  const normalizedHex = /^#[\da-f]{6}$/i.test(value) ? value.toUpperCase() : '#0B57D0';
  const iconColor =
    contrastRatio('#FFFFFF', normalizedHex) >= contrastRatio('#1F1F1F', normalizedHex)
      ? '#FFFFFF'
      : '#1F1F1F';

  return (
    <div
      className="relative flex items-center"
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
    >
      <label
        title={`${field.label} — ${field.description}`}
        className={`group focus-within:ring-accent relative flex w-full cursor-pointer items-center gap-2.5 rounded-full border py-1.5 pr-3.5 pl-1.5 transition-all focus-within:ring-2 ${
          isHovered
            ? 'border-accent bg-accent-soft/45 shadow-xs'
            : 'border-line bg-surface hover:border-accent/60 hover:bg-surface-2/60 shadow-2xs'
        }`}
      >
        <span
          className="flex size-7 shrink-0 items-center justify-center rounded-full border border-black/15 shadow-2xs dark:border-white/20"
          style={{ backgroundColor: normalizedHex }}
          aria-hidden="true"
        >
          <Pipette
            className="size-3.5 opacity-80 transition-opacity group-hover:opacity-100"
            style={{ color: iconColor }}
          />
        </span>

        <span className="min-w-0 flex-1 text-left">
          <span className="text-fg block text-xs leading-4 font-semibold">{field.label}</span>
          <span className="text-fg-muted block font-mono text-[11px] uppercase tabular-nums">
            {normalizedHex}
          </span>
        </span>

        <input
          ref={inputRef}
          type="color"
          aria-label={`Chọn màu ${field.label}`}
          value={normalizedHex.toLowerCase()}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>

      <span
        ref={connectorRef}
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 hidden size-2 -translate-y-1/2 rounded-full transition-transform @min-[52rem]/advanced:block ${
          side === 'left' ? '-right-1' : '-left-1'
        } ${isHovered ? 'bg-accent scale-125' : 'bg-line-strong'}`}
      />
    </div>
  );
}
