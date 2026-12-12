'use client';

import { CircleCheckIcon, InfoIcon, OctagonXIcon, Palette, TriangleAlertIcon } from 'lucide-react';
import { type MouseEvent, useEffect, useId, useRef, useState } from 'react';

import type {
  AppearanceTheme,
  ColorField,
  ColorKey,
  ColorSectionId,
  ToastMode,
} from '../../types/appearance-theme.types';
import { CalloutColorNode } from './appearance-color-fields';
import { SpecializedPreview } from './appearance-specialized-preview';

export type { ToastMode };

const TOAST_META: Record<
  ToastMode,
  { description: string; icon: typeof CircleCheckIcon; label: string }
> = {
  success: {
    label: 'Thành công',
    description: 'Thao tác đã được lưu thành công trên hệ thống.',
    icon: CircleCheckIcon,
  },
  info: {
    label: 'Thông tin',
    description: 'Hệ thống đã đồng bộ dữ liệu cấu hình mới nhất.',
    icon: InfoIcon,
  },
  warning: {
    label: 'Cảnh báo',
    description: 'Vui lòng kiểm tra lại dữ liệu trước khi tiếp tục.',
    icon: TriangleAlertIcon,
  },
  error: {
    label: 'Lỗi',
    description: 'Không thể lưu thay đổi, vui lòng thử lại sau.',
    icon: OctagonXIcon,
  },
};

const TOAST_COLOR_MAP: Record<ToastMode, [ColorKey, ColorKey, ColorKey]> = {
  success: ['toastSuccessBackground', 'toastSuccessText', 'toastSuccessBorder'],
  info: ['toastInfoBackground', 'toastInfoText', 'toastInfoBorder'],
  warning: ['toastWarningBackground', 'toastWarningText', 'toastWarningBorder'],
  error: ['toastErrorBackground', 'toastErrorText', 'toastErrorBorder'],
};

interface InteractivePreviewProps {
  fields: ColorField[];
  onChangeColor: (key: ColorKey, value: string) => void;
  sectionId: ColorSectionId;
  theme: AppearanceTheme;
  toastMode: ToastMode;
}

interface ConnectorLine {
  elbowX: number;
  key: ColorKey;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

function resolveFontFamily(fontFamily: string): string {
  if (fontFamily === 'Be Vietnam Pro') {
    return 'var(--font-app), sans-serif';
  }
  if (fontFamily === 'system-ui') {
    return 'system-ui, sans-serif';
  }
  return `'${fontFamily.replaceAll("'", '')}', sans-serif`;
}

export function InteractiveColorPreview({
  sectionId,
  theme,
  toastMode,
  fields,
  onChangeColor,
}: InteractivePreviewProps) {
  const markerId = useId();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const connectorRefs = useRef<Partial<Record<ColorKey, HTMLSpanElement | null>>>({});
  const targetRefs = useRef<Partial<Record<ColorKey, HTMLSpanElement | null>>>({});
  const inputRefs = useRef<Partial<Record<ColorKey, HTMLInputElement | null>>>({});

  const [hoveredKey, setHoveredKey] = useState<ColorKey | null>(null);
  const [lines, setLines] = useState<ConnectorLine[]>([]);

  const leftFields = fields.filter((_, index) => index % 2 === 0);
  const rightFields = fields.filter((_, index) => index % 2 === 1);
  const fontFamily = resolveFontFamily(theme.fontFamily);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) {
      return;
    }

    const measure = () => {
      const containerRect = stageEl.getBoundingClientRect();
      if (containerRect.width === 0) {
        return;
      }

      const nextLines: ConnectorLine[] = [];
      fields.forEach((field, index) => {
        const fromEl = connectorRefs.current[field.key];
        const toEl = targetRefs.current[field.key];
        if (!fromEl?.offsetWidth || !toEl) {
          return;
        }
        const fromRect = fromEl.getBoundingClientRect();
        const toRect = toEl.getBoundingClientRect();
        const x1 = fromRect.left + fromRect.width / 2 - containerRect.left;
        const y1 = fromRect.top + fromRect.height / 2 - containerRect.top;
        const x2 = toRect.left + toRect.width / 2 - containerRect.left;
        const y2 = toRect.top + toRect.height / 2 - containerRect.top;
        const elbowX = index % 2 === 0 ? x1 + 14 : x1 - 14;
        nextLines.push({ key: field.key, x1, y1, elbowX, x2, y2 });
      });
      setLines(nextLines);
    };

    const rafId = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(stageEl);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [fields, sectionId, toastMode, theme.fontFamily, theme.baseFontSize]);

  const partProps = (key: ColorKey, label: string, parentKey?: ColorKey) => ({
    title: `Nhấp để đổi màu: ${label}`,
    onClick: (event: MouseEvent) => {
      event.stopPropagation();
      inputRefs.current[key]?.click();
    },
    onMouseEnter: (event: MouseEvent) => {
      event.stopPropagation();
      setHoveredKey(key);
    },
    onMouseLeave: (event: MouseEvent) => {
      event.stopPropagation();
      setHoveredKey(parentKey ?? null);
    },
  });

  const anchorDot = (key: ColorKey, className: string) => (
    <span
      ref={(el) => {
        targetRefs.current[key] = el;
      }}
      aria-hidden="true"
      className={`pointer-events-none absolute size-1.5 rounded-full transition-transform ${
        hoveredKey === key ? 'bg-accent scale-150 opacity-100' : 'opacity-0'
      } ${className}`}
    />
  );

  const renderBrandPreview = () => (
    <div
      className="border-line/70 space-y-3 rounded-xl border p-4"
      style={{ backgroundColor: theme.surface, borderColor: theme.border, fontFamily }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          {...partProps('primary', 'Màu chính')}
          className="relative cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-transform hover:scale-[1.02]"
          style={{ backgroundColor: theme.primary, color: theme.primaryForeground }}
        >
          {anchorDot('primary', 'top-1/2 -left-1 -translate-y-1/2')}
          Màu nhấn chung
        </div>
        <div
          {...partProps('primaryHover', 'Màu khi rê chuột')}
          className="relative cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-transform hover:scale-[1.02]"
          style={{ backgroundColor: theme.primaryHover, color: theme.primaryForeground }}
        >
          {anchorDot('primaryHover', 'top-1/2 -right-1 -translate-y-1/2')}
          Khi rê chuột
        </div>
      </div>
      <div
        {...partProps('primarySoft', 'Nền màu chính nhạt')}
        className="relative flex cursor-pointer items-center gap-2.5 rounded-full px-3.5 py-2"
        style={{ backgroundColor: theme.primarySoft }}
      >
        {anchorDot('primarySoft', 'top-1/2 -left-1 -translate-y-1/2')}
        <Palette
          className="size-3.5 shrink-0"
          style={{ color: theme.primary }}
          aria-hidden="true"
        />
        <span className="text-xs font-semibold" style={{ color: theme.primary }}>
          Vùng nhấn chung
        </span>
      </div>
    </div>
  );

  const renderSurfacePreview = () => (
    <div
      {...partProps('background', 'Nền trang')}
      className="border-line/70 relative cursor-pointer rounded-xl border p-4"
      style={{ backgroundColor: theme.background, fontFamily }}
    >
      {anchorDot('background', 'top-2.5 left-2')}
      <div
        {...partProps('border', 'Đường viền', 'background')}
        className="relative cursor-pointer rounded-2xl p-[3px]"
        style={{ backgroundColor: theme.border }}
      >
        <div
          {...partProps('surface', 'Nền thẻ', 'border')}
          className="relative cursor-pointer space-y-2.5 rounded-[13px] p-4"
          style={{ backgroundColor: theme.surface }}
        >
          {anchorDot('surface', 'top-3 right-2')}
          <div
            {...partProps('surfaceMuted', 'Nền phụ', 'surface')}
            className="relative cursor-pointer rounded-lg px-3 py-2 text-xs font-medium"
            style={{ backgroundColor: theme.surfaceMuted, color: theme.textMuted }}
          >
            {anchorDot('surfaceMuted', 'top-1/2 -left-1 -translate-y-1/2')}
            Vùng nền phụ (bộ lọc, thanh tìm kiếm)
          </div>
          <div
            {...partProps('text', 'Chữ chính', 'surface')}
            className="relative inline-block cursor-pointer text-sm font-semibold"
            style={{ color: theme.text }}
          >
            {anchorDot('text', 'top-1/2 -right-2 -translate-y-1/2')}
            Hồ sơ ứng viên Kỹ sư Tài năng
          </div>
          <div>
            <span
              {...partProps('textMuted', 'Chữ phụ', 'surface')}
              className="relative inline-block cursor-pointer text-xs"
              style={{ color: theme.textMuted }}
            >
              {anchorDot('textMuted', 'top-1/2 -left-1 -translate-y-1/2')}
              Mô tả phụ và nhãn hướng dẫn hiển thị trên thẻ.
            </span>
          </div>
        </div>
        {anchorDot('border', 'right-2 bottom-1')}
      </div>
    </div>
  );

  const renderTablePreview = () => (
    <div
      className="overflow-hidden rounded-xl border"
      style={{ borderColor: theme.border, backgroundColor: theme.surface, fontFamily }}
    >
      <div
        {...partProps('tableHeader', 'Nền tiêu đề bảng')}
        className="relative grid cursor-pointer grid-cols-3 gap-2 px-4 py-3 text-xs font-semibold"
        style={{ backgroundColor: theme.tableHeader }}
      >
        {anchorDot('tableHeader', 'top-1/2 left-1 -translate-y-1/2')}
        {['Mã khoa', 'Tên khoa', 'Số ngành'].map((col, idx) => (
          <div key={col} className="min-w-0">
            <span
              {...partProps('tableHeaderText', 'Chữ tiêu đề bảng', 'tableHeader')}
              className="relative inline-block cursor-pointer"
              style={{ color: theme.tableHeaderText }}
            >
              {col}
              {idx === 2 && anchorDot('tableHeaderText', 'top-1/2 -right-2 -translate-y-1/2')}
            </span>
          </div>
        ))}
      </div>
      <div
        {...partProps('tableRowHover', 'Hàng khi rê chuột')}
        className="relative grid cursor-pointer grid-cols-3 items-center gap-2 border-t px-4 py-3 text-xs"
        style={{
          borderColor: theme.border,
          backgroundColor: theme.tableRowHover,
          color: theme.text,
        }}
      >
        {anchorDot('tableRowHover', 'top-1/2 left-1 -translate-y-1/2')}
        <span className="font-mono font-semibold">FIT</span>
        <span className="truncate">Công nghệ Thông tin</span>
        <span className="text-[11px] opacity-80">Đang rê chuột</span>
      </div>
      <div
        className="grid grid-cols-3 items-center gap-2 border-t px-4 py-2.5 text-xs"
        style={{
          borderColor: theme.border,
          backgroundColor: theme.surface,
          color: theme.textMuted,
        }}
      >
        <span className="font-mono font-semibold">EEE</span>
        <span className="truncate">Điện - Điện tử</span>
        <span>4 ngành</span>
      </div>
    </div>
  );

  const renderToastPreview = () => {
    const [bgKey, textKey, borderKey] = TOAST_COLOR_MAP[toastMode];
    const meta = TOAST_META[toastMode];
    const ToastIcon = meta.icon;

    return (
      <div className="border-line/70 bg-surface-2/40 rounded-xl border p-4">
        <div
          {...partProps(borderKey, 'Viền')}
          className="relative mx-auto max-w-md cursor-pointer rounded-[14px] p-[4px] shadow-xs"
          style={{ backgroundColor: theme[borderKey], fontFamily }}
        >
          <div
            {...partProps(bgKey, 'Nền', borderKey)}
            className="relative cursor-pointer rounded-[10px] p-4"
            style={{ backgroundColor: theme[bgKey] }}
          >
            {anchorDot(bgKey, 'top-2.5 left-1.5')}
            <div
              {...partProps(textKey, 'Chữ', bgKey)}
              className="relative flex cursor-pointer items-start gap-3"
              style={{ color: theme[textKey] }}
            >
              <ToastIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="relative inline-block text-sm font-semibold">
                  {meta.label}
                  {anchorDot(textKey, 'top-1/2 -right-3 -translate-y-1/2')}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed opacity-90">{meta.description}</p>
              </div>
            </div>
          </div>
          {anchorDot(borderKey, 'bottom-0.5 left-2')}
        </div>
      </div>
    );
  };

  const renderIllustration = () => {
    switch (sectionId) {
      case 'brand':
        return renderBrandPreview();
      case 'button':
      case 'sidebar':
      case 'content':
        return (
          <SpecializedPreview
            sectionId={sectionId}
            theme={theme}
            partProps={partProps}
            anchorDot={anchorDot}
          />
        );
      case 'surface':
        return renderSurfacePreview();
      case 'table':
        return renderTablePreview();
      case 'toast':
        return renderToastPreview();
    }
  };

  const renderCalloutStack = (list: ColorField[], side: 'left' | 'right') => (
    <div className="flex flex-col gap-2.5">
      {list.map((field) => (
        <CalloutColorNode
          key={field.key}
          field={field}
          value={theme[field.key]}
          side={side}
          isHovered={hoveredKey === field.key}
          onHoverChange={(hovered) => setHoveredKey(hovered ? field.key : null)}
          onChange={(val) => onChangeColor(field.key, val)}
          connectorRef={(el) => {
            connectorRefs.current[field.key] = el;
          }}
          inputRef={(el) => {
            inputRefs.current[field.key] = el;
          }}
        />
      ))}
    </div>
  );

  return (
    <div
      ref={stageRef}
      className="relative mt-4 grid grid-cols-1 items-center gap-3 @min-[30rem]/advanced:grid-cols-2 @min-[30rem]/advanced:gap-5 @min-[52rem]/advanced:grid-cols-[12rem_minmax(0,1fr)_12rem] @min-[52rem]/advanced:gap-9"
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 hidden size-full overflow-visible @min-[52rem]/advanced:block"
      >
        <defs>
          {(
            [
              ['idle', 'var(--color-line-strong)', 6],
              ['active', 'var(--color-accent)', 7],
            ] as const
          ).map(([variant, fill, size]) => (
            <marker
              key={variant}
              id={`${markerId}-arrow-${variant}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth={size}
              markerHeight={size}
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path d="M 1.5 2 L 8 5 L 1.5 8 L 3.2 5 Z" fill={fill} />
            </marker>
          ))}
        </defs>
        {lines.map((line) => {
          const isActive = hoveredKey === line.key;
          const stroke = isActive ? 'var(--color-accent)' : 'var(--color-line-strong)';
          const markerEnd = isActive
            ? `url(#${markerId}-arrow-active)`
            : `url(#${markerId}-arrow-idle)`;
          return (
            <g key={line.key}>
              <line
                x1={line.x1}
                y1={line.y1}
                x2={line.elbowX}
                y2={line.y1}
                stroke={stroke}
                strokeWidth={isActive ? 1.75 : 1.25}
              />
              <line
                x1={line.elbowX}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke={stroke}
                strokeWidth={isActive ? 1.75 : 1.25}
                strokeDasharray="4 3"
                markerEnd={markerEnd}
              />
            </g>
          );
        })}
      </svg>

      <div className="relative z-20 order-2 @min-[52rem]/advanced:order-1">
        {renderCalloutStack(leftFields, 'left')}
      </div>
      <div className="relative z-0 order-1 min-w-0 @min-[30rem]/advanced:col-span-2 @min-[52rem]/advanced:order-2 @min-[52rem]/advanced:col-span-1">
        {renderIllustration()}
      </div>
      <div className="relative z-20 order-3">{renderCalloutStack(rightFields, 'right')}</div>
    </div>
  );
}
