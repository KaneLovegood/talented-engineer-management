'use client';

import {
  AlertCircle,
  Download,
  Eye,
  FileText,
  LoaderCircle,
  NotebookPen,
  Pencil,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { AchievementSelector } from '@/features/achievements/components/achievement-selector';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { SubmittedReviewPanel } from '@/features/achievements/components/student-application-stepper/ui/submitted-review-panel';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudentApplicationSelection } from '@/features/achievements/types/achievement.types';

interface StepperReviewProps {
  application: any;
  applicationForm: any;
  canEditSubmitted: boolean;
  cycle: any;
  cycleClosed: boolean;
  cycleId: string;
  editingSubmitted: boolean;
  effectiveAchievements: any[];
  explicitResubmitIds: string[];
  isExportingPdf: boolean;
  isIntakePaused: boolean;
  isSupplementMode: boolean;
  isViewingSubmitted: boolean;
  onCancelEdit: () => void;
  onEditSubmitted: () => void;
  onExportPdf: (doc?: 'LETTER' | 'STUDY_PLAN') => void;
  onPreviewDocChange: (doc: 'LETTER' | 'STUDY_PLAN') => void;
  onShowSavedPdf: () => void;
  onToggleExplicit: (id: string) => void;
  previewDoc: 'LETTER' | 'STUDY_PLAN';
  requiresCriteriaResubmission: boolean;
  reviewCriteria: any[];
  selections: Record<string, string[]>;
  statusPresentation: { badgeClassName: string; dotClassName: string; label: string };
  studentProfile: any;
  studyPlan: any;
  submitted: boolean;
}

const PREVIEW_DOCS = [
  { doc: 'LETTER' as const, icon: FileText, label: 'Đơn xin xét tuyển' },
  { doc: 'STUDY_PLAN' as const, icon: NotebookPen, label: 'Kế hoạch học tập' },
];

// Bề rộng bản in A4 dùng cho khổ giấy khi xem toàn màn hình trên điện thoại.
const DOC_STAGE_WIDTH = 768;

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

// BƯỚC 4: Kiểm tra và nộp (xem lại + preview + trạng thái), tách từ
// student-application-stepper.tsx (không đổi UI).
export function StepperReview({
  application,
  applicationForm,
  canEditSubmitted,
  cycle,
  cycleClosed,
  cycleId,
  editingSubmitted,
  effectiveAchievements,
  explicitResubmitIds,
  isExportingPdf,
  isIntakePaused,
  isSupplementMode,
  isViewingSubmitted,
  onCancelEdit,
  onEditSubmitted,
  onExportPdf,
  onPreviewDocChange,
  onShowSavedPdf,
  onToggleExplicit,
  previewDoc,
  requiresCriteriaResubmission,
  reviewCriteria,
  selections,
  statusPresentation,
  studentProfile,
  studyPlan,
  submitted,
}: StepperReviewProps) {
  // Trên điện thoại, bản xem trước A4 không đủ chỗ nên chỉ mở toàn màn hình khi bấm nút.
  const [isMobileDocOpen, setIsMobileDocOpen] = useState(false);

  useEffect(() => {
    if (!isMobileDocOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileDocOpen(false);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileDocOpen]);

  const docStageRef = useRef<HTMLDivElement | null>(null);
  const [docFit, setDocFit] = useState<{ height: number; scale: number } | null>(null);

  // Thu nhỏ nguyên trang A4 cho vừa khít bề rộng điện thoại (giống trình xem tài liệu Office)
  // thay vì để nội dung tự dồn dòng và chồng chữ.
  useEffect(() => {
    if (!isMobileDocOpen) {
      return;
    }
    const container = document.getElementById('kstn-combined-application-document');
    const stage = docStageRef.current;
    if (!container || !stage) {
      return;
    }
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const styles = window.getComputedStyle(container);
        const available =
          container.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
        const scale = Math.min(1, available / DOC_STAGE_WIDTH);
        setDocFit({ height: stage.offsetHeight * scale, scale });
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    observer.observe(stage);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [isMobileDocOpen]);

  return (
    <div className="space-y-4">
      {/* Sửa + nộp lại hồ sơ đã nộp (VD: thêm thành tích mới) */}
      {isViewingSubmitted && canEditSubmitted && !editingSubmitted && (
        <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-blue-950">
              Có thành tích mới muốn thêm vào hồ sơ?
            </p>
            <p className="mt-1 leading-relaxed text-blue-800">
              Bạn có thể chỉnh sửa hồ sơ đã nộp, sau đó nộp lại để giảng viên duyệt bản mới nhất.
              {(application?.resubmitCount ?? 0) > 0 && (
                <span className="mt-1 block font-semibold text-blue-950">
                  Hồ sơ này đã nộp lại {application?.resubmitCount} lần
                  {application?.lastResubmittedAt
                    ? `, lần cuối ngày ${new Intl.DateTimeFormat('vi-VN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(application.lastResubmittedAt))}`
                    : ''}
                  .
                </span>
              )}
            </p>
          </div>
          <Button
            type="button"
            onClick={onEditSubmitted}
            className="bg-accent text-accent-on hover:bg-accent-strong shrink-0 cursor-pointer font-semibold shadow-xs"
          >
            <Pencil className="mr-1.5 size-4" /> Chỉnh sửa hồ sơ
          </Button>
        </div>
      )}
      {editingSubmitted && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-orange-300 bg-orange-50 p-4 text-sm text-orange-900 sm:flex-row sm:items-center sm:justify-between dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-100"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              aria-hidden="true"
              className="size-5 shrink-0 text-orange-600 dark:text-orange-400"
            />
            <div>
              <span className="font-semibold">Bạn đang chỉnh sửa hồ sơ đã nộp:</span> cập nhật thông
              tin hoặc thêm minh chứng mới, sau đó bấm <strong>Nộp lại hồ sơ</strong> ở cuối trang.
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancelEdit}
            className="shrink-0 cursor-pointer border-orange-300 bg-white font-semibold text-orange-800 hover:bg-orange-100 dark:border-orange-500/50 dark:bg-orange-950/60 dark:text-orange-200 dark:hover:bg-orange-900/60"
          >
            Hủy chỉnh sửa
          </Button>
        </div>
      )}
      {/* Xem lại tiêu chí & thành tích đã khai báo (chỉ đọc, gọn trong khung cuộn) */}
      {editingSubmitted && submitted && application && (
        <SubmittedReviewPanel
          application={application}
          selectedExplicitIds={explicitResubmitIds}
          onToggleExplicit={onToggleExplicit}
        />
      )}
      <section
        aria-labelledby="review-criteria-heading"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
      >
        <div className="border-b border-slate-100 px-4 py-3">
          <h4 id="review-criteria-heading" className="text-sm font-bold text-slate-900">
            1. Minh chứng trong hồ sơ ({reviewCriteria.length})
          </h4>
          <p className="mt-0.5 text-xs text-slate-500">
            Xem lại các minh chứng đã chọn cho từng tiêu chí trước khi nộp cho giảng viên duyệt.
          </p>
        </div>

        <div className="p-3 sm:p-4">
          {reviewCriteria.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
              Chưa có minh chứng trong hồ sơ. Quay lại bước Chọn thành tích để thêm minh chứng.
            </p>
          ) : (
            <div className="grid gap-2.5">
              {reviewCriteria.map((criterion) => (
                <AchievementSelector
                  key={criterion.code}
                  criterion={criterion}
                  cycleId={cycleId}
                  achievements={effectiveAchievements}
                  disabled
                  selectedIds={selections[criterion.code] ?? []}
                  submittedIds={
                    submitted
                      ? application?.selections?.find(
                          (selection: StudentApplicationSelection) =>
                            selection.criterionCode === criterion.code,
                        )?.achievementIds
                      : undefined
                  }
                  onChange={() => undefined}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Đơn & kế hoạch: toolbar gọn + preview trên nền tách khỏi giấy */}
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
            id="kstn-combined-application-document"
            className={`bg-slate-100/70 p-3 sm:p-5 ${
              isMobileDocOpen ? 'min-h-0 flex-1 overflow-y-auto' : ''
            }`}
          >
            <div
              className={isMobileDocOpen ? 'mx-auto overflow-hidden' : 'contents'}
              style={isMobileDocOpen && docFit ? { height: `${docFit.height}px` } : undefined}
            >
              <div
                ref={docStageRef}
                className="mx-auto max-w-3xl space-y-8"
                style={
                  isMobileDocOpen
                    ? {
                        transform: `scale(${docFit?.scale ?? 0})`,
                        transformOrigin: 'top left',
                        width: `${DOC_STAGE_WIDTH}px`,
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
        </div>
      </section>

      {isIntakePaused && !isSupplementMode && !requiresCriteriaResubmission && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Đợt xét tuyển đang tạm dừng nhận hồ sơ mới</p>
            <p className="mt-0.5 leading-relaxed text-amber-700">
              Hệ thống hiện đang tạm dừng tiếp nhận hồ sơ xét tuyển lần đầu. Bạn vẫn có thể hoàn
              thiện thông tin và lưu bản nháp để nộp sau khi đợt tiếp tục nhận hồ sơ.
            </p>
          </div>
        </div>
      )}

      {cycleClosed && (
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-slate-500" />
          <div>
            <p className="font-bold">Đợt xét tuyển đã kết thúc</p>
            <p className="mt-0.5 leading-relaxed text-slate-600">
              Thời hạn tham gia đợt xét tuyển này đã qua. Hệ thống đã khóa các thao tác nộp mới, bổ
              sung và chỉnh sửa hồ sơ.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
