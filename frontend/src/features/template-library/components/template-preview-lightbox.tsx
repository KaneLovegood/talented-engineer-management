'use client';

import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  MobileDocumentControls,
  type MobileDocumentLayoutMode,
} from '@/components/ui/a4-mobile-viewport';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import {
  DEFAULT_STUDY_PLAN_TEMPLATE,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';
import {
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { CanvasPaper } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper';
import { A4_WIDTH_PX, useA4MobileZoom } from '@/hooks/use-a4-mobile-zoom';

import type { TemplateLibraryItem } from '../types/template-library.types';
import { formatTemplateScopeLabel } from './template-library-view/lib/template-library-constants';

export interface TemplatePreviewLightboxProps {
  /** Currently selected template id on the caller (`id` matching one of `items`). */
  appliedTemplateId?: string;
  /** Optional builder URL for editing/customizing the currently viewed template. */
  getEditHref?: (template: TemplateLibraryItem) => string | null;
  /** Template id to display initially. */
  initialTemplateId: string;
  /** Returns true if a template is a read-only system default requiring confirmation before creating a copy. */
  isDefaultTemplate?: (template: TemplateLibraryItem) => boolean;
  /** Ordered list of templates the user can browse through with prev/next controls. */
  items: TemplateLibraryItem[];
  /** Invoked when the user clicks "Áp dụng mẫu này". */
  onApply?: (templateId: string) => void;
  onClose: () => void;
  /** Programmatic navigation handler used after confirming default-template edit (e.g., child workspace tab). */
  onNavigateEdit?: (href: string) => void;
  /** Optional link click handler (e.g., to open the editor in a child workspace tab). */
  onOpenEditLink?: (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

function MaterialEditIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </svg>
  );
}

function extractAdmissionBlocks(content: Record<string, unknown>): CanvasDocumentBlock[] {
  const rawBlocks = Array.isArray(content.blocks) ? (content.blocks as CanvasDocumentBlock[]) : [];
  if (rawBlocks.length === 0) {
    return DEFAULT_CANVAS_BLOCKS;
  }
  const hasLegacyGroupedBlock = rawBlocks.some(
    (block) => block.type === 'STUDENT_INFO' || block.type === 'ACHIEVEMENT_LIST',
  );
  return hasLegacyGroupedBlock ? DEFAULT_CANVAS_BLOCKS : rawBlocks;
}

function extractStudyPlanConfig(content: Record<string, unknown>): StudyPlanTemplateConfig {
  const rawConfig = content.templateConfig ?? content.studyPlanTemplate;
  if (rawConfig && typeof rawConfig === 'object') {
    return {
      ...DEFAULT_STUDY_PLAN_TEMPLATE,
      ...(rawConfig as Partial<StudyPlanTemplateConfig>),
    };
  }
  return DEFAULT_STUDY_PLAN_TEMPLATE;
}

/**
 * Full-viewport Google Drive-style Lightbox for previewing document templates (`ADMISSION_FORM`
 * and `STUDENT_DECLARATION`) via React Portal above the workspace shell, with quick prev/next
 * browsing and one-click apply.
 */
export function TemplatePreviewLightbox({
  appliedTemplateId,
  getEditHref,
  initialTemplateId,
  isDefaultTemplate,
  items,
  onApply,
  onClose,
  onNavigateEdit,
  onOpenEditLink,
}: TemplatePreviewLightboxProps) {
  const router = useRouter();
  const initialIndex = useMemo(() => {
    const found = items.findIndex((item) => item.id === initialTemplateId);
    return found >= 0 ? found : 0;
  }, [initialTemplateId, items]);

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isPreviewWithSample, setIsPreviewWithSample] = useState(true);
  const [mobileLayoutMode, setMobileLayoutMode] = useState<MobileDocumentLayoutMode>('print');
  const [confirmingDefaultEditHref, setConfirmingDefaultEditHref] = useState<string | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const safeIndex = items.length > 0 ? Math.min(currentIndex, items.length - 1) : 0;
  const currentTemplate = items[safeIndex] ?? null;
  const canNavigate = items.length > 1;
  const isConfirmModalOpen = Boolean(confirmingDefaultEditHref);
  const isAdmissionForm = currentTemplate?.templateType === 'ADMISSION_FORM';

  const zoom = useA4MobileZoom({
    documentWidth: A4_WIDTH_PX,
    enabled: !isAdmissionForm || mobileLayoutMode === 'print',
    resetKey: currentTemplate?.id,
    viewportRef: stageRef,
  });

  useEffect(() => {
    if (!isAdmissionForm && mobileLayoutMode !== 'print') {
      setMobileLayoutMode('print');
    }
  }, [isAdmissionForm, mobileLayoutMode]);

  useEffect(() => {
    if (!zoom.isCompact && zoom.availableWidth > 0 && mobileLayoutMode === 'mobile') {
      setMobileLayoutMode('print');
    }
  }, [mobileLayoutMode, zoom.availableWidth, zoom.isCompact]);

  const goStep = useCallback(
    (delta: number) => {
      if (items.length <= 1) {
        return;
      }
      setCurrentIndex((prev) => (prev + delta + items.length) % items.length);
      stageRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [items.length],
  );

  // Hand off scroll lock cleanly to nested ConfirmationModal to prevent stuck scroll on simultaneous unmount
  useEffect(() => {
    if (isConfirmModalOpen) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [isConfirmModalOpen]);

  // Keyboard shortcuts (Esc, ArrowLeft, ArrowRight) paused while confirmation modal is open
  useEffect(() => {
    if (isConfirmModalOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowLeft' && canNavigate) {
        event.preventDefault();
        goStep(-1);
      } else if (event.key === 'ArrowRight' && canNavigate) {
        event.preventDefault();
        goStep(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canNavigate, goStep, isConfirmModalOpen, onClose]);

  const content = useMemo(() => currentTemplate?.content ?? {}, [currentTemplate]);

  const admissionBlocks = useMemo(
    () =>
      currentTemplate?.templateType === 'ADMISSION_FORM' ? extractAdmissionBlocks(content) : [],
    [content, currentTemplate?.templateType],
  );

  const studyPlanConfig = useMemo(
    () =>
      currentTemplate?.templateType === 'STUDENT_DECLARATION'
        ? extractStudyPlanConfig(content)
        : DEFAULT_STUDY_PLAN_TEMPLATE,
    [content, currentTemplate?.templateType],
  );

  const readOnlyCanvasCtx: BlockRenderCtx = useMemo(
    () => ({
      criteriaMode: false,
      getAssignedSample: () => [],
      getDropProps: () => ({}),
      getHighlight: () => '',
      isDraft: false,
      isPreviewWithSample,
      renderAssignedChips: () => null,
      updateBlockContent: () => undefined,
    }),
    [isPreviewWithSample],
  );

  if (!currentTemplate || typeof document === 'undefined') {
    return null;
  }

  const scopeLabel = formatTemplateScopeLabel(currentTemplate);
  const isApplied = appliedTemplateId !== undefined && appliedTemplateId === currentTemplate.id;
  const isCurrentDefault = isDefaultTemplate?.(currentTemplate) ?? false;
  const editHref = getEditHref?.(currentTemplate) ?? null;
  const effectiveLayoutMode: MobileDocumentLayoutMode =
    isAdmissionForm && zoom.isCompact ? mobileLayoutMode : 'print';

  const lightboxNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Xem trước ${currentTemplate.name}`}
      className="fixed inset-0 z-[120] flex flex-col bg-slate-950/85 backdrop-blur-[2px]"
    >
      {/* Slim Google Drive Top Bar (56px) */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-950/75 px-3 text-white sm:px-5">
        {/* Left: Close + Title & Scope */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem trước"
            title="Đóng (Esc)"
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
          >
            <X className="size-5" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <h2
              title={currentTemplate.name}
              className="truncate text-sm leading-tight font-semibold text-white"
            >
              {currentTemplate.name}
            </h2>
            <p className="mt-0.5 truncate text-xs leading-tight text-slate-400">{scopeLabel}</p>
          </div>
        </div>

        {/* Center: Quick Prev/Next Template Pager */}
        {canNavigate && (
          <div className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/10 px-1.5 py-1 text-xs font-medium text-slate-100 tabular-nums sm:inline-flex">
            <button
              type="button"
              onClick={() => goStep(-1)}
              aria-label="Xem mẫu trước"
              title="Mẫu trước (←)"
              className="grid size-6.5 cursor-pointer place-items-center rounded-full text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span className="min-w-10 text-center">
              {safeIndex + 1} / {items.length}
            </span>
            <button
              type="button"
              onClick={() => goStep(1)}
              aria-label="Xem mẫu tiếp theo"
              title="Mẫu tiếp theo (→)"
              className="grid size-6.5 cursor-pointer place-items-center rounded-full text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Right: Sample/Variable Toggle + Edit + Apply CTA */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isAdmissionForm && (
            <button
              type="button"
              aria-pressed={isPreviewWithSample}
              onClick={() => setIsPreviewWithSample((prev) => !prev)}
              title={
                isPreviewWithSample
                  ? 'Ẩn dữ liệu sinh viên mẫu để xem biến trường gốc'
                  : 'Hiển thị dữ liệu sinh viên mẫu trên tờ đơn'
              }
              className={`inline-flex h-8.5 cursor-pointer items-center rounded-full border px-2.5 text-xs leading-none whitespace-nowrap transition-colors sm:px-3.5 ${
                isPreviewWithSample
                  ? 'border-white/15 bg-white/10 font-medium text-slate-100 hover:bg-white/18'
                  : 'border-[#7FCFFF]/30 bg-[#004A77] font-semibold text-[#C2E7FF] hover:bg-[#005A91]'
              }`}
            >
              <span className="sm:hidden">{isPreviewWithSample ? 'Ẩn mẫu' : 'Hiện mẫu'}</span>
              <span className="hidden sm:inline">
                {isPreviewWithSample ? 'Tắt dữ liệu mẫu' : 'Bật dữ liệu mẫu'}
              </span>
            </button>
          )}

          {editHref &&
            (isCurrentDefault ? (
              <button
                type="button"
                title="Tạo mẫu mới dựa theo mẫu mặc định"
                onClick={() => setConfirmingDefaultEditHref(editHref)}
                className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/15 hover:text-white sm:px-3"
              >
                <MaterialEditIcon className="size-3.5 shrink-0" />
                <span className="hidden sm:inline">Chỉnh sửa</span>
              </button>
            ) : (
              <Link
                href={editHref}
                title="Đi đến trình chỉnh sửa mẫu giấy tờ"
                onClick={(event) => {
                  onClose();
                  onOpenEditLink?.(editHref)(event);
                }}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/15 hover:text-white sm:px-3"
              >
                <MaterialEditIcon className="size-3.5 shrink-0" />
                <span className="hidden sm:inline">Chỉnh sửa</span>
              </Link>
            ))}

          {onApply &&
            (isApplied ? (
              <span className="inline-flex h-8.5 items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 text-xs font-semibold whitespace-nowrap text-emerald-200 sm:gap-1.5 sm:px-3.5">
                <Check className="size-3.5 stroke-[2.5]" aria-hidden="true" />
                <span className="sm:hidden">Đã chọn</span>
                <span className="hidden sm:inline">Đang áp dụng</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onApply(currentTemplate.id);
                  onClose();
                }}
                className="bg-drive-blue hover:bg-drive-blue-hover inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap text-white shadow-xs transition-colors sm:px-4"
              >
                <span className="sm:hidden">Áp dụng</span>
                <span className="hidden sm:inline">Áp dụng mẫu này</span>
              </button>
            ))}
        </div>
      </header>

      {/* Mobile Compact Pager Bar (only when multiple items on narrow screens) */}
      {canNavigate && (
        <div className="flex items-center justify-center gap-2 border-b border-white/10 bg-slate-950/60 py-1.5 text-xs text-slate-200 sm:hidden">
          <button
            type="button"
            onClick={() => goStep(-1)}
            aria-label="Xem mẫu trước"
            className="grid size-7 cursor-pointer place-items-center rounded-full bg-white/10"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="tabular-nums">
            Mẫu {safeIndex + 1} / {items.length}
          </span>
          <button
            type="button"
            onClick={() => goStep(1)}
            aria-label="Xem mẫu tiếp theo"
            className="grid size-7 cursor-pointer place-items-center rounded-full bg-white/10"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Full-Height Document Stage (~92% viewport) with Google Docs Mobile scaling & zoom */}
      <div
        ref={stageRef}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
        className={`relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-4 sm:px-6 sm:pt-7 ${
          zoom.isCompact ? 'pb-20' : 'pb-8'
        } ${zoom.isHorizontallyZoomed ? 'overflow-x-auto' : 'overflow-x-hidden'}`}
      >
        {isAdmissionForm && effectiveLayoutMode === 'mobile' ? (
          <div className="mx-auto w-full max-w-2xl">
            <CanvasPaper
              activeBlockId={null}
              blocks={admissionBlocks}
              ctx={readOnlyCanvasCtx}
              disableInternalScaling
              dragOverIndex={null}
              frameless
              hideMobileControls
              hideModeToggle
              isPreviewWithSample={isPreviewWithSample}
              mobileLayoutMode="mobile"
              onDragOver={() => undefined}
              onDragStart={() => undefined}
              onDrop={() => undefined}
              onPreviewChange={setIsPreviewWithSample}
              onSelectBlock={() => undefined}
              pageGuideOffsets={[]}
              paperRef={paperRef}
            />
          </div>
        ) : (
          <div
            className="kstn-a4-mobile-sizer relative mx-auto"
            style={
              zoom.shouldScale
                ? {
                    height: zoom.scaledHeight ? `${zoom.scaledHeight}px` : undefined,
                    width: `${zoom.scaledWidth}px`,
                  }
                : { width: `${A4_WIDTH_PX}px`, maxWidth: '100%' }
            }
          >
            <div
              ref={zoom.contentRef}
              className="kstn-a4-mobile-stage"
              style={
                zoom.shouldScale
                  ? {
                      transform: `scale(${zoom.effectiveScale})`,
                      transformOrigin: 'top left',
                      transition: zoom.isPinching ? 'none' : 'transform 160ms ease-out',
                      width: `${A4_WIDTH_PX}px`,
                    }
                  : { width: `${A4_WIDTH_PX}px`, maxWidth: '100%' }
              }
            >
              {isAdmissionForm ? (
                <CanvasPaper
                  activeBlockId={null}
                  blocks={admissionBlocks}
                  ctx={readOnlyCanvasCtx}
                  disableInternalScaling
                  dragOverIndex={null}
                  frameless
                  hideMobileControls
                  hideModeToggle
                  isPreviewWithSample={isPreviewWithSample}
                  mobileLayoutMode="print"
                  onDragOver={() => undefined}
                  onDragStart={() => undefined}
                  onDrop={() => undefined}
                  onPreviewChange={setIsPreviewWithSample}
                  onSelectBlock={() => undefined}
                  pageGuideOffsets={[]}
                  paperRef={paperRef}
                />
              ) : (
                <div className="w-[794px] rounded-xs border border-slate-300 bg-white p-10 text-slate-900 shadow-2xl">
                  <StudyPlanDocument
                    studyPlan={{
                      items: [],
                      templateConfig: studyPlanConfig,
                    }}
                    editable={false}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating Google Docs Mobile Control Bar (Print Layout A4 ↔ Mobile Reflow + Zoom) */}
      {zoom.isCompact && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-10 flex justify-center px-3 print:hidden">
          <MobileDocumentControls
            allowReflow={isAdmissionForm}
            canZoomIn={zoom.canZoomIn}
            canZoomOut={zoom.canZoomOut}
            className="pointer-events-auto"
            displayPercent={zoom.displayPercent}
            isFitMode={zoom.isFitMode}
            layoutMode={effectiveLayoutMode}
            onLayoutModeChange={setMobileLayoutMode}
            onResetToFit={zoom.resetToFit}
            onZoomIn={zoom.zoomIn}
            onZoomOut={zoom.zoomOut}
            tone="dark"
          />
        </div>
      )}
    </div>
  );

  return (
    <>
      {createPortal(lightboxNode, document.body)}
      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        variant="edit"
        zIndexClassName="z-[130]"
        closeOnBackdropClick
        title="Không thể chỉnh sửa mẫu mặc định"
        description="Mẫu mặc định của hệ thống không thể chỉnh sửa trực tiếp. Bạn có thể tạo và chỉnh sửa một mẫu mới dựa theo mẫu mặc định này."
        confirmText="Tạo mẫu mới"
        cancelText="Hủy"
        onClose={() => setConfirmingDefaultEditHref(null)}
        onConfirm={() => {
          const targetHref = confirmingDefaultEditHref;
          setConfirmingDefaultEditHref(null);
          onClose();
          if (targetHref) {
            if (onNavigateEdit) {
              onNavigateEdit(targetHref);
            } else {
              router.push(targetHref);
            }
          }
        }}
      />
    </>
  );
}
