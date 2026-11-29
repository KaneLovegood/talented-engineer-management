'use client';

import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Italic,
  MousePointerClick,
  RemoveFormatting,
  Trash2,
  Underline,
} from 'lucide-react';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import { getBlockDisplayLabel } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog';
import { CRITERION_ASSIGNABLE_BLOCK_TYPES } from '@/features/scoring/components/scoring-criteria/canvas/lib/criterion-assign';
import { cn } from '@/lib/utils';

interface CanvasStyleTabProps {
  activeBlock: CanvasDocumentBlock | undefined;
  activeBlockIndex: number;
  assignedByBlock: ReadonlyMap<string, string[]>;
  blocksLength: number;
  criteriaByCode: ReadonlyMap<
    string,
    { inputSchema: Array<{ key: string; label?: string; type: string }>; name: string }
  >;
  criteriaMode: boolean;
  isDraft: boolean;
  onAlign: (align: 'left' | 'center' | 'right' | 'justify') => void;
  onConfigureCriterion?: (blockId: string, code: string) => void;
  onDeleteBlock: () => void;
  onDuplicateBlock: () => void;
  onFieldLabelVisible: (blockId: string, code: string, fieldKey: string, visible: boolean) => void;
  onFontSizeChange: (sizePt: number) => void;
  onMarginChange: (key: 'marginTop' | 'marginBottom', value: number) => void;
  onMoveBlock: (direction: 'UP' | 'DOWN') => void;
  onRichCommand: (command: string) => void;
}

/** Ngăn tùy chỉnh định dạng mục đang chọn theo phong cách properties panel, theo nền sáng/tối. */
export function CanvasStyleTab({
  activeBlock,
  activeBlockIndex,
  assignedByBlock,
  blocksLength,
  criteriaByCode,
  criteriaMode,
  isDraft,
  onAlign,
  onConfigureCriterion,
  onDeleteBlock,
  onDuplicateBlock,
  onFieldLabelVisible,
  onFontSizeChange,
  onMarginChange,
  onMoveBlock,
  onRichCommand,
}: CanvasStyleTabProps) {
  if (!activeBlock) {
    return (
      <div className="flex flex-col items-center px-4 py-12 text-center">
        <span className="bg-surface-2 text-fg-muted grid size-11 place-items-center rounded-2xl">
          <MousePointerClick className="size-5" aria-hidden="true" />
        </span>
        <p className="text-fg mt-3.5 text-[13.5px] font-semibold">Chưa chọn mục nào</p>
        <p className="text-fg-muted mt-1.5 text-[12px] leading-relaxed">
          Nhấp vào một dòng bất kỳ trên tờ đơn để chỉnh cỡ chữ, căn lề, khoảng cách và thứ tự.
        </p>
      </div>
    );
  }

  const blockLabel = getBlockDisplayLabel(activeBlock.type);

  return (
    <div className="space-y-5">
      {/* Mục đang chọn */}
      <div className="bg-surface-2/85 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5">
        <span className="text-fg-muted text-[12px]">Đang chọn</span>
        <span className="text-fg max-w-[190px] truncate text-[13px] font-semibold">
          {blockLabel}
        </span>
      </div>

      {/* Nhãn trường thành tích */}
      {criteriaMode && CRITERION_ASSIGNABLE_BLOCK_TYPES.includes(activeBlock.type) && (
        <div className="border-line/70 space-y-2 border-b pb-4">
          <p className="text-fg-subtle text-[11px] font-semibold tracking-[0.05em] uppercase">
            Nhãn trường thành tích
          </p>
          <p className="text-fg-muted text-[12px] leading-relaxed">
            Bỏ chọn để chỉ hiển thị giá trị trên lá đơn in.
          </p>
          <div className="space-y-2 pt-0.5">
            {(assignedByBlock.get(activeBlock.id) ?? []).map((code) => {
              const criterion = criteriaByCode.get(code);
              const fields = criterion?.inputSchema.filter((field) => field.type !== 'file') ?? [];
              if (fields.length === 0) {
                return null;
              }
              return (
                <div key={code} className="bg-surface-2/70 rounded-xl p-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <p className="text-fg truncate text-[12px] font-semibold">
                      {criterion?.name ?? code}
                    </p>
                    {isDraft && onConfigureCriterion ? (
                      <button
                        type="button"
                        onClick={() => onConfigureCriterion(activeBlock.id, code)}
                        className="text-drive-blue shrink-0 cursor-pointer text-[11px] font-semibold hover:underline"
                      >
                        Xem trước
                      </button>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    {fields.map((field) => (
                      <label
                        key={field.key}
                        className="text-fg-muted hover:text-fg flex cursor-pointer items-center gap-2.5 py-1 text-[12.5px] transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={!activeBlock.hiddenFieldLabels?.[code]?.includes(field.key)}
                          disabled={!isDraft}
                          onChange={(event) =>
                            onFieldLabelVisible(
                              activeBlock.id,
                              code,
                              field.key,
                              event.target.checked,
                            )
                          }
                          className="accent-drive-blue size-3.5 cursor-pointer rounded"
                        />
                        <span>Hiện nhãn “{field.label || field.key}”</span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
            {(assignedByBlock.get(activeBlock.id) ?? []).length === 0 && (
              <p className="bg-surface-2/60 text-fg-muted rounded-xl px-3 py-2.5 text-[12px]">
                Gắn tiêu chí vào mục này để tùy chỉnh hiển thị nhãn trường con.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Định dạng chữ & Cỡ chữ */}
      <div>
        <label className="text-fg-subtle mb-2 block text-[11px] font-semibold tracking-[0.05em] uppercase">
          Văn bản &amp; Cỡ chữ
        </label>
        <div className="flex items-center gap-2">
          <div className="bg-surface-2 flex items-center gap-0.5 rounded-lg p-1">
            {(
              [
                { cmd: 'bold', icon: Bold, title: 'In đậm (Ctrl+B)' },
                { cmd: 'italic', icon: Italic, title: 'In nghiêng (Ctrl+I)' },
                { cmd: 'underline', icon: Underline, title: 'Gạch chân (Ctrl+U)' },
                { cmd: 'removeFormat', icon: RemoveFormatting, title: 'Xóa định dạng' },
              ] as const
            ).map(({ cmd, icon: Icon, title }) => (
              <button
                key={cmd}
                type="button"
                disabled={!isDraft}
                title={title}
                aria-label={title}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onRichCommand(cmd);
                }}
                className={cn(
                  'focus-visible:ring-accent/40 grid size-7.5 cursor-pointer place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40',
                  cmd === 'removeFormat'
                    ? 'text-fg-muted hover:bg-danger-soft hover:text-danger'
                    : 'text-fg-muted hover:bg-drive-surface hover:text-fg hover:shadow-2xs',
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>

          <select
            aria-label="Cỡ chữ mục đang chọn"
            disabled={!isDraft}
            value={activeBlock.style.fontSize}
            onChange={(e) => onFontSizeChange(Number(e.target.value))}
            className="border-line/80 bg-surface-2/75 text-fg focus:border-drive-blue h-9.5 flex-1 cursor-pointer rounded-lg border px-2.5 text-[12.5px] font-medium outline-none disabled:pointer-events-none disabled:opacity-45"
          >
            {[10, 11, 12, 13, 14, 15, 16, 18].map((pt) => (
              <option key={pt} value={pt} className="bg-drive-surface text-fg">
                {pt === 12 ? '12 pt (Chuẩn)' : `${pt} pt`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Căn lề mục */}
      <div>
        <label className="text-fg-subtle mb-2 block text-[11px] font-semibold tracking-[0.05em] uppercase">
          Căn lề đoạn
        </label>
        <div className="bg-surface-2 grid grid-cols-4 gap-1 rounded-lg p-1">
          {(
            [
              { icon: AlignLeft, key: 'left' as const, label: 'Căn lề trái' },
              { icon: AlignCenter, key: 'center' as const, label: 'Căn lề giữa' },
              { icon: AlignRight, key: 'right' as const, label: 'Căn lề phải' },
              { icon: AlignJustify, key: 'justify' as const, label: 'Căn đều hai bên' },
            ] as const
          ).map(({ icon: Icon, key, label }) => (
            <button
              key={key}
              type="button"
              disabled={!isDraft}
              title={label}
              aria-label={label}
              aria-pressed={activeBlock.style.align === key}
              onClick={() => onAlign(key)}
              className={cn(
                'focus-visible:ring-accent/40 flex h-8 cursor-pointer items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40',
                activeBlock.style.align === key
                  ? 'bg-drive-surface text-drive-blue shadow-2xs'
                  : 'text-fg-muted hover:text-fg',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      {/* Khoảng cách lề */}
      <div>
        <label className="text-fg-subtle mb-2 block text-[11px] font-semibold tracking-[0.05em] uppercase">
          Khoảng cách lề
        </label>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { key: 'marginTop' as const, label: 'Trên', value: activeBlock.style.marginTop ?? 0 },
              {
                key: 'marginBottom' as const,
                label: 'Dưới',
                value: activeBlock.style.marginBottom ?? 0,
              },
            ] as const
          ).map(({ key, label, value }) => (
            <label
              key={key}
              className="border-line/80 bg-surface-2/75 focus-within:border-drive-blue flex items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors"
            >
              <span className="text-fg-muted text-[12px]">{label}</span>
              <span className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={40}
                  disabled={!isDraft}
                  value={value}
                  onChange={(e) => onMarginChange(key, Number(e.target.value))}
                  className="text-fg w-11 bg-transparent text-right text-[13px] font-semibold tabular-nums outline-none disabled:opacity-45"
                />
                <span className="text-fg-subtle text-[11px]">px</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Thứ tự & Thao tác mục */}
      <div className="border-line/70 border-t pt-4">
        <p className="text-fg-subtle mb-2 text-[11px] font-semibold tracking-[0.05em] uppercase">
          Thứ tự &amp; Thao tác
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!isDraft || activeBlockIndex <= 0}
            onClick={() => onMoveBlock('UP')}
            className="bg-surface-2 text-fg hover:bg-surface-3/80 focus-visible:ring-accent/40 inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-35"
          >
            <ArrowUp className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Lên trên</span>
          </button>

          <button
            type="button"
            disabled={!isDraft || activeBlockIndex >= blocksLength - 1}
            onClick={() => onMoveBlock('DOWN')}
            className="bg-surface-2 text-fg hover:bg-surface-3/80 focus-visible:ring-accent/40 inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-35"
          >
            <ArrowDown className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Xuống dưới</span>
          </button>

          <button
            type="button"
            disabled={!isDraft}
            onClick={onDuplicateBlock}
            className="bg-surface-2 text-fg hover:bg-surface-3/80 focus-visible:ring-accent/40 inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-35"
          >
            <Copy className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Nhân bản</span>
          </button>

          <button
            type="button"
            disabled={!isDraft}
            onClick={onDeleteBlock}
            className="bg-danger-soft/80 text-danger hover:bg-danger-soft focus-visible:ring-danger/40 inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-35"
          >
            <Trash2 className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Xóa mục</span>
          </button>
        </div>
      </div>
    </div>
  );
}
