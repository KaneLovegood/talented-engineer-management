'use client';

import React, {
  type DragEvent,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  A4MobileViewport,
  type MobileDocumentLayoutMode,
} from '@/components/ui/a4-mobile-viewport';
import {
  MaterialAutoAwesomeIcon,
  MaterialDescriptionIcon,
  MaterialEditIcon,
  MaterialVisibilityIcon,
} from '@/components/ui/material-icons';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type {
  CanvasBlockType,
  CanvasDocumentBlock,
} from '@/features/admission-cycles/types/application-form-template.types';
import {
  PAGE_WIDTH_MM,
  partitionBlocks,
  PRINTABLE_HEIGHT_MM,
} from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-pagination';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { CanvasAchievementBlocks } from '@/features/scoring/components/scoring-criteria/canvas/ui/blocks/canvas-achievement-blocks';
import { CanvasCustomBlocks } from '@/features/scoring/components/scoring-criteria/canvas/ui/blocks/canvas-custom-blocks';
import { CanvasHeaderBlocks } from '@/features/scoring/components/scoring-criteria/canvas/ui/blocks/canvas-header-blocks';
import { CanvasStudentBlocks } from '@/features/scoring/components/scoring-criteria/canvas/ui/blocks/canvas-student-blocks';
import { CanvasBlockShell } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-shell';
import { CanvasFullscreenPreviewModal } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-fullscreen-preview-modal';
import {
  CanvasEndInsertButton,
  CanvasInlineInsertLine,
} from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-inline-inserter';
import { A4_WIDTH_PX } from '@/hooks/use-a4-mobile-zoom';
import { cn } from '@/lib/utils';

interface CanvasPaperProps {
  activeBlockId: string | null;
  blocks: CanvasDocumentBlock[];
  ctx: BlockRenderCtx;
  /** True when an outer viewer (e.g. TemplatePreviewLightbox) owns A4 zoom/scale wrapping. */
  disableInternalScaling?: boolean;
  dragOverIndex: number | null;
  frameless?: boolean;
  fullscreenOpen?: boolean;
  fullscreenTitle?: string;
  hideFullscreenButton?: boolean;
  hideMobileControls?: boolean;
  hideModeToggle?: boolean;
  isPreviewWithSample: boolean;
  mobileControlsTone?: 'dark' | 'light';
  mobileLayoutMode?: MobileDocumentLayoutMode;
  onClearSelection?: () => void;
  onDragOver: (e: DragEvent, index: number) => void;
  onDragStart: (e: DragEvent, index: number) => void;
  onDrop: (e: DragEvent, index: number) => void;
  onFullscreenOpenChange?: (open: boolean) => void;
  onInsertBlockAt?: (type: CanvasBlockType, insertIndex: number) => void;
  onMobileLayoutModeChange?: (mode: MobileDocumentLayoutMode) => void;
  onPreviewChange: (value: boolean) => void;
  onSelectBlock: (id: string) => void;
  pageGuideOffsets: number[];
  paperRef: RefObject<HTMLDivElement | null>;
}

// Tờ giấy A4 chuẩn Word: hỗ trợ Google Docs Mobile (Bố cục in A4 co vừa màn hình + Đọc di động)
export function CanvasPaper({
  activeBlockId,
  blocks,
  ctx,
  disableInternalScaling = false,
  dragOverIndex,
  frameless = false,
  fullscreenOpen,
  fullscreenTitle = 'Xem trước mẫu đơn',
  hideFullscreenButton = false,
  hideMobileControls = false,
  hideModeToggle = false,
  isPreviewWithSample,
  mobileControlsTone = 'light',
  mobileLayoutMode,
  onClearSelection,
  onDragOver,
  onDragStart,
  onDrop,
  onFullscreenOpenChange,
  onInsertBlockAt,
  onMobileLayoutModeChange,
  onPreviewChange,
  onSelectBlock,
  pageGuideOffsets: _pageGuideOffsets,
  paperRef,
}: CanvasPaperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fullscreenPaperRef = useRef<HTMLDivElement | null>(null);
  const [paperWidth, setPaperWidth] = useState(A4_WIDTH_PX);
  const [blockHeights, setBlockHeights] = useState<Map<string, number>>(() => new Map());
  const [internalLayoutMode, setInternalLayoutMode] = useState<MobileDocumentLayoutMode>('print');
  const [internalFullscreenOpen, setInternalFullscreenOpen] = useState(false);

  const isFullscreenOpen = fullscreenOpen ?? internalFullscreenOpen;
  const setIsFullscreenOpen = onFullscreenOpenChange ?? setInternalFullscreenOpen;

  const activeLayoutMode = mobileLayoutMode ?? internalLayoutMode;
  const handleLayoutModeChange = onMobileLayoutModeChange ?? setInternalLayoutMode;
  const isMobileReflow = activeLayoutMode === 'mobile';

  const blockIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    blocks.forEach((b, i) => map.set(b.id, i));
    return map;
  }, [blocks]);

  // pixelsPerMm theo tỷ lệ thực tế của khổ A4 (dùng offsetWidth không bị ảnh hưởng bởi transform: scale)
  const pixelsPerMm = paperWidth > 0 ? paperWidth / PAGE_WIDTH_MM : 96 / 25.4;
  const printableHeightPx = PRINTABLE_HEIGHT_MM * pixelsPerMm;

  // Tính toán phân trang (chế độ Đọc di động gộp liền mạch 1 tờ không ngắt trang giả)
  const pages = useMemo(() => {
    if (isMobileReflow) {
      return [blocks];
    }
    return partitionBlocks(blocks, blockHeights, printableHeightPx);
  }, [blocks, blockHeights, isMobileReflow, printableHeightPx]);

  // Đo lường chiều cao thực tế của từng block trong DOM bằng useLayoutEffect trước khi vẽ
  const measureDomBlocks = useCallback(() => {
    if (isMobileReflow) {
      return;
    }
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const firstPage = container.querySelector<HTMLElement>('[data-page-index="0"]');
    if (firstPage) {
      const width = firstPage.offsetWidth;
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
  }, [isMobileReflow, paperWidth]);

  useLayoutEffect(() => {
    measureDomBlocks();
  }, [blocks, isMobileReflow, isPreviewWithSample, measureDomBlocks]);

  // Theo dõi ResizeObserver khi người dùng gõ văn bản hoặc thay đổi font size trong block
  React.useEffect(() => {
    if (isMobileReflow) {
      return;
    }
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const observer = new ResizeObserver(() => {
      measureDomBlocks();
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [isMobileReflow, measureDomBlocks]);

  const isEditingPaper = ctx.isDraft && !isPreviewWithSample;
  const canInsert = isEditingPaper && Boolean(onInsertBlockAt);

  const renderBlockList = (
    pageBlocks: CanvasDocumentBlock[],
    isFirstPage: boolean,
    isLastPage: boolean,
  ) =>
    pageBlocks.length === 0 ? (
      <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 print:hidden">
        <MaterialDescriptionIcon className="size-8 text-slate-300" />
        <p className="mt-2 font-sans text-xs font-medium text-slate-600">
          Tờ đơn chưa có mục nội dung nào.
        </p>
        <p className="mt-0.5 font-sans text-[11px] text-slate-400">
          Bấm nút bên dưới để bắt đầu chèn mục vào tờ đơn.
        </p>
        {canInsert && onInsertBlockAt ? (
          <div className="mt-4">
            <CanvasEndInsertButton
              buttonLabel="Chèn mục đầu tiên"
              insertIndex={0}
              onInsert={onInsertBlockAt}
            />
          </div>
        ) : null}
      </div>
    ) : (
      <>
        {canInsert && isFirstPage && onInsertBlockAt ? (
          <div className="group relative h-0 print:hidden">
            <CanvasInlineInsertLine
              insertIndex={0}
              label="Chèn mục lên đầu trang"
              onInsert={onInsertBlockAt}
              position="top"
            />
          </div>
        ) : null}

        {pageBlocks.map((block) => {
          const globalIndex = blockIndexMap.get(block.id) ?? 0;
          const isSelected = isEditingPaper && activeBlockId === block.id;
          const isOver = isEditingPaper && dragOverIndex === globalIndex;

          return (
            <CanvasBlockShell
              key={block.id}
              block={block}
              canInsertBelow={canInsert}
              index={globalIndex}
              isDraft={isEditingPaper}
              isOver={isOver}
              isSelected={isSelected}
              onClick={() => {
                if (isEditingPaper) {
                  onSelectBlock(block.id);
                }
              }}
              onDragOver={(e) => onDragOver(e, globalIndex)}
              onDragStart={(e) => onDragStart(e, globalIndex)}
              onDrop={(e) => onDrop(e, globalIndex)}
              onInsertBelow={
                onInsertBlockAt ? (type) => onInsertBlockAt(type, globalIndex + 1) : undefined
              }
            >
              <CanvasHeaderBlocks block={block} ctx={ctx} />
              <CanvasStudentBlocks block={block} ctx={ctx} />
              <CanvasAchievementBlocks block={block} ctx={ctx} />
              <CanvasCustomBlocks block={block} ctx={ctx} />
            </CanvasBlockShell>
          );
        })}

        {canInsert && isLastPage && onInsertBlockAt ? (
          <div className="mt-5 flex justify-center print:hidden">
            <CanvasEndInsertButton
              buttonLabel="Chèn mục mới vào cuối đơn"
              insertIndex={blocks.length}
              onInsert={onInsertBlockAt}
            />
          </div>
        ) : null}
      </>
    );

  const handleStageSectionClick = (event: React.MouseEvent<HTMLElement>) => {
    if (!isEditingPaper || !onClearSelection) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        '[data-block-id], button, a, input, select, textarea, [role="tablist"], [role="toolbar"], [role="menu"]',
      )
    ) {
      return;
    }
    onClearSelection();
  };

  const documentBody = isMobileReflow ? (
    <div ref={containerRef} className="kstn-canvas-mobile-reflow mx-auto w-full print:w-auto">
      <div
        ref={paperRef}
        data-page-index={0}
        className="relative mx-auto w-full rounded-xl border border-slate-200/90 bg-white px-4 py-5 text-slate-900 shadow-lg select-text print:rounded-none print:border-0 print:p-0 print:shadow-none"
        style={{ fontFamily: '"Times New Roman", Times, serif' }}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
      >
        {renderBlockList(blocks, true, true)}
      </div>
    </div>
  ) : (
    <div ref={containerRef} className="mx-auto w-[794px] max-w-none print:w-auto">
      {pages.map((pageBlocks, pageIndex) => (
        <React.Fragment key={pageIndex}>
          {/* Tờ giấy A4 chuẩn Word (210mm x 297mm @ 96dpi = 794px x 1123px) */}
          <div
            ref={pageIndex === 0 ? paperRef : undefined}
            data-page-index={pageIndex}
            className="relative mx-auto min-h-[297mm] w-[794px] border border-slate-300 bg-white p-[18mm] text-slate-900 shadow-xl transition-shadow select-text print:mx-0 print:min-h-0 print:w-auto print:border-0 print:p-0 print:shadow-none"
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

            {renderBlockList(pageBlocks, pageIndex === 0, pageIndex === pages.length - 1)}
          </div>

          {/* Khoảng trống giữa các trang theo phong cách Word */}
          {pageIndex < pages.length - 1 && (
            <div className="h-12 w-full sm:h-16 print:hidden" aria-hidden="true" />
          )}
        </React.Fragment>
      ))}
    </div>
  );

  const stageFrameClassName = frameless
    ? undefined
    : 'border-line/85 bg-surface-2/75 w-full min-w-0 rounded-2xl border p-3 shadow-inner sm:p-6 print:overflow-visible print:border-0 print:bg-white print:p-0 print:shadow-none';

  return (
    <section
      aria-label="Khung thiết kế tờ đơn"
      onClick={handleStageSectionClick}
      className="relative z-0 w-full min-w-0 print:overflow-visible"
    >
      {/* External Top Control Bar (sits cleanly outside the gray document preview frame) */}
      {!hideModeToggle && (
        <div className="mb-2.5 flex items-center justify-center gap-2 text-xs sm:mb-3 sm:justify-between print:hidden">
          {/* Segmented pill chuyển chế độ: Thiết kế ↔ Dữ liệu mẫu */}
          <div
            role="tablist"
            aria-label="Chế độ hiển thị tờ đơn"
            className="border-line/85 bg-drive-surface/95 inline-flex max-w-full items-center rounded-full border p-1 shadow-xs backdrop-blur-md select-none"
          >
            <div className="bg-surface-2 inline-flex items-center rounded-full p-0.5">
              <button
                type="button"
                role="tab"
                aria-selected={!isPreviewWithSample}
                onClick={() => onPreviewChange(false)}
                className={cn(
                  'focus-visible:ring-accent/40 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap transition-all outline-none focus-visible:ring-2 sm:h-7.5 sm:px-3.5 sm:text-xs',
                  !isPreviewWithSample
                    ? 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs'
                    : 'text-fg-muted hover:text-fg',
                )}
              >
                <MaterialEditIcon className="size-3.5 shrink-0" />
                <span className="sm:hidden">Thiết kế</span>
                <span className="hidden sm:inline">Chế độ thiết kế</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isPreviewWithSample}
                onClick={() => onPreviewChange(true)}
                className={cn(
                  'focus-visible:ring-accent/40 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap transition-all outline-none focus-visible:ring-2 sm:h-7.5 sm:px-3.5 sm:text-xs',
                  isPreviewWithSample
                    ? 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs'
                    : 'text-fg-muted hover:text-fg',
                )}
              >
                <MaterialAutoAwesomeIcon
                  className={cn(
                    'size-3.5 shrink-0',
                    isPreviewWithSample ? 'text-drive-blue-on-container' : 'text-amber-500',
                  )}
                />
                <span className="sm:hidden">Dữ liệu mẫu</span>
                <span className="hidden sm:inline">Xem trước dữ liệu mẫu</span>
              </button>
            </div>
          </div>

          {!hideFullscreenButton && (
            <SimpleTooltip content="Xem mẫu đơn toàn màn hình">
              <button
                type="button"
                onClick={() => setIsFullscreenOpen(true)}
                aria-label="Xem mẫu đơn toàn màn hình"
                className="border-line/85 bg-drive-surface/95 text-fg-muted hover:bg-drive-blue-container/60 hover:text-drive-blue-on-container hover:border-drive-blue/30 focus-visible:ring-accent/40 grid size-9.5 shrink-0 cursor-pointer place-items-center rounded-full border shadow-xs backdrop-blur-md transition-colors outline-none focus-visible:ring-2 sm:size-10"
              >
                <MaterialVisibilityIcon className="size-4.5" />
              </button>
            </SimpleTooltip>
          )}
        </div>
      )}

      {disableInternalScaling ? (
        stageFrameClassName ? (
          <div className={stageFrameClassName}>{documentBody}</div>
        ) : (
          documentBody
        )
      ) : (
        <A4MobileViewport
          allowReflow
          documentWidth={A4_WIDTH_PX}
          hideControls={hideMobileControls}
          layoutMode={activeLayoutMode}
          onLayoutModeChange={handleLayoutModeChange}
          stageFrameClassName={stageFrameClassName}
          tone={mobileControlsTone}
        >
          {documentBody}
        </A4MobileViewport>
      )}

      {isFullscreenOpen && !hideFullscreenButton ? (
        <CanvasFullscreenPreviewModal
          blockCount={blocks.length}
          initialPreviewWithSample={isPreviewWithSample}
          onClose={() => setIsFullscreenOpen(false)}
          title={fullscreenTitle}
          renderDocument={({ isPreviewWithSample: previewSample, layoutMode }) => (
            <CanvasPaper
              activeBlockId={null}
              blocks={blocks}
              ctx={{
                criteriaMode: false,
                getAssignedSample: ctx.getAssignedSample,
                getDropProps: () => ({}),
                getHighlight: () => '',
                isDraft: false,
                isPreviewWithSample: previewSample,
                renderAssignedChips: () => null,
                updateBlockContent: () => undefined,
              }}
              disableInternalScaling
              dragOverIndex={null}
              frameless
              hideFullscreenButton
              hideMobileControls
              hideModeToggle
              isPreviewWithSample={previewSample}
              mobileLayoutMode={layoutMode}
              onDragOver={() => undefined}
              onDragStart={() => undefined}
              onDrop={() => undefined}
              onPreviewChange={() => undefined}
              onSelectBlock={() => undefined}
              pageGuideOffsets={[]}
              paperRef={fullscreenPaperRef}
            />
          )}
        />
      ) : null}
    </section>
  );
}
