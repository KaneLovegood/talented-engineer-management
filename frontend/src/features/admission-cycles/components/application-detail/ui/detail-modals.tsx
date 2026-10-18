'use client';

import { FileText, GraduationCap } from 'lucide-react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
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
  previewFile: PreviewFile | null;
  rejectedMandatoryList: Array<{ code: string; name: string }>;
  rejectedOptionalList: Array<{ code: string; name: string }>;
  reviewDecision: string;
  reviewOutcomeReason?: string;
  selections: Record<string, string[]>;
  showFinishModal: boolean;
  showLetter: boolean;
  showPlan: boolean;
  supplementList: Array<{ code: string; name: string }>;
}

// Modal chốt hồ sơ + xem tệp/đơn/kế hoạch, tách từ application-detail-view.tsx.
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
  previewFile,
  rejectedMandatoryList,
  rejectedOptionalList,
  reviewDecision,
  reviewOutcomeReason,
  selections,
  showFinishModal,
  showLetter,
  showPlan,
  supplementList,
}: DetailModalsProps) {
  return (
    <>
      {/* Xác nhận chốt hồ sơ, sử dụng lý do đã nhập ở từng tiêu chí. */}
      <ConfirmationModal
        isOpen={showFinishModal}
        onClose={onCloseFinish}
        onConfirm={onConfirmFinish}
        variant={reviewDecision === 'REJECTED' ? 'danger' : 'warning'}
        title={
          reviewDecision === 'REJECTED' ? 'Xác nhận hồ sơ không đạt' : 'Xác nhận yêu cầu nộp lại'
        }
        description={
          reviewDecision === 'REJECTED'
            ? `Có ${rejectedMandatoryList.length} tiêu chí BẮT BUỘC không đạt. Xác nhận sẽ kết luận hồ sơ không đạt.`
            : `Có ${supplementList.length} tiêu chí cần nộp lại. Xác nhận sẽ gửi yêu cầu bổ sung cho sinh viên.`
        }
        confirmText={reviewDecision === 'REJECTED' ? 'Kết luận không đạt' : 'Đồng ý'}
        confirmDisabled={!reviewOutcomeReason?.trim()}
        isLoading={finishPending}
        maxWidth="lg"
      >
        <div className="space-y-2">
          {(reviewDecision === 'REJECTED' ? rejectedMandatoryList : supplementList).map((item) => (
            <div
              key={item.code}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <span className="truncate font-semibold text-slate-800">{item.name}</span>
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {reviewDecision === 'REJECTED' ? 'Bắt buộc · Không đạt' : 'Đã yêu cầu'}
              </span>
            </div>
          ))}
          {reviewDecision === 'REJECTED' && rejectedOptionalList.length > 0 ? (
            <p className="text-[11px] text-slate-500">
              Ngoài ra có {rejectedOptionalList.length} tiêu chí tùy chọn không đạt (
              {rejectedOptionalList.map((item) => item.name).join(', ')}) — các tiêu chí này chỉ bị
              trừ điểm, không ảnh hưởng kết luận không đạt do tiêu chí bắt buộc.
            </p>
          ) : null}
          <p className="text-xs leading-relaxed text-slate-500">
            Lý do đã nhập ở từng tiêu chí sẽ được gửi kèm cho sinh viên.
          </p>
        </div>
      </ConfirmationModal>

      <FilePreviewModal file={previewFile} onClose={onClosePreview} />

      {/* Modal xem đơn xét tuyển */}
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

      {/* Modal xem kế hoạch học tập */}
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
