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
  Minus,
  Plus,
  SlidersHorizontal,
  Trash2,
  Underline,
  X,
} from 'lucide-react';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import type { CanvasBlocks } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-blocks';
import type { CanvasTools } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-tools';
import { cn } from '@/lib/utils';

const FONT_SIZE_STEPS = [10, 11, 12, 13, 14, 15, 16, 18] as const;

export interface CanvasQuickStyleActions {
  onAlign: (align: 'left' | 'center' | 'right' | 'justify') => void;
  onDelete: (blockId: string) => void;
  onDuplicate: (block: CanvasDocumentBlock, index: number) => void;
  onFontSizeChange: (sizePt: number) => void;
  onMove: (index: number, direction: 'UP' | 'DOWN') => void;
  onOpenFullPanel: (blockId: string) => void;
  onRichCommand: (command: string) => void;
}

export function buildQuickStyleActions({
  blocksApi,
  onOpenFullPanel,
  requestScrollToBlock,
  tools,
}: {
  blocksApi: CanvasBlocks;
  onOpenFullPanel: (blockId: string) => void;
  requestScrollToBlock: (blockId: string | null) => void;
  tools: CanvasTools;
}): CanvasQuickStyleActions {
  return {
    onAlign: (align) => blocksApi.updateActiveBlockStyle({ align }),
    onDelete: (blockId) => blocksApi.deleteBlock(blockId),
    onDuplicate: (block, index) => {
      const newId = blocksApi.duplicateBlock(block, index);
      requestScrollToBlock(newId);
    },
    onFontSizeChange: (sizePt) => tools.handleFontSizeChange(sizePt),
    onMove: (index, direction) => blocksApi.moveBlock(index, direction),
    onOpenFullPanel,
    onRichCommand: (command) => tools.executeRichCommand(command),
  };
}

interface CanvasQuickStyleBarProps {
  actions: CanvasQuickStyleActions;
  block: CanvasDocumentBlock;
  blockIndex: number;
  blocksLength: number;
  onClose: () => void;
}

function resolveSteppedFontSize(currentSize: number, delta: -1 | 1): number {
  const nearestIdx = FONT_SIZE_STEPS.reduce((bestIdx, size, idx) => {
    const bestDiff = Math.abs(FONT_SIZE_STEPS[bestIdx] - currentSize);
    return Math.abs(size - currentSize) < bestDiff ? idx : bestIdx;
  }, 0);
  const nextIdx = Math.max(0, Math.min(FONT_SIZE_STEPS.length - 1, nearestIdx + delta));
  return FONT_SIZE_STEPS[nextIdx];
}

/**
 * Thanh căn chỉnh nhanh dạng hàng ngang xuất hiện ngay cạnh dòng đang chọn
 * khi bấm nút `Định dạng` (giữ nguyên con trỏ & vùng bôi đen chữ).
 */
export function CanvasQuickStyleBar({
  actions,
  block,
  blockIndex,
  blocksLength,
  onClose,
}: CanvasQuickStyleBarProps) {
  const fontSize = block.style.fontSize ?? 12;
  const canDecrease = fontSize > FONT_SIZE_STEPS[0];
  const canIncrease = fontSize < FONT_SIZE_STEPS[FONT_SIZE_STEPS.length - 1];
  const placeBelow = blockIndex === 0;

  const preventFocusLoss = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const iconBtnClass =
    'text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 grid size-8 shrink-0 cursor-pointer place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-35 md:size-7';

  return (
    <div
      role="toolbar"
      aria-label="Thanh căn chỉnh nhanh"
      draggable={false}
      onDragStart={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onMouseDown={preventFocusLoss}
      onClick={(event) => event.stopPropagation()}
      className={cn(
        'border-line/85 bg-drive-surface text-fg absolute right-0 z-30 flex max-w-[min(calc(100vw-2.5rem),720px)] [scrollbar-width:none] items-center gap-0.5 overflow-x-auto rounded-xl border px-1.5 py-1 text-left font-sans text-xs font-normal not-italic no-underline shadow-lg select-none print:hidden [&::-webkit-scrollbar]:hidden',
        placeBelow ? 'top-full mt-2' : 'bottom-full mb-4 md:mb-3.5',
      )}
    >
      {/* Kiểu chữ: Đậm / Nghiêng / Gạch chân */}
      {(
        [
          { cmd: 'bold', icon: Bold, title: 'In đậm (Ctrl+B)' },
          { cmd: 'italic', icon: Italic, title: 'In nghiêng (Ctrl+I)' },
          { cmd: 'underline', icon: Underline, title: 'Gạch chân (Ctrl+U)' },
        ] as const
      ).map(({ cmd, icon: Icon, title }) => (
        <button
          key={cmd}
          type="button"
          title={title}
          aria-label={title}
          onMouseDown={preventFocusLoss}
          onClick={() => actions.onRichCommand(cmd)}
          className={iconBtnClass}
        >
          <Icon className="size-3.5" aria-hidden="true" />
        </button>
      ))}

      <span aria-hidden="true" className="bg-line/70 mx-0.5 h-4 w-px shrink-0" />

      {/* Cỡ chữ (- | 12pt | +) */}
      <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Cỡ chữ">
        <button
          type="button"
          disabled={!canDecrease}
          title="Giảm cỡ chữ"
          aria-label="Giảm cỡ chữ"
          onMouseDown={preventFocusLoss}
          onClick={() => actions.onFontSizeChange(resolveSteppedFontSize(fontSize, -1))}
          className={iconBtnClass}
        >
          <Minus className="size-3" aria-hidden="true" />
        </button>
        <span className="text-fg min-w-[34px] text-center font-mono text-[11px] font-semibold tabular-nums">
          {fontSize}pt
        </span>
        <button
          type="button"
          disabled={!canIncrease}
          title="Tăng cỡ chữ"
          aria-label="Tăng cỡ chữ"
          onMouseDown={preventFocusLoss}
          onClick={() => actions.onFontSizeChange(resolveSteppedFontSize(fontSize, 1))}
          className={iconBtnClass}
        >
          <Plus className="size-3" aria-hidden="true" />
        </button>
      </div>

      <span aria-hidden="true" className="bg-line/70 mx-0.5 h-4 w-px shrink-0" />

      {/* Căn lề */}
      {(
        [
          { icon: AlignLeft, key: 'left' as const, label: 'Căn trái' },
          { icon: AlignCenter, key: 'center' as const, label: 'Căn giữa' },
          { icon: AlignRight, key: 'right' as const, label: 'Căn phải' },
          { icon: AlignJustify, key: 'justify' as const, label: 'Căn đều' },
        ] as const
      ).map(({ icon: Icon, key, label }) => {
        const active = block.style.align === key;
        return (
          <button
            key={key}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            onMouseDown={preventFocusLoss}
            onClick={() => actions.onAlign(key)}
            className={cn(
              iconBtnClass,
              active && 'bg-drive-blue-container text-drive-blue-on-container hover:opacity-90',
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
          </button>
        );
      })}

      <span aria-hidden="true" className="bg-line/70 mx-0.5 h-4 w-px shrink-0" />

      {/* Di chuyển / Nhân bản / Xóa */}
      <button
        type="button"
        disabled={blockIndex <= 0}
        title="Di chuyển lên"
        aria-label="Di chuyển lên"
        onMouseDown={preventFocusLoss}
        onClick={() => actions.onMove(blockIndex, 'UP')}
        className={iconBtnClass}
      >
        <ArrowUp className="size-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={blockIndex >= blocksLength - 1}
        title="Di chuyển xuống"
        aria-label="Di chuyển xuống"
        onMouseDown={preventFocusLoss}
        onClick={() => actions.onMove(blockIndex, 'DOWN')}
        className={iconBtnClass}
      >
        <ArrowDown className="size-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Nhân bản mục"
        aria-label="Nhân bản mục"
        onMouseDown={preventFocusLoss}
        onClick={() => actions.onDuplicate(block, blockIndex)}
        className={iconBtnClass}
      >
        <Copy className="size-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Xóa mục"
        aria-label="Xóa mục"
        onMouseDown={preventFocusLoss}
        onClick={() => actions.onDelete(block.id)}
        className="text-danger hover:bg-danger-soft focus-visible:ring-danger/40 grid size-8 shrink-0 cursor-pointer place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 md:size-7"
      >
        <Trash2 className="size-3.5" aria-hidden="true" />
      </button>

      <span aria-hidden="true" className="bg-line/70 mx-0.5 h-4 w-px shrink-0" />

      {/* Mở bảng chi tiết bên phải (lề, nhãn trường...) & đóng */}
      <button
        type="button"
        title="Mở bảng định dạng đầy đủ"
        aria-label="Mở bảng định dạng đầy đủ"
        onMouseDown={preventFocusLoss}
        onClick={() => {
          actions.onOpenFullPanel(block.id);
          onClose();
        }}
        className={iconBtnClass}
      >
        <SlidersHorizontal className="size-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Đóng thanh nhanh"
        aria-label="Đóng thanh nhanh"
        onMouseDown={preventFocusLoss}
        onClick={onClose}
        className={iconBtnClass}
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
