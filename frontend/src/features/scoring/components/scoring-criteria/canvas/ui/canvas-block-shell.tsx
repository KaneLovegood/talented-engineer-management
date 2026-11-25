'use client';

import { GripVertical, Link2, X } from 'lucide-react';
import type { DragEvent, ReactNode } from 'react';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';

interface CanvasBlockShellProps {
  block: CanvasDocumentBlock;
  children: ReactNode;
  index: number;
  isOver: boolean;
  isSelected: boolean;
  onClick: () => void;
  onDragOver: (e: DragEvent) => void;
  onDragStart: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
}

// Khung bọc 1 khối trên giấy (kéo-thả, chọn, tay cầm),
// tách từ application-form-canvas.tsx (không đổi UI).
export function CanvasBlockShell({
  block,
  children,
  index,
  isOver,
  isSelected,
  onClick,
  onDragOver,
  onDragStart,
  onDrop,
}: CanvasBlockShellProps) {
  return (
    <div
      key={block.id}
      data-block-id={block.id}
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onClick}
      className={`group relative cursor-text rounded px-2 py-1 transition-all print:break-inside-auto print:rounded-none print:bg-transparent print:p-0 print:shadow-none print:ring-0 ${
        isSelected
          ? 'ring-accent bg-blue-50/15 shadow-2xs ring-2'
          : 'hover:bg-slate-50/60 hover:ring-1 hover:ring-slate-300'
      } ${isOver ? 'border-t-accent border-t-2' : ''}`}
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
      {/* Floating Drag Handle Badge */}
      <div
        className={`bg-accent absolute -top-3 left-1 z-20 flex cursor-grab items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs transition-opacity print:hidden ${
          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-75'
        }`}
      >
        <GripVertical className="size-2.5" />
        <span>#{index + 1}</span>
      </div>

      {/* NỘI DUNG BLOCK */}
      <div>{children}</div>
    </div>
  );
}

interface AssignedChipsProps {
  blockId: string;
  codes: string[];
  criteriaByCode: ReadonlyMap<string, { name: string }>;
  isDraft: boolean;
  onRemove: (blockId: string, code: string) => void;
}

// Chip tiêu chí đã gán (kèm nút gỡ), tách từ application-form-canvas.tsx.
export function AssignedChips({
  blockId,
  codes,
  criteriaByCode,
  isDraft,
  onRemove,
}: AssignedChipsProps) {
  if (codes.length === 0) {
    return (
      <span className="shrink-0 text-[11px] text-slate-400 italic">[kéo thả tiêu chí vào đây]</span>
    );
  }
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-1">
      {codes.map((code) => {
        const criterion = criteriaByCode.get(code);
        const isOrphan = !criterion;
        const label = isOrphan ? `Đã xóa: ${code}` : criterion.name;
        return (
          <span
            key={code}
            title={
              isOrphan ? `Tiêu chí ${code} không còn tồn tại trong phiên bản này` : criterion.name
            }
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-px text-[10.5px] font-bold ${
              isOrphan
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            <Link2 className="size-2.5 shrink-0" />
            <span className="max-w-[260px] truncate">{label}</span>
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
                <X className="size-3" />
              </button>
            )}
          </span>
        );
      })}
    </span>
  );
}
