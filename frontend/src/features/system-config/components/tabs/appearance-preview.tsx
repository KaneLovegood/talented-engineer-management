'use client';

import { Check, Info, OctagonX, TriangleAlert } from 'lucide-react';
import { useState } from 'react';

import type { AppearanceTheme } from '../../types/appearance-theme.types';

export type PreviewMode = 'button' | 'form' | 'page' | 'table' | 'toast';
export type ToastMode = 'error' | 'info' | 'success' | 'warning';

const TOAST_ICONS = {
  error: OctagonX,
  info: Info,
  success: Check,
  warning: TriangleAlert,
};

export function AppearancePreview({
  theme,
  mode,
  toastMode,
}: {
  theme: AppearanceTheme;
  mode: PreviewMode;
  toastMode: ToastMode;
}) {
  const [hoveredRow, setHoveredRow] = useState('FIT');
  const fontFamily =
    theme.fontFamily === 'Be Vietnam Pro'
      ? 'var(--font-app), sans-serif'
      : theme.fontFamily === 'system-ui'
        ? 'system-ui, sans-serif'
        : `${theme.fontFamily}, serif`;
  const previewStyle = { color: theme.text, fontFamily, fontSize: `${theme.baseFontSize}px` };
  const toastColors = {
    error: [theme.toastErrorBackground, theme.toastErrorText, theme.toastErrorBorder, 'Lỗi'],
    info: [theme.toastInfoBackground, theme.toastInfoText, theme.toastInfoBorder, 'Thông tin'],
    success: [
      theme.toastSuccessBackground,
      theme.toastSuccessText,
      theme.toastSuccessBorder,
      'Thành công',
    ],
    warning: [
      theme.toastWarningBackground,
      theme.toastWarningText,
      theme.toastWarningBorder,
      'Cảnh báo',
    ],
  };
  const [toastBackground, toastText, toastBorder, toastLabel] = toastColors[toastMode];
  const ToastIcon = TOAST_ICONS[toastMode];

  return (
    <div
      className={`${mode === 'page' ? 'min-h-[calc(100dvh-8rem)]' : 'grid min-h-[420px] place-items-center p-5 sm:p-8'} rounded-lg`}
      style={{
        backgroundColor: theme.background,
        color: theme.text,
        fontFamily,
        fontSize: `${theme.baseFontSize}px`,
      }}
    >
      {mode === 'page' ? (
        <div
          className="flex min-h-[calc(100dvh-8rem)] overflow-hidden"
          style={{ color: theme.text }}
        >
          <aside
            className="hidden w-56 shrink-0 space-y-2 border-r p-4 md:block"
            style={{ borderColor: theme.border, background: theme.surface }}
          >
            <div className="mb-5 text-sm font-bold" style={{ color: theme.primary }}>
              KSTN IUH
            </div>
            {[
              'Tổng quan',
              'Chương trình',
              'Đợt tuyển sinh',
              'Quản lý khoa',
              'Tùy chỉnh giao diện',
            ].map((item, index) => (
              <div
                key={item}
                className="rounded-md px-3 py-2 text-sm"
                style={{
                  background: index === 3 ? theme.primarySoft : 'transparent',
                  color: index === 3 ? theme.primary : theme.textMuted,
                }}
              >
                {item}
              </div>
            ))}
          </aside>
          <div className="min-w-0 flex-1">
            <header
              className="flex items-center justify-between border-b px-5 py-3"
              style={{ background: theme.surface, borderColor: theme.border }}
            >
              <span className="text-sm font-semibold">Quản trị hệ thống</span>
              <span className="text-sm" style={{ color: theme.textMuted }}>
                Người quản trị
              </span>
            </header>
            <main className="space-y-5 p-5 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold" style={{ color: theme.primary }}>
                    Quản lý khoa
                  </h1>
                  <p className="mt-1 text-sm" style={{ color: theme.textMuted }}>
                    Quản lý thông tin khoa và các ngành trực thuộc
                  </p>
                </div>
                <button
                  type="button"
                  className="rounded-md px-4 py-2 text-sm font-semibold"
                  style={{ background: theme.primary, color: theme.primaryForeground }}
                >
                  + Thêm khoa mới
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {['Chương trình KSTN', 'Đợt tuyển sinh', 'Tiêu chí đánh giá'].map((item) => (
                  <div
                    key={item}
                    className="rounded-lg border p-4 text-sm font-semibold"
                    style={{ background: theme.surface, borderColor: theme.border }}
                  >
                    {item}
                  </div>
                ))}
              </div>
              <section
                className="overflow-hidden rounded-lg border"
                style={{ borderColor: theme.border, background: theme.surface }}
              >
                <div
                  className="flex items-center justify-between border-b p-4"
                  style={{ borderColor: theme.border }}
                >
                  <h2 className="font-semibold">Danh sách khoa</h2>
                  <input
                    placeholder="Tìm kiếm..."
                    className="rounded-md border px-3 py-2 text-sm"
                    style={{
                      background: theme.background,
                      borderColor: theme.border,
                      color: theme.text,
                    }}
                  />
                </div>
                <table className="w-full border-collapse text-left text-sm">
                  <thead style={{ background: theme.tableHeader, color: theme.tableHeaderText }}>
                    <tr>
                      {['Mã khoa', 'Tên khoa', 'Số ngành', 'Trạng thái'].map((x) => (
                        <th key={x} className="px-4 py-3">
                          {x}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['FIT', 'Công nghệ Thông tin', '3', 'Đang hoạt động'],
                      ['EEE', 'Điện - Điện tử', '4', 'Đang hoạt động'],
                      ['ME', 'Cơ khí', '2', 'Bản nháp'],
                    ].map((row) => (
                      <tr
                        key={row[0]}
                        className="border-t"
                        style={{
                          borderColor: theme.border,
                          background: hoveredRow === row[0] ? theme.tableRowHover : theme.surface,
                        }}
                        onMouseEnter={() => setHoveredRow(row[0])}
                        onMouseLeave={() => setHoveredRow('')}
                      >
                        {row.map((cell) => (
                          <td key={cell} className="px-4 py-3">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              <div className="flex flex-wrap gap-3">
                <span
                  className="rounded-md border px-3 py-2 text-sm"
                  style={{
                    background: theme.toastSuccessBackground,
                    color: theme.toastSuccessText,
                    borderColor: theme.toastSuccessBorder,
                  }}
                >
                  Thành công · Đã lưu thay đổi
                </span>
                <span
                  className="rounded-md border px-3 py-2 text-sm"
                  style={{
                    background: theme.toastWarningBackground,
                    color: theme.toastWarningText,
                    borderColor: theme.toastWarningBorder,
                  }}
                >
                  Cảnh báo · Cần kiểm tra dữ liệu
                </span>
              </div>
            </main>
          </div>
        </div>
      ) : (
        <div
          className="w-full rounded-xl border p-6 shadow-sm sm:p-8"
          style={{ ...previewStyle, borderColor: theme.border, backgroundColor: theme.surface }}
        >
          {mode === 'button' && (
            <div className="flex flex-wrap items-center justify-center gap-3 py-8">
              <button
                type="button"
                className="rounded-md px-4 py-2.5 text-sm font-semibold"
                style={{ backgroundColor: theme.primary, color: theme.primaryForeground }}
              >
                Lưu thay đổi
              </button>
              <button
                type="button"
                className="rounded-md px-4 py-2.5 text-sm font-semibold"
                style={{ backgroundColor: theme.secondary, color: theme.secondaryForeground }}
              >
                Hủy
              </button>
            </div>
          )}

          {mode === 'form' && (
            <div className="mx-auto max-w-sm space-y-4">
              <div>
                <p className="mb-1.5 text-sm font-medium" style={{ color: theme.text }}>
                  Tên chương trình
                </p>
                <div
                  className="rounded-md border px-3 py-2.5 text-sm"
                  style={{ borderColor: theme.border, color: theme.textMuted }}
                >
                  Kỹ sư Tài năng
                </div>
              </div>
              <button
                type="button"
                className="rounded-md px-4 py-2.5 text-sm font-semibold"
                style={{ backgroundColor: theme.primary, color: theme.primaryForeground }}
              >
                Lưu thông tin
              </button>
            </div>
          )}

          {mode === 'table' && (
            <div
              className="overflow-hidden rounded-lg border"
              style={{ borderColor: theme.border }}
            >
              <table className="w-full border-collapse text-left text-sm">
                <thead style={{ backgroundColor: theme.tableHeader }}>
                  <tr>
                    {['Mã khoa', 'Tên khoa', 'Số ngành'].map((label) => (
                      <th
                        key={label}
                        className="px-3 py-3 font-semibold"
                        style={{ color: theme.tableHeaderText, fontSize: '0.8em' }}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['FIT', 'Công nghệ Thông tin', '3'],
                    ['EEE', 'Điện - Điện tử', '4'],
                  ].map((row) => (
                    <tr
                      key={row[0]}
                      onMouseEnter={() => setHoveredRow(row[0])}
                      onMouseLeave={() => setHoveredRow('')}
                      style={{
                        borderTop: `1px solid ${theme.border}`,
                        backgroundColor:
                          hoveredRow === row[0] ? theme.tableRowHover : theme.surface,
                        transition: 'background-color 120ms ease',
                      }}
                    >
                      {row.map((cell) => (
                        <td key={cell} className="px-3 py-3" style={{ color: theme.text }}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {mode === 'toast' && (
            <div
              role="status"
              className="mx-auto flex max-w-md items-start gap-3 rounded-lg border p-4"
              style={{
                backgroundColor: toastBackground,
                color: toastText,
                borderColor: toastBorder,
              }}
            >
              <ToastIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">{toastLabel}</p>
                <p className="mt-1 text-sm">Đây là thông báo mẫu.</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
