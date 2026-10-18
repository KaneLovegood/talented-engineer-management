'use client';

import { FileText, PenTool, Sparkles } from 'lucide-react';
import React, {
  type DragEvent,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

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

const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;
const PAGE_MARGIN_MM = 18;
const PRINTABLE_HEIGHT_MM = PAGE_HEIGHT_MM - 2 * PAGE_MARGIN_MM; // 261mm

function estimateBlockHeight(block: CanvasDocumentBlock): number {
  if (block.type === 'SIGNATURE') {
    return 130;
  }
  if (block.type === 'TWO_COLUMNS') {
    return 75;
  }
  if (block.type === 'TITLE') {
    return 60;
  }
  if (block.type === 'RECIPIENT') {
    return 50;
  }
  if (block.type === 'COMMITMENT') {
    return 80;
  }
  if (block.type.startsWith('ACHIEVEMENT')) {
    return 90;
  }
  if (block.type === 'CUSTOM_LINE_2COL') {
    return 40;
  }
  if (block.type === 'CUSTOM_LINE_1COL') {
    return 40;
  }
  return 45;
}

function partitionBlocks(
  blocks: CanvasDocumentBlock[],
  heightMap: Map<string, number>,
  printableHeightPx: number,
): CanvasDocumentBlock[][] {
  if (blocks.length === 0) {
    return [[]];
  }

  const pages: CanvasDocumentBlock[][] = [];
  let currentPage: CanvasDocumentBlock[] = [];
  let currentPageHeight = 0;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const measuredHeight = heightMap.get(block.id);
    const height = measuredHeight ?? estimateBlockHeight(block);
    const margin = (block.style.marginTop ?? 0) + (block.style.marginBottom ?? 0);
    const totalBlockHeight = height + margin;

    // Giữ ngày tháng và chữ ký cùng 1 trang (keep-with-next) để không bị xé lẻ chữ ký
    if (
      block.type === 'LOCATION_DATE' &&
      i + 1 < blocks.length &&
      blocks[i + 1].type === 'SIGNATURE'
    ) {
      const nextBlock = blocks[i + 1];
      const nextHeight =
        (heightMap.get(nextBlock.id) ?? estimateBlockHeight(nextBlock)) +
        (nextBlock.style.marginTop ?? 0) +
        (nextBlock.style.marginBottom ?? 0);

      if (
        currentPage.length > 0 &&
        currentPageHeight + totalBlockHeight + nextHeight > printableHeightPx
      ) {
        pages.push(currentPage);
        currentPage = [block];
        currentPageHeight = totalBlockHeight;
        continue;
      }
    }

    if (currentPage.length > 0 && currentPageHeight + totalBlockHeight > printableHeightPx) {
      pages.push(currentPage);
      currentPage = [block];
      currentPageHeight = totalBlockHeight;
    } else {
      currentPage.push(block);
      currentPageHeight += totalBlockHeight;
    }
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages.length > 0 ? pages : [[]];
}

// Tờ giấy A4 chuẩn Word: hiển thị từng trang A4 riêng biệt, tách trang khi nội dung tràn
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
  pageGuideOffsets: _pageGuideOffsets,
  paperRef,
}: CanvasPaperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [paperWidth, setPaperWidth] = useState(794);
  const [blockHeights, setBlockHeights] = useState<Map<string, number>>(() => new Map());

  const blockIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    blocks.forEach((b, i) => map.set(b.id, i));
    return map;
  }, [blocks]);

  // pixelsPerMm theo tỷ lệ thực tế của khổ A4 trên màn hình
  const pixelsPerMm = paperWidth > 0 ? paperWidth / PAGE_WIDTH_MM : 96 / 25.4;
  const printableHeightPx = PRINTABLE_HEIGHT_MM * pixelsPerMm;

  // Tính toán phân trang
  const pages = useMemo(() => {
    return partitionBlocks(blocks, blockHeights, printableHeightPx);
  }, [blocks, blockHeights, printableHeightPx]);

  // Đo lường chiều cao thực tế của từng block trong DOM bằng useLayoutEffect trước khi vẽ
  const measureDomBlocks = useCallback(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const firstPage = container.querySelector<HTMLElement>('[data-page-index="0"]');
    if (firstPage) {
      const width = firstPage.getBoundingClientRect().width;
      if (width > 0 && Math.abs(width - paperWidth) > 1) {
        setPaperWidth(width);
      }
    }

    const elements = container.querySelectorAll<HTMLElement>('[data-block-id]');
    const newHeights = new Map<string, number>();
    elements.forEach((el) => {
      const id = el.dataset.blockId;
      if (id) {
        newHeights.set(id, el.offsetHeight);
      }
    });

    if (newHeights.size > 0) {
      setBlockHeights((prev) => {
        let changed = false;
        if (prev.size !== newHeights.size) {
          changed = true;
        } else {
          for (const [id, h] of newHeights.entries()) {
            if (prev.get(id) !== h) {
              changed = true;
              break;
            }
          }
        }
        return changed ? newHeights : prev;
      });
    }
  }, [paperWidth]);

  useLayoutEffect(() => {
    measureDomBlocks();
  }, [blocks, isPreviewWithSample, measureDomBlocks]);

  // Theo dõi ResizeObserver khi người dùng gõ văn bản hoặc thay đổi font size trong block
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const observer = new ResizeObserver(() => {
      measureDomBlocks();
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [measureDomBlocks]);

  return (
    <main className="flex-1 overflow-x-auto rounded-2xl border border-slate-300/80 bg-slate-200/70 p-4 shadow-inner sm:p-6 print:overflow-visible print:border-0 print:bg-white print:p-0 print:shadow-none">
      {/* Top Control Bar for Canvas Paper */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
        <div className="flex items-center gap-2 font-semibold text-slate-700">
          <FileText className="text-accent size-4" />
          <span>Bản mẫu đơn chuẩn A4 (Hiển thị phân trang chuẩn Word)</span>
          <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600 shadow-2xs">
            {pages.length} trang A4
          </span>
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

      {/* Container chứa toàn bộ các trang A4 riêng biệt */}
      <div ref={containerRef} className="mx-auto w-[210mm] max-w-full print:w-auto">
        {pages.map((pageBlocks, pageIndex) => (
          <React.Fragment key={pageIndex}>
            {/* Tờ giấy A4 chuẩn Word */}
            <div
              ref={pageIndex === 0 ? paperRef : undefined}
              data-page-index={pageIndex}
              className="relative mx-auto min-h-[297mm] w-[210mm] border border-slate-300 bg-white p-[18mm] text-slate-900 shadow-xl transition-shadow select-text print:mx-0 print:min-h-0 print:w-auto print:border-0 print:p-0 print:shadow-none"
              style={{
                fontFamily: '"Times New Roman", Times, serif',
                breakAfter: pageIndex < pages.length - 1 ? 'page' : 'auto',
                pageBreakAfter: pageIndex < pages.length - 1 ? 'always' : 'auto',
              }}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
            >
              {/* Chỉ số trang chuẩn Word ở góc trên bên phải */}
              <div className="absolute top-2.5 right-3.5 flex items-center gap-1.5 font-sans text-[10px] font-semibold text-slate-400 select-none print:hidden">
                <span className="rounded border border-slate-200/90 bg-slate-50 px-2 py-0.5 text-slate-500 shadow-2xs">
                  Trang {pageIndex + 1} / {pages.length}
                </span>
              </div>

              {pageBlocks.length === 0 ? (
                <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 print:hidden">
                  <FileText className="size-8 text-slate-300" />
                  <p className="mt-2 font-sans text-xs">
                    Chưa có khối nội dung nào trên trang này.
                  </p>
                  <p className="mt-0.5 font-sans text-[11px] text-slate-400">
                    Kéo thả hoặc thêm khối từ thanh công cụ bên phải.
                  </p>
                </div>
              ) : (
                pageBlocks.map((block) => {
                  const globalIndex = blockIndexMap.get(block.id) ?? 0;
                  const isSelected = activeBlockId === block.id;
                  const isOver = dragOverIndex === globalIndex;

                  return (
                    <CanvasBlockShell
                      key={block.id}
                      block={block}
                      index={globalIndex}
                      isOver={isOver}
                      isSelected={isSelected}
                      onClick={() => onSelectBlock(block.id)}
                      onDragOver={(e) => onDragOver(e, globalIndex)}
                      onDragStart={(e) => onDragStart(e, globalIndex)}
                      onDrop={(e) => onDrop(e, globalIndex)}
                    >
                      <CanvasHeaderBlocks block={block} ctx={ctx} />
                      <CanvasStudentBlocks block={block} ctx={ctx} />
                      <CanvasAchievementBlocks block={block} ctx={ctx} />
                      <CanvasCustomBlocks block={block} ctx={ctx} />
                    </CanvasBlockShell>
                  );
                })
              )}
            </div>

            {/* Dải phân cách giữa các trang theo phong cách Word */}
            {pageIndex < pages.length - 1 && (
              <div
                className="my-8 flex items-center justify-center gap-3 select-none print:hidden"
                aria-hidden="true"
              >
                <div className="h-px max-w-[210mm] flex-1 border-t border-dashed border-slate-300" />
                <div className="flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3.5 py-1 font-sans text-[11px] font-medium text-slate-500 shadow-2xs">
                  <span>Hết trang {pageIndex + 1}</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-accent font-semibold">Sang trang {pageIndex + 2}</span>
                </div>
                <div className="h-px max-w-[210mm] flex-1 border-t border-dashed border-slate-300" />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </main>
  );
}
