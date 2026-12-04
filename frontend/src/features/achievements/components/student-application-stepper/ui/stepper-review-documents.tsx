'use client';

import { Download, Eye, FileText, LoaderCircle, NotebookPen, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import {
  MobileDocumentControls,
  type MobileDocumentLayoutMode,
} from '@/components/ui/a4-mobile-viewport';
import { Button } from '@/components/ui/button';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import { A4_WIDTH_PX, useA4MobileZoom } from '@/hooks/use-a4-mobile-zoom';

export interface StepperReviewDocumentsProps {
  application: any;
  applicationForm: any;
  cycle: any;
  effectiveAchievements: any[];
  isExportingPdf: boolean;
  onExportPdf: (doc?: 'LETTER' | 'STUDY_PLAN') => void;
  onPreviewDocChange: (doc: 'LETTER' | 'STUDY_PLAN') => void;
  onShowSavedPdf: () => void;
  previewDoc: 'LETTER' | 'STUDY_PLAN';
  selections: Record<string, string[]>;
  studentProfile: any;
  studyPlan: any;
}

const PREVIEW_DOCS = [
  { doc: 'LETTER' as const, icon: FileText, label: 'Đơn xin xét tuyển' },
  { doc: 'STUDY_PLAN' as const, icon: NotebookPen, label: 'Kế hoạch học tập' },
];

// Bộ chọn tài liệu xem trước dùng chung cho thanh công cụ và trình xem toàn màn hình trên điện thoại.
function PreviewDocTabs({
  className,
  onChange,
  value,
}: {
  className?: string;
  onChange: (doc: 'LETTER' | 'STUDY_PLAN') => void;
  value: 'LETTER' | 'STUDY_PLAN';
}) {
  return (
    <div role="group" aria-label="Chọn tài liệu xem trước" className={className}>
      {PREVIEW_DOCS.map(({ doc, icon: Icon, label }) => (
        <button
          key={doc}
          type="button"
          aria-pressed={value === doc}
          onClick={() => onChange(doc)}
          className={`focus-visible:ring-accent/40 inline-flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1.5 overflow-hidden rounded-md px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 sm:h-7 ${
            value === doc
              ? 'bg-accent text-white shadow-2xs'
              : 'text-slate-500 hover:bg-white hover:text-slate-800'
          }`}
        >
          <Icon className="size-3.5" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </button>
      ))}
    </div>
  );
}

// Mục 2 của Bước 4: Xem trước Đơn xin xét tuyển & Kế hoạch học tập.
// Trên điện thoại mở toàn màn hình có thu phóng (chụm/chạm đúp/nút) và chế độ Đọc di động.
export function StepperReviewDocuments({
  application,
  applicationForm,
  cycle,
  effectiveAchievements,
  isExportingPdf,
  onExportPdf,
  onPreviewDocChange,
  onShowSavedPdf,
  previewDoc,
  selections,
  studentProfile,
  studyPlan,
}: StepperReviewDocumentsProps) {
  const [isMobileDocOpen, setIsMobileDocOpen] = useState(false);
  const [mobileLayoutMode, setMobileLayoutMode] = useState<MobileDocumentLayoutMode>('print');
  const mobileViewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isMobileDocOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileDocOpen(false);
      }
    };
    const desktopMedia = window.matchMedia('(min-width: 768px)');
    const handleDesktopChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsMobileDocOpen(false);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    desktopMedia.addEventListener('change', handleDesktopChange);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      desktopMedia.removeEventListener('change', handleDesktopChange);
    };
  }, [isMobileDocOpen]);

  useEffect(() => {
    if (isMobileDocOpen && mobileViewportRef.current) {
      mobileViewportRef.current.scrollTo({ left: 0, top: 0 });
    }
  }, [isMobileDocOpen, mobileLayoutMode, previewDoc]);

  const zoom = useA4MobileZoom({
    documentWidth: A4_WIDTH_PX,
    enabled: isMobileDocOpen && mobileLayoutMode === 'print',
    resetKey: `${isMobileDocOpen}-${previewDoc}`,
    viewportRef: mobileViewportRef,
  });

  const effectiveLayoutMode: MobileDocumentLayoutMode =
    isMobileDocOpen && zoom.isCompact ? mobileLayoutMode : 'print';
  const isMobileReflow = isMobileDocOpen && effectiveLayoutMode === 'mobile';
  const shouldScaleMobileA4 = isMobileDocOpen && !isMobileReflow && zoom.shouldScale;

  let stageClassName = 'mx-auto max-w-3xl space-y-8';
  if (isMobileReflow) {
    stageClassName =
      'kstn-canvas-mobile-reflow kstn-doc-mobile-reflow mx-auto w-full max-w-2xl space-y-8';
  } else if (shouldScaleMobileA4) {
    stageClassName = 'kstn-a4-mobile-stage mx-auto space-y-8';
  }

  let viewportClassName = 'bg-slate-100/70 p-3 sm:p-5';
  if (isMobileDocOpen) {
    const horizontalOverflow = zoom.isHorizontallyZoomed ? 'overflow-x-auto' : 'overflow-x-hidden';
    viewportClassName = `min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-100/70 px-3 pt-3 pb-20 sm:px-5 sm:pt-5 sm:pb-20 md:p-5 ${horizontalOverflow}`;
  }

  return (
    <section
      aria-labelledby="review-docs-heading"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <h4 id="review-docs-heading" className="text-sm font-bold text-slate-900">
          2. Đơn xin xét tuyển & kế hoạch học tập
        </h4>
        <PreviewDocTabs
          className="grid w-full grid-cols-2 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 sm:flex sm:w-auto"
          onChange={onPreviewDocChange}
          value={previewDoc}
        />
      </div>

      {/* Mobile: chỉ hiện nút mở trình xem toàn màn hình, không nhồi bản A4 vào thẻ */}
      <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3 md:hidden">
        <Button
          type="button"
          onClick={() => setIsMobileDocOpen(true)}
          className="h-11 w-full justify-center rounded-full text-sm font-semibold shadow-xs"
        >
          <Eye className="mr-1.5 size-4" />
          Xem mẫu {previewDoc === 'LETTER' ? 'đơn xin xét tuyển' : 'kế hoạch học tập'}
        </Button>
      </div>

      <div className="flex flex-col justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 sm:flex-row sm:items-center">
        <span className="mr-auto hidden text-xs text-slate-500 sm:block">
          {previewDoc === 'LETTER' ? 'Đang xem: Đơn xin xét tuyển' : 'Đang xem: Kế hoạch học tập'}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onExportPdf(previewDoc)}
          disabled={isExportingPdf}
          title={
            previewDoc === 'LETTER'
              ? 'Tải xuống tệp PDF đơn xin xét tuyển'
              : 'Tải xuống tệp PDF kế hoạch học tập'
          }
          className="h-8 w-full cursor-pointer justify-center border-slate-200 text-xs font-semibold text-slate-700 hover:bg-white sm:w-auto"
        >
          {isExportingPdf ? (
            <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
          ) : (
            <Download className="text-accent mr-1.5 size-3.5" />
          )}
          {previewDoc === 'LETTER' ? 'Tải PDF đơn xét tuyển' : 'Tải PDF kế hoạch học tập'}
        </Button>

        {application?.applicationPdfFileId && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onShowSavedPdf}
            className="border-accent/40 bg-accent-soft text-accent hover:bg-accent-soft h-8 w-full cursor-pointer justify-center text-xs font-semibold sm:w-auto"
          >
            <Eye className="mr-1.5 size-3.5" />
            PDF đã lưu
          </Button>
        )}
      </div>

      {/* Printable document container (gồm Đơn xin xét tuyển & Kế hoạch học tập).
          Trên điện thoại khung này ẩn hẳn (vẫn giữ trong DOM để xuất/nộp PDF) và chỉ mở
          toàn màn hình sau khi bấm "Xem mẫu"; trên desktop hiển thị tại chỗ như cũ. */}
      <div
        role={isMobileDocOpen ? 'dialog' : undefined}
        aria-modal={isMobileDocOpen ? true : undefined}
        aria-label={isMobileDocOpen ? 'Xem trước mẫu đơn' : undefined}
        data-companion-full-view={isMobileDocOpen ? 'mobile' : undefined}
        className={
          isMobileDocOpen
            ? 'fixed inset-0 z-60 flex flex-col bg-slate-100 md:static md:z-auto md:block md:bg-transparent'
            : 'max-md:hidden'
        }
      >
        {isMobileDocOpen && (
          <header className="shrink-0 border-b border-slate-200 bg-white px-2 pt-1 pb-2 md:hidden">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsMobileDocOpen(false)}
                aria-label="Đóng bản xem trước"
                title="Đóng"
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none"
              >
                <X className="size-5" />
              </button>
              <h4 className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900">
                {previewDoc === 'LETTER' ? 'Đơn xin xét tuyển' : 'Kế hoạch học tập'}
              </h4>
              <button
                type="button"
                onClick={() => onExportPdf(previewDoc)}
                disabled={isExportingPdf}
                aria-label="Tải PDF tài liệu đang xem"
                title="Tải PDF"
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isExportingPdf ? (
                  <LoaderCircle className="size-5 animate-spin" />
                ) : (
                  <Download className="size-5" />
                )}
              </button>
            </div>
            <PreviewDocTabs
              className="mt-1 grid grid-cols-2 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
              onChange={onPreviewDocChange}
              value={previewDoc}
            />
          </header>
        )}

        <div
          ref={mobileViewportRef}
          id="kstn-combined-application-document"
          className={viewportClassName}
        >
          <div
            className={shouldScaleMobileA4 ? 'kstn-a4-mobile-sizer relative mx-auto' : 'contents'}
            style={
              shouldScaleMobileA4
                ? {
                    height: zoom.scaledHeight ? `${zoom.scaledHeight}px` : undefined,
                    width: `${zoom.scaledWidth}px`,
                  }
                : undefined
            }
          >
            <div
              ref={zoom.contentRef}
              className={stageClassName}
              style={
                shouldScaleMobileA4
                  ? {
                      transform: `scale(${zoom.effectiveScale})`,
                      transformOrigin: 'top left',
                      transition: zoom.isPinching ? 'none' : 'transform 160ms ease-out',
                      width: `${A4_WIDTH_PX}px`,
                    }
                  : undefined
              }
            >
              {/* Đơn xin xét tuyển (Phụ lục 1) */}
              <div
                data-preview-doc="letter"
                className={previewDoc === 'LETTER' ? undefined : 'hidden print:block'}
              >
                <KstnApplicationLetterPreview
                  achievements={effectiveAchievements}
                  applicationForm={applicationForm}
                  cycle={cycle}
                  selections={selections}
                  submittedAt={application?.submittedAt}
                />
              </div>

              {/* Official Study Plan Document (Phụ lục đính kèm) */}
              <div
                data-preview-doc="study-plan"
                className={previewDoc === 'STUDY_PLAN' ? undefined : 'hidden print:block'}
              >
                <StudyPlanDocument
                  studyPlan={studyPlan}
                  studentName={applicationForm.fullName || studentProfile?.name || ''}
                  studentCode={applicationForm.studentCode || studentProfile?.studentCode || ''}
                  submittedAt={application?.submittedAt}
                  defaultProgramName={cycle.programName || cycle.name}
                  defaultAcademicYear={cycle.academicYear || ''}
                  defaultCohortCode={studentProfile?.cohort || ''}
                />
              </div>
            </div>
          </div>
        </div>

        {isMobileDocOpen && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-3 md:hidden print:hidden">
            <MobileDocumentControls
              allowReflow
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
              tone="light"
            />
          </div>
        )}
      </div>
    </section>
  );
}
