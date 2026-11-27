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
  RemoveFormatting,
  Trash2,
  Underline,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import { getBlockDisplayLabel } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog';
import { CRITERION_ASSIGNABLE_BLOCK_TYPES } from '@/features/scoring/components/scoring-criteria/canvas/lib/criterion-assign';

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
  onDeleteBlock: () => void;
  onDuplicateBlock: () => void;
  onFieldLabelVisible: (blockId: string, code: string, fieldKey: string, visible: boolean) => void;
  onFontSizeChange: (sizePt: number) => void;
  onMarginChange: (key: 'marginTop' | 'marginBottom', value: number) => void;
  onMoveBlock: (direction: 'UP' | 'DOWN') => void;
  onRichCommand: (command: string) => void;
}

/** Tab tùy chỉnh mục đang chọn (nhãn trường con tiêu chí, định dạng chữ, căn lề, khoảng cách, thứ tự). */
export function CanvasStyleTab({
  activeBlock,
  activeBlockIndex,
  assignedByBlock,
  blocksLength,
  criteriaByCode,
  criteriaMode,
  isDraft,
  onAlign,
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
      <div className="text-fg-muted py-8 text-center text-xs leading-relaxed">
        Nhấp vào một mục bất kỳ trên tờ đơn để tùy chỉnh lề, căn chỉnh và định dạng.
      </div>
    );
  }

  const blockLabel = getBlockDisplayLabel(activeBlock.type);

  return (
    <div className="space-y-4">
      <div className="border-line/70 bg-surface-1 flex items-center justify-between rounded-xl border px-3 py-2">
        <span className="text-fg-muted text-[11px] font-medium">Mục đang chọn</span>
        <span className="text-fg max-w-[180px] truncate text-xs font-semibold">{blockLabel}</span>
      </div>

      {criteriaMode && CRITERION_ASSIGNABLE_BLOCK_TYPES.includes(activeBlock.type) && (
        <div className="border-line border-b pb-4">
          <h3 className="text-fg text-xs font-bold">Nhãn trường thành tích</h3>
          <p className="text-fg-muted mt-1 text-[11px]">
            Bỏ chọn để chỉ hiển thị giá trị trên lá đơn in.
          </p>
          <div className="mt-2 space-y-2">
            {(assignedByBlock.get(activeBlock.id) ?? []).map((code) => {
              const criterion = criteriaByCode.get(code);
              const fields = criterion?.inputSchema.filter((field) => field.type !== 'file') ?? [];
              if (fields.length === 0) {
                return null;
              }
              return (
                <div key={code} className="border-line bg-surface-1 rounded-xl border p-2.5">
                  <p className="text-fg mb-1 text-[11px] font-semibold">
                    {criterion?.name ?? code}
                  </p>
                  {fields.map((field) => (
                    <label
                      key={field.key}
                      className="text-fg-muted hover:text-fg flex cursor-pointer items-center gap-2 py-1 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={!activeBlock.hiddenFieldLabels?.[code]?.includes(field.key)}
                        disabled={!isDraft}
                        onChange={(event) =>
                          onFieldLabelVisible(activeBlock.id, code, field.key, event.target.checked)
                        }
                      />
                      <span>Hiện nhãn “{field.label || field.key}”</span>
                    </label>
                  ))}
                </div>
              );
            })}
            {(assignedByBlock.get(activeBlock.id) ?? []).length === 0 && (
              <p className="text-fg-muted text-[11px]">
                Gắn tiêu chí vào mục này để tùy chỉnh hiển thị nhãn trường con.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Định dạng chữ nhanh */}
      <div>
        <label className="text-fg-muted mb-1.5 block text-[11px] font-bold uppercase">
          Định dạng chữ
        </label>
        <div className="flex items-center gap-1.5">
          <div className="border-line bg-surface-1 flex rounded-lg border p-0.5">
            <button
              type="button"
              title="In đậm (Ctrl+B)"
              onMouseDown={(e) => {
                e.preventDefault();
                onRichCommand('bold');
              }}
              className="text-fg-muted hover:bg-drive-surface hover:text-accent cursor-pointer rounded px-2 py-1 hover:shadow-xs"
            >
              <Bold className="size-3.5" />
            </button>
            <button
              type="button"
              title="In nghiêng (Ctrl+I)"
              onMouseDown={(e) => {
                e.preventDefault();
                onRichCommand('italic');
              }}
              className="text-fg-muted hover:bg-drive-surface hover:text-accent cursor-pointer rounded px-2 py-1 hover:shadow-xs"
            >
              <Italic className="size-3.5" />
            </button>
            <button
              type="button"
              title="Gạch chân (Ctrl+U)"
              onMouseDown={(e) => {
                e.preventDefault();
                onRichCommand('underline');
              }}
              className="text-fg-muted hover:bg-drive-surface hover:text-accent cursor-pointer rounded px-2 py-1 hover:shadow-xs"
            >
              <Underline className="size-3.5" />
            </button>
            <button
              type="button"
              title="Xóa định dạng"
              onMouseDown={(e) => {
                e.preventDefault();
                onRichCommand('removeFormat');
              }}
              className="text-fg-muted hover:bg-drive-surface cursor-pointer rounded px-2 py-1 hover:text-rose-600 hover:shadow-xs"
            >
              <RemoveFormatting className="size-3.5" />
            </button>
          </div>

          <select
            aria-label="Cỡ chữ mục đang chọn"
            value={activeBlock.style.fontSize}
            onChange={(e) => onFontSizeChange(Number(e.target.value))}
            className="border-line bg-surface-1 text-fg h-8 flex-1 cursor-pointer rounded-lg border px-2 text-xs font-semibold outline-none"
          >
            <option value={10}>10 pt</option>
            <option value={11}>11 pt</option>
            <option value={12}>12 pt (Chuẩn)</option>
            <option value={13}>13 pt</option>
            <option value={14}>14 pt</option>
            <option value={15}>15 pt</option>
            <option value={16}>16 pt</option>
            <option value={18}>18 pt</option>
          </select>
        </div>
      </div>

      {/* Căn lề mục */}
      <div>
        <label className="text-fg-muted mb-1.5 block text-[11px] font-bold uppercase">
          Căn lề mục
        </label>
        <div className="border-line bg-surface-1 grid grid-cols-4 gap-1 rounded-lg border p-1">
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
              title={label}
              aria-label={label}
              onClick={() => onAlign(key)}
              className={`flex cursor-pointer items-center justify-center rounded py-1.5 transition-all ${
                activeBlock.style.align === key
                  ? 'bg-drive-surface text-accent font-bold shadow-xs'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>

      {/* Khoảng cách lề (px) */}
      <div>
        <label className="text-fg-muted mb-1.5 block text-[11px] font-bold uppercase">
          Khoảng cách lề (px)
        </label>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="border-line bg-surface-1 flex items-center justify-between rounded-lg border px-2.5 py-1.5">
            <span className="text-fg-muted text-[11px]">Trên:</span>
            <input
              type="number"
              min={0}
              max={40}
              value={activeBlock.style.marginTop ?? 0}
              onChange={(e) => onMarginChange('marginTop', Number(e.target.value))}
              className="text-fg w-12 bg-transparent text-right font-bold outline-none"
            />
          </div>
          <div className="border-line bg-surface-1 flex items-center justify-between rounded-lg border px-2.5 py-1.5">
            <span className="text-fg-muted text-[11px]">Dưới:</span>
            <input
              type="number"
              min={0}
              max={40}
              value={activeBlock.style.marginBottom ?? 0}
              onChange={(e) => onMarginChange('marginBottom', Number(e.target.value))}
              className="text-fg w-12 bg-transparent text-right font-bold outline-none"
            />
          </div>
        </div>
      </div>

      {/* Thứ tự & Thao tác mục */}
      <div className="border-line/70 border-t pt-3">
        <label className="text-fg-muted mb-1.5 block text-[11px] font-bold uppercase">
          Thứ tự & Thao tác mục
        </label>
        <div className="grid grid-cols-4 gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={activeBlockIndex <= 0}
            onClick={() => onMoveBlock('UP')}
            className="h-8 cursor-pointer"
            title="Di chuyển mục lên trên"
          >
            <ArrowUp className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={activeBlockIndex >= blocksLength - 1}
            onClick={() => onMoveBlock('DOWN')}
            className="h-8 cursor-pointer"
            title="Di chuyển mục xuống dưới"
          >
            <ArrowDown className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDuplicateBlock}
            className="h-8 cursor-pointer"
            title="Nhân bản mục này"
          >
            <Copy className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDeleteBlock}
            className="h-8 cursor-pointer text-rose-600 hover:border-rose-300 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            title="Xóa mục này"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
