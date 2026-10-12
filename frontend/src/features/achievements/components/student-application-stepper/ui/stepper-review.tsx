'use client';

import {
  AlertCircle,
  Download,
  Eye,
  FileText,
  LoaderCircle,
  NotebookPen,
  Pencil,
  Printer,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { AchievementSelector } from '@/features/achievements/components/achievement-selector';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { SubmittedReviewPanel } from '@/features/achievements/components/student-application-stepper/ui/submitted-review-panel';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import { resubmissionBadge } from '@/features/achievements/lib/student-application-state';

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
  onCollapseAllReview: () => void;
  onEditSubmitted: () => void;
  onExpandAllReview: () => void;
  onExportPdf: () => void;
  onPreviewDocChange: (doc: 'LETTER' | 'STUDY_PLAN') => void;
  onShowSavedPdf: () => void;
  onToggleExplicit: (id: string) => void;
  onToggleReviewExpand: (code: string) => void;
  previewDoc: 'LETTER' | 'STUDY_PLAN';
  requiresCriteriaResubmission: boolean;
  reviewCriteria: any[];
  reviewExpanded: Record<string, boolean>;
  selections: Record<string, string[]>;
  statusPresentation: { badgeClassName: string; dotClassName: string; label: string };
  studentProfile: any;
  studyPlan: any;
  submitted: boolean;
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
  onCollapseAllReview,
  onEditSubmitted,
  onExpandAllReview,
  onExportPdf,
  onPreviewDocChange,
  onShowSavedPdf,
  onToggleExplicit,
  onToggleReviewExpand,
  previewDoc,
  requiresCriteriaResubmission,
  reviewCriteria,
  reviewExpanded,
  selections,
  statusPresentation,
  studentProfile,
  studyPlan,
  submitted,
}: StepperReviewProps) {
  return (
    <div className="space-y-6">
      {/* Sửa + nộp lại hồ sơ đã nộp (VD: thêm thành tích mới) */}
      {isViewingSubmitted && canEditSubmitted && !editingSubmitted && (
        <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-blue-950">
              Có thành tích mới muốn thêm vào hồ sơ?
            </p>
            <p className="mt-1 leading-relaxed text-blue-800">
              Bạn có thể chỉnh sửa hồ sơ đã nộp rồi nộp lại để giảng viên duyệt bản mới nhất. Hồ sơ
              nộp lại sẽ hiện nhãn "Nộp lại" phía giảng viên.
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
            className="shrink-0 cursor-pointer bg-blue-700 font-semibold text-white shadow-xs hover:bg-blue-800"
          >
            <Pencil className="mr-1.5 size-4" /> Chỉnh sửa hồ sơ
          </Button>
        </div>
      )}
      {editingSubmitted && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-orange-300 bg-orange-50 p-4 text-sm text-orange-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2">
            <AlertCircle aria-hidden="true" className="size-5 shrink-0 text-orange-600" />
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
            className="shrink-0 cursor-pointer border-orange-300 bg-white font-semibold text-orange-800 hover:bg-orange-100"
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
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h4 className="text-xs font-bold text-slate-900">
              Tiêu chí & thành tích đã khai báo ({reviewCriteria.length})
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Xem lại các minh chứng đã chọn cho từng tiêu chí trước khi nộp hồ sơ cho giảng viên
              duyệt.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onExpandAllReview}
              className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              Mở rộng tất cả
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCollapseAllReview}
              className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              Thu gọn tất cả
            </Button>
          </div>
        </div>

        <div className="max-h-[420px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-3">
          {reviewCriteria.length === 0 ? (
            <p className="p-4 text-center text-xs text-slate-500">
              Chưa khai báo tiêu chí nào. Vui lòng quay lại bước Chọn thành tích để chọn minh chứng.
            </p>
          ) : (
            <div className="grid gap-3">
              {reviewCriteria.map((criterion) => (
                <AchievementSelector
                  key={criterion.code}
                  criterion={criterion}
                  cycleId={cycleId}
                  achievements={effectiveAchievements}
                  disabled
                  selectedIds={selections[criterion.code] ?? []}
                  isExpanded={Boolean(reviewExpanded[criterion.code])}
                  onToggleExpand={() => onToggleReviewExpand(criterion.code)}
                  onChange={() => undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* PDF Download / Print Toolbar */}
      <div className="shadow-3xs flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="min-w-0">
          <h4 className="text-xs font-bold text-slate-900">
            {previewDoc === 'LETTER' ? 'Xem trước Đơn xin xét tuyển' : 'Xem trước Kế hoạch học tập'}
          </h4>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {previewDoc === 'LETTER'
              ? 'Kiểm tra lại Đơn xin xét tuyển trước khi nộp hồ sơ cho giảng viên duyệt.'
              : 'Kiểm tra lại Kế hoạch học tập trước khi nộp hồ sơ cho giảng viên duyệt.'}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Chọn tài liệu xem trước"
            className="flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 p-1"
          >
            <button
              type="button"
              aria-pressed={previewDoc === 'LETTER'}
              onClick={() => onPreviewDocChange('LETTER')}
              className={`focus-visible:ring-accent/40 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 ${
                previewDoc === 'LETTER'
                  ? 'bg-accent text-white shadow-2xs'
                  : 'text-slate-500 hover:bg-white hover:text-slate-800'
              }`}
            >
              <FileText className="size-3.5" aria-hidden="true" />
              Đơn xin xét tuyển
            </button>
            <button
              type="button"
              aria-pressed={previewDoc === 'STUDY_PLAN'}
              onClick={() => onPreviewDocChange('STUDY_PLAN')}
              className={`focus-visible:ring-accent/40 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 ${
                previewDoc === 'STUDY_PLAN'
                  ? 'bg-accent text-white shadow-2xs'
                  : 'text-slate-500 hover:bg-white hover:text-slate-800'
              }`}
            >
              <NotebookPen className="size-3.5" aria-hidden="true" />
              Kế hoạch học tập
            </button>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExportPdf}
            disabled={isExportingPdf}
            className="cursor-pointer border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {isExportingPdf ? (
              <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <Download className="text-accent mr-1.5 size-3.5" />
            )}
            Tải file PDF
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="cursor-pointer border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="text-accent mr-1.5 size-3.5" />
            In hồ sơ (PDF)
          </Button>

          {application?.applicationPdfFileId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onShowSavedPdf}
              className="border-accent/40 bg-accent-soft text-accent hover:bg-accent-soft cursor-pointer text-xs font-semibold"
            >
              <Eye className="mr-1.5 size-3.5" />
              Xem PDF đã lưu
            </Button>
          )}
        </div>
      </div>

      {/* Printable document container (gồm Đơn xin xét tuyển & Kế hoạch học tập) */}
      <div id="kstn-combined-application-document" className="space-y-8">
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

      {/* Trạng thái hồ sơ */}
      {submitted && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-500">Trạng thái hồ sơ:</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusPresentation.badgeClassName}`}
            >
              <span className={`size-1.5 rounded-full ${statusPresentation.dotClassName}`} />
              {statusPresentation.label}
            </span>
            {application?.outcomeStatus && (
              <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                {application.outcomeStatus === 'CLASS_ASSIGNED'
                  ? 'Đã xếp lớp'
                  : application.outcomeStatus === 'CONTINUED'
                    ? 'Tiếp tục học'
                    : 'Đã hoàn thành'}
              </span>
            )}
            {resubmissionBadge(application) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {resubmissionBadge(application)}
              </span>
            )}
          </div>
          {application?.submissionMethod === 'PAPER' && (
            <div className="text-xs text-slate-500">
              Hình thức nộp: <strong className="text-slate-700">Hồ sơ giấy tại Khoa</strong>
              {application.paperReceivedAt && (
                <>
                  {' ('}
                  <strong className="text-slate-700">
                    Đã tiếp nhận ngày{' '}
                    {new Date(application.paperReceivedAt).toLocaleDateString('vi-VN')}
                  </strong>
                  {')'}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {(application?.status === 'REJECTED' || application?.status === 'NEEDS_SUPPLEMENT') &&
        application.decisionReason && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <strong>
              {application.status === 'REJECTED' ? 'Lý do từ chối:' : 'Nội dung cần bổ sung:'}
            </strong>{' '}
            {application.decisionReason}
          </div>
        )}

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
