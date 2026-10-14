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

// Tab định dạng khối đang chọn, tách từ application-form-canvas.tsx.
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
      <div className="py-8 text-center text-xs text-slate-400">
        Nhấp vào một khối bất kỳ trên tờ đơn để bắt đầu chỉnh sửa định dạng.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {criteriaMode && CRITERION_ASSIGNABLE_BLOCK_TYPES.includes(activeBlock.type) && (
        <div className="border-b border-slate-200 pb-4">
          <h3 className="text-xs font-bold text-slate-800">Nhãn trường thành tích</h3>
          <p className="mt-1 text-[11px] text-slate-500">
            Bỏ chọn để chỉ hiện giá trị trên lá đơn.
          </p>
          <div className="mt-2 space-y-2">
            {(assignedByBlock.get(activeBlock.id) ?? []).map((code) => {
              const criterion = criteriaByCode.get(code);
              const fields = criterion?.inputSchema.filter((field) => field.type !== 'file') ?? [];
              if (fields.length === 0) {
                return null;
              }
              return (
                <div key={code} className="rounded-lg border border-slate-200 p-2">
                  <p className="mb-1 text-[11px] font-semibold text-slate-800">
                    {criterion?.name ?? code}
                  </p>
                  {fields.map((field) => (
                    <label
                      key={field.key}
                      className="flex cursor-pointer items-center gap-2 py-1 text-xs text-slate-700"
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
              <p className="text-[11px] text-slate-500">Gán tiêu chí vào khối để tùy chỉnh nhãn.</p>
            )}
          </div>
        </div>
      )}
      {/* Định dạng chữ nhanh */}
      <div>
        <label className="mb-1.5 block text-[11px] font-bold text-slate-700 uppercase">
          Định dạng chữ
        </label>
        <div className="flex items-center gap-1.5">
          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              title="In đậm (Ctrl+B)"
              onMouseDown={(e) => {
                e.preventDefault();
                onRichCommand('bold');
              }}
              className="hover:text-accent cursor-pointer rounded px-2 py-1 text-slate-700 hover:bg-white hover:shadow-xs"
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
              className="hover:text-accent cursor-pointer rounded px-2 py-1 text-slate-700 hover:bg-white hover:shadow-xs"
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
              className="hover:text-accent cursor-pointer rounded px-2 py-1 text-slate-700 hover:bg-white hover:shadow-xs"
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
              className="cursor-pointer rounded px-2 py-1 text-slate-700 hover:bg-white hover:text-red-600 hover:shadow-xs"
            >
              <RemoveFormatting className="size-3.5" />
            </button>
          </div>

          {/* Dropdown cỡ chữ */}
          <select
            value={activeBlock.style.fontSize}
            onChange={(e) => onFontSizeChange(Number(e.target.value))}
            className="h-8 flex-1 cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-700 outline-none"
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

      {/* Căn lề khối */}
      <div>
        <label className="mb-1.5 block text-[11px] font-bold text-slate-700 uppercase">
          Căn lề khối
        </label>
        <div className="grid grid-cols-4 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            title="Căn lề trái"
            onClick={() => onAlign('left')}
            className={`flex cursor-pointer items-center justify-center rounded py-1.5 transition-all ${
              activeBlock.style.align === 'left'
                ? 'text-accent bg-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <AlignLeft className="size-4" />
          </button>
          <button
            type="button"
            title="Căn lề giữa"
            onClick={() => onAlign('center')}
            className={`flex cursor-pointer items-center justify-center rounded py-1.5 transition-all ${
              activeBlock.style.align === 'center'
                ? 'text-accent bg-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <AlignCenter className="size-4" />
          </button>
          <button
            type="button"
            title="Căn lề phải"
            onClick={() => onAlign('right')}
            className={`flex cursor-pointer items-center justify-center rounded py-1.5 transition-all ${
              activeBlock.style.align === 'right'
                ? 'text-accent bg-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <AlignRight className="size-4" />
          </button>
          <button
            type="button"
            title="Căn đều hai bên"
            onClick={() => onAlign('justify')}
            className={`flex cursor-pointer items-center justify-center rounded py-1.5 transition-all ${
              activeBlock.style.align === 'justify'
                ? 'text-accent bg-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <AlignJustify className="size-4" />
          </button>
        </div>
      </div>

      {/* Khoảng cách lề (px) */}
      <div>
        <label className="mb-1.5 block text-[11px] font-bold text-slate-700 uppercase">
          Khoảng cách lề (px)
        </label>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
            <span className="text-[11px] text-slate-500">Trên:</span>
            <input
              type="number"
              min={0}
              max={40}
              value={activeBlock.style.marginTop ?? 0}
              onChange={(e) => onMarginChange('marginTop', Number(e.target.value))}
              className="w-12 bg-transparent text-right font-bold text-slate-800 outline-none"
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
            <span className="text-[11px] text-slate-500">Dưới:</span>
            <input
              type="number"
              min={0}
              max={40}
              value={activeBlock.style.marginBottom ?? 0}
              onChange={(e) => onMarginChange('marginBottom', Number(e.target.value))}
              className="w-12 bg-transparent text-right font-bold text-slate-800 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Thứ tự & Thao tác khối */}
      <div className="border-t border-slate-100 pt-3">
        <label className="mb-1.5 block text-[11px] font-bold text-slate-700 uppercase">
          Thứ tự & Thao tác khối
        </label>
        <div className="grid grid-cols-4 gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={activeBlockIndex <= 0}
            onClick={() => onMoveBlock('UP')}
            className="h-8 cursor-pointer text-slate-700"
            title="Di chuyển lên trên"
          >
            <ArrowUp className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={activeBlockIndex >= blocksLength - 1}
            onClick={() => onMoveBlock('DOWN')}
            className="h-8 cursor-pointer text-slate-700"
            title="Di chuyển xuống dưới"
          >
            <ArrowDown className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDuplicateBlock}
            className="h-8 cursor-pointer text-slate-700"
            title="Nhân bản khối này"
          >
            <Copy className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDeleteBlock}
            className="h-8 cursor-pointer text-red-600 hover:border-red-300 hover:bg-red-50"
            title="Xóa khối này"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
