'use client';

import { FileText, GraduationCap } from 'lucide-react';

import {
  ConfirmationModal,
  type ConfirmationModalVariant,
} from '@/components/ui/confirmation-modal';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudyPlanData } from '@/features/achievements/types/achievement.types';
import { DocumentPreviewModal } from '@/features/admission-cycles/ui/document-preview-modal';

interface DetailModalsProps {
  cycle: any;
  detail: any;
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
  selections: Record<string, string[]>;
  sendEmail?: boolean;
  showFinishModal: boolean;
  showLetter: boolean;
  showPlan: boolean;
  supplementList: Array<{ code: string; name: string }>;
  validTotalScore?: number;
}

function getFinishModalMeta(
  reviewDecision: string,
  fullName: string,
  rejectedMandatoryCount: number,
  supplementCount: number,
): { description: string; outcomeLabel: string; variant: ConfirmationModalVariant } {
  if (reviewDecision === 'REJECTED') {
    return {
      description: `Có ${rejectedMandatoryCount} tiêu chí bắt buộc không đạt. Kết luận hồ sơ Không đạt và gửi kết quả đến ${fullName}.`,
      outcomeLabel: 'Không đạt',
      variant: 'danger',
    };
  }
  if (reviewDecision === 'NEEDS_SUPPLEMENT') {
    return {
      description: `Có ${supplementCount} tiêu chí yêu cầu nộp lại. Gửi kết quả và lý do đến ${fullName}.`,
      outcomeLabel: `Yêu cầu nộp lại (${supplementCount} tiêu chí)`,
      variant: 'warning',
    };
  }
  return {
    description: `Xác nhận hoàn tất thẩm định và gửi kết quả Đạt đến ${fullName}.`,
    outcomeLabel: 'Đạt hồ sơ',
    variant: 'success',
  };
}

/** Modal xác nhận Duyệt xong (kèm tùy chọn gửi email) và xem tài liệu đính kèm. */
export function DetailModals({
  cycle,
  detail,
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
  selections,
  sendEmail = true,
  showFinishModal,
  showLetter,
  showPlan,
  supplementList,
  validTotalScore,
}: DetailModalsProps) {
  const modalMeta = getFinishModalMeta(
    reviewDecision,
    fullName,
    rejectedMandatoryList.length,
    supplementList.length,
  );
  const issueItems = reviewDecision === 'REJECTED' ? rejectedMandatoryList : supplementList;

  return (
    <>
      <ConfirmationModal
        isOpen={showFinishModal}
        onClose={onCloseFinish}
        onConfirm={onConfirmFinish}
        variant={modalMeta.variant}
        title="Xác nhận duyệt xong hồ sơ"
        description={modalMeta.description}
        confirmText="Duyệt xong & Gửi kết quả"
        confirmDisabled={reviewDecision !== 'APPROVED' && !reviewOutcomeReason?.trim()}
        isLoading={finishPending}
        maxWidth="lg"
      >
        <div className="space-y-3">
          <div className="bg-drive-bg space-y-2 rounded-xl border border-slate-200/80 px-3.5 py-3 text-xs dark:border-neutral-800 dark:bg-neutral-800/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-neutral-400">Kết quả hồ sơ</span>
              <span className="font-semibold text-slate-900 dark:text-neutral-100">
                {modalMeta.outcomeLabel}
              </span>
            </div>
            {validTotalScore !== undefined && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-neutral-400">Tổng điểm đạt</span>
                <span className="text-drive-blue font-mono font-bold tabular-nums dark:text-blue-300">
                  {Number(validTotalScore).toFixed(2)}đ
                </span>
              </div>
            )}
          </div>

          {reviewDecision !== 'APPROVED' && issueItems.length > 0 && (
            <div className="space-y-1.5">
              {issueItems.map((item) => (
                <div
                  key={item.code}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-800/60"
                >
                  <span className="truncate font-semibold text-slate-800 dark:text-neutral-100">
                    {item.name}
                  </span>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                    {reviewDecision === 'REJECTED' ? 'Bắt buộc · Không đạt' : 'Yêu cầu nộp lại'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {rejectedOptionalList.length > 0 && reviewDecision !== 'NEEDS_SUPPLEMENT' && (
            <p className="text-[11px] text-slate-500 dark:text-neutral-400">
              {reviewDecision === 'APPROVED'
                ? `Lưu ý: có ${rejectedOptionalList.length} tiêu chí tùy chọn không đạt (${rejectedOptionalList.map((item) => item.name).join(', ')}) đã bị trừ điểm (0đ).`
                : `Ngoài ra có ${rejectedOptionalList.length} tiêu chí tùy chọn không đạt (${rejectedOptionalList.map((item) => item.name).join(', ')}) chỉ bị trừ điểm.`}
            </p>
          )}

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-3 text-sm select-none dark:border-neutral-700 dark:bg-neutral-900">
            <input
              type="checkbox"
              checked={sendEmail}
              disabled={finishPending}
              onChange={(e) => onSendEmailChange?.(e.target.checked)}
              className="accent-drive-blue mt-0.5 size-4 shrink-0 cursor-pointer rounded"
            />
            <span className="space-y-0.5">
              <span className="block font-semibold text-slate-900 dark:text-neutral-100">
                Gửi kèm email thông báo cho sinh viên
              </span>
              <span className="block text-xs text-slate-500 dark:text-neutral-400">
                Tùy chọn: Bỏ chọn nếu chỉ lưu kết quả và thông báo trong hệ thống.
              </span>
            </span>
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
