'use client';

import { FileText, GraduationCap, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudyPlanData } from '@/features/achievements/types/achievement.types';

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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <FileText className="text-accent size-4" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Đơn xin xét tuyển — {fullName}
                  </h3>
                  <p className="text-[11px] text-slate-500">MSSV: {detail.studentCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseLetter}
                aria-label="Đóng đơn xét tuyển"
                className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="no-scrollbar flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
              <div className="mx-auto max-w-[850px] rounded-xl bg-white p-6 shadow-md sm:p-8">
                <KstnApplicationLetterPreview
                  achievements={letterAchievements as any}
                  applicationForm={detail.applicationForm as any}
                  cycle={{ ...cycle, criteria: detail.criteria } as any}
                  readOnly
                  selections={selections}
                  submittedAt={detail.submittedAt}
                />
              </div>
            </div>
            <div className="flex items-center justify-end border-t border-slate-200 bg-white px-5 py-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={onCloseLetter}
                className="h-7.5 text-xs font-semibold"
              >
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal xem kế hoạch học tập */}
      {showPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="size-4 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Bản kế hoạch học tập — {fullName}
                  </h3>
                  <p className="text-[11px] text-slate-500">MSSV: {detail.studentCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClosePlan}
                aria-label="Đóng kế hoạch học tập"
                className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="no-scrollbar flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
              <div className="mx-auto max-w-[850px] rounded-xl bg-white p-6 shadow-md sm:p-8">
                <StudyPlanDocument
                  defaultAcademicYear={cycle?.academicYear}
                  defaultProgramName={cycle?.name}
                  studentCode={detail.studentCode}
                  studentName={fullName}
                  studyPlan={detail.studyPlan as unknown as StudyPlanData}
                  submittedAt={detail.submittedAt}
                />
              </div>
            </div>
            <div className="flex items-center justify-end border-t border-slate-200 bg-white px-5 py-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={onClosePlan}
                className="h-7.5 text-xs font-semibold"
              >
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
