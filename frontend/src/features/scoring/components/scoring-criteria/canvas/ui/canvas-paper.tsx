'use client';

import { FileText, PenTool, Sparkles } from 'lucide-react';
import type { DragEvent, RefObject } from 'react';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { CanvasAchievementBlocks } from '@/features/scoring/components/scoring-criteria/canvas/ui/blocks/canvas-achievement-blocks';
import { CanvasCustomBlocks } from '@/features/scoring/components/scoring-criteria/canvas/ui/blocks/canvas-custom-blocks';
import { CanvasHeaderBlocks } from '@/features/scoring/components/scoring-criteria/canvas/ui/blocks/canvas-header-blocks';
import { CanvasStudentBlocks } from '@/features/scoring/components/scoring-criteria/canvas/ui/blocks/canvas-student-blocks';
import { CanvasBlockShell } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-shell';

interface CanvasPaperProps {
  activeBlockId: string | null;
  blocks: CanvasDocumentBlock[];
  ctx: BlockRenderCtx;
  dragOverIndex: number | null;
  isPreviewWithSample: boolean;
  onDragOver: (e: DragEvent, index: number) => void;
  onDragStart: (e: DragEvent, index: number) => void;
  onDrop: (e: DragEvent, index: number) => void;
  onPreviewChange: (value: boolean) => void;
  onSelectBlock: (id: string) => void;
  pageGuideOffsets: number[];
  paperRef: RefObject<HTMLDivElement | null>;
}

// Tờ giấy A4 + thanh chế độ xem, tách từ application-form-canvas.tsx.
export function CanvasPaper({
  activeBlockId,
  blocks,
  ctx,
  dragOverIndex,
  isPreviewWithSample,
  onDragOver,
  onDragStart,
  onDrop,
  onPreviewChange,
  onSelectBlock,
  pageGuideOffsets,
  paperRef,
}: CanvasPaperProps) {
  return (
    <main className="flex-1 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100/80 p-4 shadow-inner sm:p-6 print:overflow-visible print:border-0 print:bg-white print:p-0 print:shadow-none">
      {/* Top Control Bar for Canvas Paper */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
        <div className="flex items-center gap-2 font-semibold text-slate-700">
          <FileText className="text-accent size-4" />
          <span>Bản mẫu đơn chuẩn A4</span>
        </div>

        {/* Nút chuyển chế độ xem: Thiết kế rỗng ↔ Xem trước với dữ liệu mẫu */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => onPreviewChange(false)}
            className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
              !isPreviewWithSample
                ? 'bg-accent text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
            }`}
          >
            <PenTool className="size-3.5" />
            <span>Chế độ thiết kế</span>
          </button>
          <button
            type="button"
            onClick={() => onPreviewChange(true)}
            className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
              isPreviewWithSample
                ? 'bg-accent text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
            }`}
          >
            <Sparkles className="size-3.5 text-amber-300" />
            <span>Xem trước dữ liệu mẫu</span>
          </button>
        </div>
      </div>

      {/* Paper Container - Giấy A4 trắng sạch đẹp, không có vệt đỏ chính tả */}
      <div
        ref={paperRef}
        className="relative mx-auto min-h-[297mm] w-[210mm] border border-slate-300 bg-white p-[18mm] text-slate-900 shadow-lg select-text print:mx-0 print:min-h-0 print:w-auto print:border-0 print:p-0 print:shadow-none"
        style={{ fontFamily: '"Times New Roman", Times, serif' }}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
      >
        {pageGuideOffsets.map((offset, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 z-10 print:hidden"
            style={{ top: offset }}
          >
            <span className="absolute top-0 left-0 w-[18mm] border-t border-dashed border-sky-500/70" />
            <span className="absolute top-0 right-0 w-[18mm] border-t border-dashed border-sky-500/70" />
            <span className="absolute -top-3 right-2 bg-white px-1.5 font-sans text-[10px] font-medium text-sky-700">
              Hết trang {index + 1}
            </span>
          </div>
        ))}
        {blocks.map((block, index) => {
          const isSelected = activeBlockId === block.id;
          const isOver = dragOverIndex === index;

          return (
            <CanvasBlockShell
              key={block.id}
              block={block}
              index={index}
              isOver={isOver}
              isSelected={isSelected}
              onClick={() => onSelectBlock(block.id)}
              onDragOver={(e) => onDragOver(e, index)}
              onDragStart={(e) => onDragStart(e, index)}
              onDrop={(e) => onDrop(e, index)}
            >
              <CanvasHeaderBlocks block={block} ctx={ctx} />
              <CanvasStudentBlocks block={block} ctx={ctx} />
              <CanvasAchievementBlocks block={block} ctx={ctx} />
              <CanvasCustomBlocks block={block} ctx={ctx} />
            </CanvasBlockShell>
          );
        })}
      </div>
    </main>
  );
}
