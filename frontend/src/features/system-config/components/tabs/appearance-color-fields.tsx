'use client';

import { Info, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';

import type { AppearanceTheme } from '../../types/appearance-theme.types';
import type { ToastMode } from './appearance-preview';

export type ColorKey = Exclude<keyof AppearanceTheme, 'fontFamily' | 'baseFontSize'>;
export interface ColorField {
  description: string;
  key: ColorKey;
  label: string;
}

export const COLOR_SECTIONS: Array<{ description: string; fields: ColorField[]; title: string }> = [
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

export const TOAST_FIELDS: Record<ToastMode, ColorField[]> = {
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
export function ResetButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} className="gap-1.5">
      <RotateCcw aria-hidden="true" className="size-3.5" />
      {label}
    </Button>
  );
}

export function ColorFieldRow({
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
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const triggerDebouncedChange = (next: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      onChange(next);
    }, 300);
  };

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
            triggerDebouncedChange(next);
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
              triggerDebouncedChange(next);
            }
          }}
          onBlur={() => {
            if (!isValid) {
              setDraft(value);
            } else if (draft !== value) {
              if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
              }
              onChange(draft);
            }
          }}
          maxLength={7}
          className="h-9 w-[5.75rem] rounded-md border border-slate-200 bg-white px-2 font-mono text-xs uppercase outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-700/20"
        />
      </span>
    </div>
  );
}
