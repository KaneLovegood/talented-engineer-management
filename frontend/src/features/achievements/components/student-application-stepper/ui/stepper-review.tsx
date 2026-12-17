'use client';

import { AlertCircle, Pencil } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { AchievementSelector } from '@/features/achievements/components/achievement-selector';
import { StepperReviewDocuments } from '@/features/achievements/components/student-application-stepper/ui/stepper-review-documents';
import { SubmittedReviewPanel } from '@/features/achievements/components/student-application-stepper/ui/submitted-review-panel';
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
  studentProfile,
  studyPlan,
  submitted,
}: StepperReviewProps) {
  return (
    <div className="space-y-4">
      {/* Sửa + nộp lại hồ sơ đã nộp (VD: thêm thành tích mới) */}
      {isViewingSubmitted && canEditSubmitted && !editingSubmitted && (
        <DismissibleNotice
          role="status"
          dismissKey={application?.id}
          className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
        >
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
        </DismissibleNotice>
      )}
      {editingSubmitted && (
        <DismissibleNotice
          role="alert"
          dismissKey={application?.id}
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
        </DismissibleNotice>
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

      {/* Đơn & kế hoạch: toolbar gọn + preview (desktop tại chỗ, mobile toàn màn hình có zoom & đọc di động) */}
      <StepperReviewDocuments
        application={application}
        applicationForm={applicationForm}
        cycle={cycle}
        effectiveAchievements={effectiveAchievements}
        isExportingPdf={isExportingPdf}
        onExportPdf={onExportPdf}
        onPreviewDocChange={onPreviewDocChange}
        onShowSavedPdf={onShowSavedPdf}
        previewDoc={previewDoc}
        selections={selections}
        studentProfile={studentProfile}
        studyPlan={studyPlan}
      />

      {isIntakePaused && !isSupplementMode && !requiresCriteriaResubmission && (
        <DismissibleNotice
          role="status"
          dismissKey={cycleId}
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Đợt xét tuyển đang tạm dừng nhận hồ sơ mới</p>
            <p className="mt-0.5 leading-relaxed text-amber-700">
              Hệ thống hiện đang tạm dừng tiếp nhận hồ sơ xét tuyển lần đầu. Bạn vẫn có thể hoàn
              thiện thông tin và lưu bản nháp để nộp sau khi đợt tiếp tục nhận hồ sơ.
            </p>
          </div>
        </DismissibleNotice>
      )}

      {cycleClosed && (
        <DismissibleNotice
          role="status"
          dismissKey={cycleId}
          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-slate-500" />
          <div>
            <p className="font-bold">Đợt xét tuyển đã kết thúc</p>
            <p className="mt-0.5 leading-relaxed text-slate-600">
              Thời hạn tham gia đợt xét tuyển này đã qua. Hệ thống đã khóa các thao tác nộp mới, bổ
              sung và chỉnh sửa hồ sơ.
            </p>
          </div>
        </DismissibleNotice>
      )}
    </div>
  );
}
