import type { HTMLAttributes, ReactNode } from 'react';

import type { AppearanceTheme } from '../../types/appearance-theme.types';
import type { ColorKey } from './appearance-color-fields';

interface Props {
  sectionId: 'button' | 'sidebar' | 'content';
  theme: AppearanceTheme;
  partProps: (key: ColorKey, label: string, parentKey?: ColorKey) => HTMLAttributes<HTMLElement>;
  anchorDot: (key: ColorKey, className: string) => ReactNode;
}

export function SpecializedPreview({ sectionId, theme: t, partProps, anchorDot }: Props) {
  if (sectionId === 'content') {
    return (
      <div
        className="space-y-5 rounded-xl border p-5"
        style={{ background: t.surface, borderColor: t.border }}
      >
        <button
          type="button"
          {...partProps('headingColor', 'Tiêu đề trang')}
          className="relative block text-left text-xl font-bold"
          style={{ color: t.headingColor }}
        >
          {anchorDot('headingColor', 'top-1/2 -left-2 -translate-y-1/2')}
          Tiêu đề trang
        </button>
        <button
          type="button"
          {...partProps('linkColor', 'Liên kết')}
          className="relative block text-sm underline underline-offset-4"
          style={{ color: t.linkColor }}
        >
          <span>Xem thông tin chi tiết</span>
          {anchorDot('linkColor', 'top-1/2 -right-2 -translate-y-1/2')}
        </button>
      </div>
    );
  }
  if (sectionId === 'sidebar') {
    return (
      <div
        className="space-y-3 rounded-xl border p-4"
        style={{ background: t.sidebarBackground, borderColor: t.border }}
      >
        <button
          type="button"
          {...partProps('sidebarBackground', 'Nền sidebar')}
          className="relative block w-full rounded-lg p-2 text-left text-xs"
          style={{ color: t.sidebarText }}
        >
          {anchorDot('sidebarBackground', 'top-1/2 -left-2 -translate-y-1/2')}
          Nền thanh điều hướng
        </button>
        <div className="flex items-center justify-between">
          <button
            type="button"
            {...partProps('sidebarHeading', 'Tiêu đề nhóm')}
            className="relative inline-block text-left text-xs font-bold"
            style={{ color: t.sidebarHeading }}
          >
            <span>CẤU HÌNH TÀI KHOẢN</span>
            {anchorDot('sidebarHeading', 'top-1/2 -right-3 -translate-y-1/2')}
          </button>
        </div>
        <button
          type="button"
          {...partProps('sidebarText', 'Chữ và icon thường')}
          className="relative block w-full rounded-full p-3 text-left text-xs"
          style={{ color: t.sidebarText }}
        >
          {anchorDot('sidebarText', 'top-1/2 -left-2 -translate-y-1/2')}
          Thông tin cá nhân
        </button>
        <div
          {...partProps('sidebarActiveBackground', 'Nền mục đang chọn')}
          className="relative rounded-full p-3"
          style={{ background: t.sidebarActiveBackground }}
        >
          {anchorDot('sidebarActiveBackground', 'top-1/2 -left-2 -translate-y-1/2')}
          <button
            type="button"
            {...partProps('sidebarActiveText', 'Chữ mục đang chọn', 'sidebarActiveBackground')}
            className="relative inline-flex items-center text-xs font-semibold"
            style={{ color: t.sidebarActiveText }}
          >
            <span>Tùy chỉnh giao diện</span>
            {anchorDot('sidebarActiveText', 'top-1/2 -right-3 -translate-y-1/2')}
          </button>
        </div>
        <button
          type="button"
          {...partProps('sidebarHover', 'Nền khi rê chuột')}
          className="relative block w-full rounded-full p-3 text-left text-xs"
          style={{ background: t.sidebarHover, color: t.sidebarText }}
        >
          <span>Mục khi rê chuột</span>
          {anchorDot('sidebarHover', 'top-1/2 -right-2 -translate-y-1/2')}
        </button>
      </div>
    );
  }
  return (
    <div
      className="space-y-4 rounded-xl border p-5"
      style={{ background: t.surface, borderColor: t.border }}
    >
      {(
        [
          ['buttonBackground', 'primaryForeground', 'buttonHover', 'buttonBorder', 'Lưu thay đổi'],
          ['secondary', 'secondaryForeground', 'secondaryHover', 'secondaryBorder', 'Hủy bỏ'],
        ] as const
      ).map(([bg, text, hover, border, label]) => (
        <div key={bg} className="space-y-3">
          <div
            {...partProps(bg, 'Nền nút')}
            className="relative rounded-full border-2 px-4 py-2 text-center"
            style={{ background: t[bg], borderColor: t[border] }}
          >
            {anchorDot(bg, 'top-1/2 -left-2 -translate-y-1/2')}
            <button
              type="button"
              {...partProps(text, 'Chữ nút', bg)}
              className="relative text-xs font-semibold"
              style={{ color: t[text] }}
            >
              <span>{label}</span>
              {anchorDot(text, 'top-1/2 -right-3 -translate-y-1/2')}
            </button>
            <button
              type="button"
              aria-label="Đổi màu viền nút"
              {...partProps(border, 'Viền nút', bg)}
              className="absolute right-2 bottom-0 size-3 rounded-full"
              style={{ background: t[border] }}
            >
              {anchorDot(border, 'top-1/2 -right-2 -translate-y-1/2')}
            </button>
          </div>
          <button
            type="button"
            {...partProps(hover, 'Nền khi rê chuột')}
            className="relative block w-full rounded-full border px-4 py-2 text-xs"
            style={{ background: t[hover], color: t[text], borderColor: t[border] }}
          >
            {anchorDot(hover, 'top-1/2 -left-2 -translate-y-1/2')}
            Khi rê chuột
          </button>
        </div>
      ))}
    </div>
  );
}
