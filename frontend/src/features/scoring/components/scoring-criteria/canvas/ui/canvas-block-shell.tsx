'use client';

import { Copy, SlidersHorizontal, Trash2 } from 'lucide-react';
import { type DragEvent, type ReactNode, useEffect, useState } from 'react';

import {
  MaterialAddIcon,
  MaterialCloseIcon,
  MaterialDragIndicatorIcon,
  MaterialLinkIcon,
  MaterialTuneIcon,
} from '@/components/ui/material-icons';
import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import { getBlockDisplayLabel } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog';
import {
  type CanvasQuickStyleActions,
  CanvasQuickStyleBar,
} from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-quick-style-bar';

interface CanvasBlockShellProps {
  block: CanvasDocumentBlock;
  blockIndex?: number;
  blocksLength?: number;
  children: ReactNode;
  isDraft?: boolean;
  isOver: boolean;
  isSelected: boolean;
  onClick: () => void;
  onDragOver: (e: DragEvent) => void;
  onDragStart: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
  quickStyleActions?: CanvasQuickStyleActions;
}

// Khung bọc 1 mục trên giấy (chỉ hiện viền chọn & tay cầm kéo-thả khi đang chỉnh sửa).
export function CanvasBlockShell({
  block,
  blockIndex = 0,
  blocksLength = 1,
  children,
  isDraft = true,
  isOver,
  isSelected,
  onClick,
  onDragOver,
  onDragStart,
  onDrop,
  quickStyleActions,
}: CanvasBlockShellProps) {
  const showInteractiveChrome = isDraft;
  const blockLabel = getBlockDisplayLabel(block.type);
  const [isQuickBarOpen, setIsQuickBarOpen] = useState(false);

  useEffect(() => {
    if (!isSelected) {
      setIsQuickBarOpen(false);
    }
  }, [isSelected]);

  const showQuickBar =
    showInteractiveChrome && isSelected && isQuickBarOpen && Boolean(quickStyleActions);

  return (
    <div
      key={block.id}
      data-block-id={block.id}
      data-block-type={block.type}
      draggable={showInteractiveChrome}
      onDragStart={showInteractiveChrome ? onDragStart : undefined}
      onDragOver={showInteractiveChrome ? onDragOver : undefined}
      onDrop={showInteractiveChrome ? onDrop : undefined}
      onClick={showInteractiveChrome ? onClick : undefined}
      className={`group relative rounded px-2 py-1 transition-all print:break-inside-auto print:rounded-none print:bg-transparent print:p-0 print:shadow-none print:ring-0 ${
        showInteractiveChrome
          ? `cursor-text ${
              isSelected
                ? 'ring-accent bg-blue-50/15 shadow-2xs ring-2'
                : 'hover:bg-slate-50/60 hover:ring-1 hover:ring-slate-300'
            } ${isOver ? 'border-t-accent border-t-2' : ''}`
          : 'cursor-default'
      }`}
      style={{
        marginTop: `${block.style.marginTop ?? 0}px`,
        marginBottom: `${block.style.marginBottom ?? 0}px`,
        textAlign: block.style.align,
        fontSize: `${block.style.fontSize}pt`,
        fontWeight: block.style.fontWeight,
        fontStyle: block.style.fontStyle,
        textDecoration: block.style.textDecoration,
      }}
    >
      {/* Floating Drag Handle Badge (edit mode only) */}
      {showInteractiveChrome ? (
        <div
          className={`bg-accent absolute -top-3 left-1 z-20 flex max-w-[140px] cursor-grab items-center gap-0.5 rounded px-1.5 py-0.5 font-sans text-[9.5px] font-semibold text-white shadow-xs transition-opacity sm:max-w-[190px] print:hidden ${
            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-85'
          }`}
        >
          <MaterialDragIndicatorIcon className="size-3 shrink-0" />
          <span className="truncate">{blockLabel}</span>
        </div>
      ) : null}

      {/* Cụm nút icon nhanh ngay trên dòng đang chọn: Định dạng, Nhân bản, Xóa */}
      {showInteractiveChrome && isSelected && quickStyleActions ? (
        <div
          onDragStart={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          className="absolute -top-3.5 right-1 z-20 flex items-center gap-1 font-sans not-italic no-underline md:-top-3 print:hidden"
        >
          <button
            type="button"
            draggable={false}
            aria-expanded={showQuickBar}
            onMouseDown={(event) => {
              event.preventDefault();
            }}
            onClick={(event) => {
              event.stopPropagation();
              setIsQuickBarOpen((prev) => !prev);
            }}
            title="Định dạng nhanh"
            aria-label={`Định dạng mục ${blockLabel}`}
            className={`focus-visible:ring-accent/40 grid size-6 cursor-pointer place-items-center rounded border shadow-xs transition-colors focus-visible:ring-2 focus-visible:outline-none md:size-5.5 ${
              showQuickBar
                ? 'border-accent bg-accent text-white'
                : 'hover:border-accent hover:text-accent border-slate-300/90 bg-white text-slate-700 hover:bg-blue-50/80'
            }`}
          >
            <MaterialTuneIcon className="size-3.5 md:size-3" />
          </button>

          <button
            type="button"
            draggable={false}
            onMouseDown={(event) => {
              event.preventDefault();
            }}
            onClick={(event) => {
              event.stopPropagation();
              quickStyleActions.onDuplicate(block, blockIndex);
            }}
            title="Nhân bản mục"
            aria-label={`Nhân bản mục ${blockLabel}`}
            className="hover:border-accent hover:text-accent focus-visible:ring-accent/40 grid size-6 cursor-pointer place-items-center rounded border border-slate-300/90 bg-white text-slate-700 shadow-xs transition-colors hover:bg-blue-50/80 focus-visible:ring-2 focus-visible:outline-none md:size-5.5"
          >
            <Copy className="size-3.5 md:size-3" aria-hidden="true" />
          </button>

          <button
            type="button"
            draggable={false}
            onMouseDown={(event) => {
              event.preventDefault();
            }}
            onClick={(event) => {
              event.stopPropagation();
              quickStyleActions.onDelete(block.id);
            }}
            title="Xóa mục"
            aria-label={`Xóa mục ${blockLabel}`}
            className="grid size-6 cursor-pointer place-items-center rounded border border-slate-300/90 bg-white text-rose-600 shadow-xs transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-rose-500/40 focus-visible:outline-none md:size-5.5"
          >
            <Trash2 className="size-3.5 md:size-3" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {showQuickBar && quickStyleActions ? (
        <CanvasQuickStyleBar
          actions={quickStyleActions}
          block={block}
          blockIndex={blockIndex}
          blocksLength={blocksLength}
          onClose={() => setIsQuickBarOpen(false)}
        />
      ) : null}

      {/* NỘI DUNG MỤC */}
      <div>{children}</div>
    </div>
  );
}

interface AssignedChipsProps {
  blockId: string;
  codes: string[];
  criteriaByCode: ReadonlyMap<string, { name: string }>;
  isDraft: boolean;
  onConfigureCriterion?: (blockId: string, code: string) => void;
  onOpenCriteriaPicker?: (blockId: string) => void;
  onRemove: (blockId: string, code: string) => void;
}

// Chip tiêu chí đã gắn (bấm để tùy chỉnh hiển thị nhãn, kèm nút gỡ) hoặc nút "+ Chọn tiêu chí".
export function AssignedChips({
  blockId,
  codes,
  criteriaByCode,
  isDraft,
  onConfigureCriterion,
  onOpenCriteriaPicker,
  onRemove,
}: AssignedChipsProps) {
  if (codes.length === 0) {
    if (!isDraft) {
      return null;
    }
    return (
      <button
        type="button"
        draggable={false}
        onDragStart={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();
          onOpenCriteriaPicker?.(blockId);
        }}
        title="Bấm để mở danh sách tiêu chí và gắn vào dòng này"
        className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded-full border border-dashed border-emerald-400/90 bg-emerald-50/75 px-2 py-px font-sans text-[10.5px] font-semibold text-emerald-700 transition-colors hover:border-emerald-500 hover:bg-emerald-100/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:outline-none print:hidden"
      >
        <MaterialAddIcon className="size-3 shrink-0" />
        <span>Chọn tiêu chí</span>
      </button>
    );
  }
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-1">
      {codes.map((code) => {
        const criterion = criteriaByCode.get(code);
        const isOrphan = !criterion;
        const label = isOrphan ? `Đã xóa: ${code}` : criterion.name;
        const canConfigure = isDraft && !isOrphan && Boolean(onConfigureCriterion);
        return (
          <span
            key={code}
            title={
              isOrphan
                ? `Tiêu chí ${code} không còn tồn tại trong phiên bản này`
                : canConfigure
                  ? `${criterion.name} — bấm để tùy chỉnh ẩn/hiện nhãn & xem trước`
                  : criterion.name
            }
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-px text-[10.5px] font-bold ${
              isOrphan
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {canConfigure ? (
              <button
                type="button"
                draggable={false}
                onDragStart={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  onConfigureCriterion?.(blockId, code);
                }}
                className="inline-flex min-w-0 cursor-pointer items-center gap-1 rounded-full text-left transition-opacity hover:opacity-80 focus-visible:underline focus-visible:outline-none"
              >
                <MaterialLinkIcon className="size-3 shrink-0" />
                <span className="max-w-[240px] truncate">{label}</span>
                <SlidersHorizontal className="size-2.5 shrink-0 opacity-70" aria-hidden="true" />
              </button>
            ) : (
              <>
                <MaterialLinkIcon className="size-3 shrink-0" />
                <span className="max-w-[260px] truncate">{label}</span>
              </>
            )}
            {isDraft && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(blockId, code);
                }}
                aria-label={`Gỡ tiêu chí ${label}`}
                title="Gỡ gán"
                className={`grid size-3.5 cursor-pointer place-items-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
                  isOrphan
                    ? 'text-rose-600 hover:bg-rose-100 focus-visible:ring-rose-500'
                    : 'text-emerald-600 hover:bg-emerald-100 focus-visible:ring-emerald-500'
                }`}
              >
                <MaterialCloseIcon className="size-3" />
              </button>
            )}
          </span>
        );
      })}
    </span>
  );
}
