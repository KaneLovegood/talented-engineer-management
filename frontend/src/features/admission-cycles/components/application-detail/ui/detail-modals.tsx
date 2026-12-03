'use client';

import { FileText, GraduationCap } from 'lucide-react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudyPlanData } from '@/features/achievements/types/achievement.types';
import {
  reviewStatusClass,
  reviewStatusDotClass,
} from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import {
  applicationStatusLabel,
  criterionReviewStatusLabel,
} from '@/features/admission-cycles/lib/review-status-vocabulary';
import { DocumentPreviewModal } from '@/features/admission-cycles/ui/document-preview-modal';

interface DetailModalsProps {
  cycle: any;
  detail: any;
  earlyRejectPendingCount?: number;
  finishBlocked?: boolean;
  finishPending: boolean;
  fullName: string;
  letterAchievements: any[];
  onCloseFinish: () => void;
  onCloseLetter: () => void;
  onClosePlan: () => void;
  onClosePreview: () => void;
  onConfirmFinish: () => void;
  onSendEmailChange?: (checked: boolean) => void;
  previewFile: PreviewFile | null;
  rejectedMandatoryList: Array<{ code: string; name: string }>;
  rejectedOptionalList: Array<{ code: string; name: string }>;
  reviewDecision: string;
  reviewOutcomeReason?: string;
  reviewedCriteriaCount: number;
  selections: Record<string, string[]>;
  sendEmail?: boolean;
  showFinishModal: boolean;
  showLetter: boolean;
  showPlan: boolean;
  supplementList: Array<{ code: string; name: string; comment: string }>;
  validTotalScore?: number;
}

/** Modal xác nhận Duyệt xong (kèm tùy chọn gửi email) và xem tài liệu đính kèm. */
export function DetailModals({
  cycle,
  detail,
  earlyRejectPendingCount,
  finishBlocked = false,
  finishPending,
  fullName,
  letterAchievements,
  onCloseFinish,
  onCloseLetter,
  onClosePlan,
  onClosePreview,
  onConfirmFinish,
  onSendEmailChange,
  previewFile,
  rejectedMandatoryList,
  rejectedOptionalList,
  reviewDecision,
  reviewOutcomeReason,
  reviewedCriteriaCount,
  selections,
  sendEmail = true,
  showFinishModal,
  showLetter,
  showPlan,
  supplementList,
  validTotalScore,
}: DetailModalsProps) {
  const isEarlyRejection = earlyRejectPendingCount !== undefined;
  const displayedDecision = isEarlyRejection ? 'REJECTED' : reviewDecision;
  const needsSupplement = displayedDecision === 'NEEDS_SUPPLEMENT';
  const rejectedCount = rejectedMandatoryList.length + rejectedOptionalList.length;
  const criterionResults = [
    { status: 'APPROVED', count: reviewedCriteriaCount - supplementList.length - rejectedCount },
    { status: 'NEEDS_SUPPLEMENT', count: supplementList.length },
    { status: 'REJECTED', count: rejectedCount },
  ];
  const variant =
    displayedDecision === 'REJECTED' ? 'danger' : needsSupplement ? 'warning' : 'success';

  return (
    <>
      <ConfirmationModal
        isOpen={showFinishModal}
        onClose={onCloseFinish}
        onConfirm={onConfirmFinish}
        variant={variant}
        title={isEarlyRejection ? 'Xác nhận chốt không đạt' : 'Duyệt xong hồ sơ'}
        description={
          isEarlyRejection
            ? 'Chỉ chốt sớm khi tiêu chí bắt buộc không đạt và sinh viên không thể khắc phục bằng cách bổ sung minh chứng.'
            : `Kết quả sẽ được gửi đến ${fullName} qua thông báo trên hệ thống.`
        }
        cancelText="Quay lại"
        confirmText={isEarlyRejection ? 'Chốt không đạt' : 'Gửi kết quả'}
        confirmDisabled={
          finishBlocked || (displayedDecision !== 'APPROVED' && !reviewOutcomeReason?.trim())
        }
        isLoading={finishPending}
        maxWidth="md"
      >
        <div className="space-y-3">
          <section
            aria-label="Tổng quan kết quả duyệt"
            className="bg-drive-card rounded-xl px-3.5 py-3"
          >
            <dl className="text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-fg-muted font-medium">Kết quả hồ sơ</dt>
                <dd
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${reviewStatusClass(displayedDecision)}`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 rounded-full ${reviewStatusDotClass(displayedDecision)}`}
                  />
                  {applicationStatusLabel(displayedDecision)}
                </dd>
              </div>
            </dl>

            <div className="border-line/70 mt-3 border-t pt-2.5">
              <p className="text-fg-muted mb-2 text-xs font-medium">Tiêu chí đã chấm</p>
              <dl aria-label="Tiêu chí đã chấm" className="grid grid-cols-3 gap-x-2">
                {criterionResults.map(({ status, count }) => (
                  <div key={status} className="flex min-w-0 flex-col-reverse gap-0.5">
                    <dt className="text-fg-muted flex items-center gap-1.5 text-xs">
                      <span
                        aria-hidden="true"
                        className={`size-1.5 shrink-0 rounded-full ${reviewStatusDotClass(status)}`}
                      />
                      <span className="truncate">{criterionReviewStatusLabel(status)}</span>
                    </dt>
                    <dd className="text-fg text-base font-semibold tabular-nums">{count}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {isEarlyRejection && (
              <p className="text-fg-muted mt-2 text-xs">
                Còn {earlyRejectPendingCount} tiêu chí chưa chấm.
              </p>
            )}

            {!isEarlyRejection && validTotalScore !== undefined && (
              <div className="border-line/70 mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t pt-2.5 text-sm">
                <span className="text-fg-muted">Điểm đạt</span>
                <span className="text-fg font-semibold tabular-nums">
                  {validTotalScore.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} điểm
                </span>
              </div>
            )}
          </section>

          {needsSupplement && supplementList.length > 0 && (
            <div className="px-1">
              <h3 className="text-fg-muted text-xs font-semibold">
                Ghi chú cho tiêu chí cần bổ sung
              </h3>
              <ul className="divide-line/70 mt-1 max-h-[min(25dvh,14rem)] divide-y overflow-y-auto">
                {supplementList.map((item) => (
                  <li key={item.code} className="py-2.5 last:pb-0">
                    <p className="text-fg text-sm font-semibold wrap-break-word">{item.name}</p>
                    <p className="text-fg-muted mt-1 text-sm leading-snug wrap-break-word whitespace-pre-wrap">
                      {item.comment || 'Chưa có ghi chú bổ sung.'}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {displayedDecision === 'REJECTED' && rejectedMandatoryList.length > 0 && (
            <div className="space-y-1.5">
              {rejectedMandatoryList.map((item) => (
                <div
                  key={item.code}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-800/60"
                >
                  <span className="truncate font-semibold text-slate-800 dark:text-neutral-100">
                    {item.name}
                  </span>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                    Bắt buộc · Không đạt
                  </span>
                </div>
              ))}
            </div>
          )}

          {isEarlyRejection && !finishBlocked && (
            <dl className="space-y-1 text-xs">
              <dt className="text-fg font-semibold">Lý do không đạt</dt>
              <dd className="text-fg-muted wrap-break-word whitespace-pre-wrap">
                {reviewOutcomeReason?.trim() ||
                  'Ghi lý do Không đạt ở tiêu chí bắt buộc trước khi chốt hồ sơ.'}
              </dd>
            </dl>
          )}
          {finishBlocked && (
            <p role="status" className="text-destructive text-xs">
              Hồ sơ đã thay đổi. Đóng hộp thoại để kiểm tra lại kết quả thẩm định.
            </p>
          )}
          {needsSupplement && !finishBlocked && !reviewOutcomeReason?.trim() && (
            <p className="text-destructive text-sm">
              Quay lại tiêu chí để ghi rõ nội dung sinh viên cần bổ sung.
            </p>
          )}

          {!isEarlyRejection &&
            rejectedOptionalList.length > 0 &&
            reviewDecision !== 'NEEDS_SUPPLEMENT' && (
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                {reviewDecision === 'APPROVED'
                  ? `Lưu ý: có ${rejectedOptionalList.length} tiêu chí tùy chọn không đạt (${rejectedOptionalList.map((item) => item.name).join(', ')}) đã bị trừ điểm (0đ).`
                  : `Ngoài ra có ${rejectedOptionalList.length} tiêu chí tùy chọn không đạt (${rejectedOptionalList.map((item) => item.name).join(', ')}) chỉ bị trừ điểm.`}
              </p>
            )}

          <label className="text-fg flex min-h-10 cursor-pointer items-center gap-2.5 px-1 text-sm select-none">
            <input
              type="checkbox"
              checked={sendEmail}
              disabled={finishPending}
              onChange={(e) => onSendEmailChange?.(e.target.checked)}
              className="accent-drive-blue size-4 shrink-0 cursor-pointer rounded"
            />
            <span>Gửi thêm qua email</span>
          </label>
        </div>
      </ConfirmationModal>

      <FilePreviewModal file={previewFile} onClose={onClosePreview} />

      {showLetter && (
        <DocumentPreviewModal
          isOpen={showLetter}
          onClose={onCloseLetter}
          title={`Đơn xin xét tuyển — ${fullName}`}
          subtitle={`MSSV: ${detail.studentCode}`}
          icon={<FileText className="text-accent size-4" />}
          exportFileName={`Don_xet_tuyen_${(detail.studentCode || 'SV').replace(/[/\\?%*:|"<>]/g, '-')}.pdf`}
        >
          <KstnApplicationLetterPreview
            achievements={letterAchievements as any}
            applicationForm={detail.applicationForm as any}
            cycle={{ ...cycle, criteria: detail.criteria } as any}
            readOnly
            selections={selections}
            submittedAt={detail.submittedAt}
          />
        </DocumentPreviewModal>
      )}

      {showPlan && (
        <DocumentPreviewModal
          isOpen={showPlan}
          onClose={onClosePlan}
          title={`Bản kế hoạch học tập — ${fullName}`}
          subtitle={`MSSV: ${detail.studentCode}`}
          icon={<GraduationCap className="size-4 text-emerald-600" />}
          exportFileName={`Ke_hoach_hoc_tap_${(detail.studentCode || 'SV').replace(/[/\\?%*:|"<>]/g, '-')}.pdf`}
        >
          <StudyPlanDocument
            defaultAcademicYear={cycle?.academicYear}
            defaultProgramName={cycle?.name}
            studentCode={detail.studentCode}
            studentName={fullName}
            studyPlan={detail.studyPlan as unknown as StudyPlanData}
            submittedAt={detail.submittedAt}
          />
        </DocumentPreviewModal>
      )}
    </>
  );
}
