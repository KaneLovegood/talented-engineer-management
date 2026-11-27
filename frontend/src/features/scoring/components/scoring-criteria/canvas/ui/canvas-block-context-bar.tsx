'use client';

import { useRef, useState } from 'react';

import {
  MaterialAddIcon,
  MaterialArrowDownwardIcon,
  MaterialArrowUpwardIcon,
  MaterialContentCopyIcon,
  MaterialDeleteIcon,
  MaterialFormatAlignCenterIcon,
  MaterialFormatAlignJustifyIcon,
  MaterialFormatAlignLeftIcon,
  MaterialFormatAlignRightIcon,
  MaterialFormatBoldIcon,
  MaterialFormatClearIcon,
  MaterialFormatItalicIcon,
  MaterialFormatUnderlinedIcon,
  MaterialTuneIcon,
} from '@/components/ui/material-icons';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type {
  CanvasBlockType,
  CanvasDocumentBlock,
} from '@/features/admission-cycles/types/application-form-template.types';
import { getBlockDisplayLabel } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog';
import { CanvasBlockPickerPopover } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-inline-inserter';
import { cn } from '@/lib/utils';

interface CanvasBlockContextBarProps {
  activeBlock: CanvasDocumentBlock;
  activeBlockIndex: number;
  blocksLength: number;
  onAlign: (align: 'left' | 'center' | 'right' | 'justify') => void;
  onDeleteBlock: () => void;
  onDuplicateBlock: () => void;
  onFontSizeChange: (sizePt: number) => void;
  onInsertBelow?: (type: CanvasBlockType) => void;
  onMoveBlock: (direction: 'UP' | 'DOWN') => void;
  onOpenAdvancedStyle: () => void;
  onRichCommand: (command: string) => void;
}

const ALIGN_ITEMS = [
  { icon: MaterialFormatAlignLeftIcon, key: 'left' as const, label: 'Căn lề trái' },
  { icon: MaterialFormatAlignCenterIcon, key: 'center' as const, label: 'Căn lề giữa' },
  { icon: MaterialFormatAlignRightIcon, key: 'right' as const, label: 'Căn lề phải' },
  { icon: MaterialFormatAlignJustifyIcon, key: 'justify' as const, label: 'Căn đều hai bên' },
] as const;

/**
 * Thanh định dạng ngữ cảnh nổi cho mục đang chọn trên tờ A4.
 * Hiển thị tên loại mục dễ hiểu thay mã kỹ thuật, kèm nút `+ Chèn dưới` tiện cho cảm ứng/bàn phím.
 */
export function CanvasBlockContextBar({
  activeBlock,
  activeBlockIndex,
  blocksLength,
  onAlign,
  onDeleteBlock,
  onDuplicateBlock,
  onFontSizeChange,
  onInsertBelow,
  onMoveBlock,
  onOpenAdvancedStyle,
  onRichCommand,
}: CanvasBlockContextBarProps) {
  const insertBtnRef = useRef<HTMLButtonElement>(null);
  const [isInsertOpen, setIsInsertOpen] = useState(false);

  const blockLabel = getBlockDisplayLabel(activeBlock.type);
  const iconBtnClass =
    'grid size-7 shrink-0 cursor-pointer place-items-center rounded-full text-slate-200 transition-colors outline-none hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 disabled:pointer-events-none disabled:opacity-35';

  return (
    <div className="flex justify-center print:hidden">
      <div
        role="toolbar"
        aria-label={`Tùy chỉnh ${blockLabel}`}
        className="no-scrollbar inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-slate-700/80 bg-slate-900/95 px-2 py-1 text-xs text-slate-100 shadow-lg shadow-slate-950/20 backdrop-blur-md select-none"
      >
        <span
          title={blockLabel}
          className="mr-1 inline-flex h-6 max-w-[145px] shrink-0 items-center truncate rounded-full bg-white/12 px-2.5 text-[11px] font-semibold text-sky-200"
        >
          <span className="truncate">{blockLabel}</span>
        </span>

        {/* Rich text commands (preventDefault onMouseDown preserves contentEditable selection) */}
        <SimpleTooltip content="In đậm (Ctrl+B)">
          <button
            type="button"
            aria-label="In đậm"
            onMouseDown={(event) => {
              event.preventDefault();
              onRichCommand('bold');
            }}
            className={iconBtnClass}
          >
            <MaterialFormatBoldIcon className="size-4" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip content="In nghiêng (Ctrl+I)">
          <button
            type="button"
            aria-label="In nghiêng"
            onMouseDown={(event) => {
              event.preventDefault();
              onRichCommand('italic');
            }}
            className={iconBtnClass}
          >
            <MaterialFormatItalicIcon className="size-4" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip content="Gạch chân (Ctrl+U)">
          <button
            type="button"
            aria-label="Gạch chân"
            onMouseDown={(event) => {
              event.preventDefault();
              onRichCommand('underline');
            }}
            className={iconBtnClass}
          >
            <MaterialFormatUnderlinedIcon className="size-4" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip content="Xóa định dạng chữ">
          <button
            type="button"
            aria-label="Xóa định dạng chữ"
            onMouseDown={(event) => {
              event.preventDefault();
              onRichCommand('removeFormat');
            }}
            className={iconBtnClass}
          >
            <MaterialFormatClearIcon className="size-3.5" />
          </button>
        </SimpleTooltip>

        <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-white/15" />

        {/* Cỡ chữ */}
        <select
          aria-label="Cỡ chữ mục đang chọn"
          value={activeBlock.style.fontSize}
          onChange={(event) => onFontSizeChange(Number(event.target.value))}
          className="h-7 shrink-0 cursor-pointer rounded-full border border-white/15 bg-white/10 px-2 text-[11px] font-semibold text-white outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/40"
        >
          {[10, 11, 12, 13, 14, 15, 16, 18].map((pt) => (
            <option key={pt} value={pt} className="bg-slate-900 text-white">
              {pt} pt
            </option>
          ))}
        </select>

        <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-white/15" />

        {/* Căn lề */}
        {ALIGN_ITEMS.map(({ icon: Icon, key, label }) => {
          const active = activeBlock.style.align === key;
          return (
            <SimpleTooltip key={key} content={label}>
              <button
                type="button"
                aria-label={label}
                aria-pressed={active}
                onClick={() => onAlign(key)}
                className={cn(
                  iconBtnClass,
                  active && 'bg-white text-slate-950 hover:bg-white hover:text-slate-950',
                )}
              >
                <Icon className="size-3.5" />
              </button>
            </SimpleTooltip>
          );
        })}

        <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-white/15" />

        {/* Chèn mục ngay bên dưới (tiện trên cảm ứng / bàn phím) */}
        {onInsertBelow ? (
          <>
            <SimpleTooltip content="Chèn mục mới ngay bên dưới">
              <button
                ref={insertBtnRef}
                type="button"
                aria-label="Chèn mục mới ngay bên dưới"
                aria-expanded={isInsertOpen}
                aria-haspopup="menu"
                onClick={(event) => {
                  event.stopPropagation();
                  setIsInsertOpen((prev) => !prev);
                }}
                className={cn(
                  'inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                  isInsertOpen
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-white/12 text-sky-200 hover:bg-white/20 hover:text-white',
                )}
              >
                <MaterialAddIcon className="size-3.5 shrink-0" />
                <span className="hidden sm:inline">Chèn dưới</span>
              </button>
            </SimpleTooltip>

            <CanvasBlockPickerPopover
              open={isInsertOpen}
              anchorRef={insertBtnRef}
              align="end"
              onClose={() => setIsInsertOpen(false)}
              onSelect={(type) => onInsertBelow(type)}
            />
          </>
        ) : null}

        {/* Thứ tự & thao tác mục */}
        <SimpleTooltip content="Di chuyển mục lên trên">
          <button
            type="button"
            aria-label="Di chuyển mục lên trên"
            disabled={activeBlockIndex <= 0}
            onClick={() => onMoveBlock('UP')}
            className={iconBtnClass}
          >
            <MaterialArrowUpwardIcon className="size-3.5" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip content="Di chuyển mục xuống dưới">
          <button
            type="button"
            aria-label="Di chuyển mục xuống dưới"
            disabled={activeBlockIndex >= blocksLength - 1}
            onClick={() => onMoveBlock('DOWN')}
            className={iconBtnClass}
          >
            <MaterialArrowDownwardIcon className="size-3.5" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip content="Nhân bản mục này">
          <button
            type="button"
            aria-label="Nhân bản mục này"
            onClick={onDuplicateBlock}
            className={iconBtnClass}
          >
            <MaterialContentCopyIcon className="size-3.5" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip content="Tùy chỉnh lề & nhãn tiêu chí">
          <button
            type="button"
            aria-label="Mở bảng tùy chỉnh mục"
            onClick={onOpenAdvancedStyle}
            className={iconBtnClass}
          >
            <MaterialTuneIcon className="size-3.5" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip content="Xóa mục này">
          <button
            type="button"
            aria-label="Xóa mục này"
            onClick={onDeleteBlock}
            className={cn(iconBtnClass, 'text-rose-300 hover:bg-rose-500/25 hover:text-rose-100')}
          >
            <MaterialDeleteIcon className="size-3.5" />
          </button>
        </SimpleTooltip>
      </div>
    </div>
  );
}
