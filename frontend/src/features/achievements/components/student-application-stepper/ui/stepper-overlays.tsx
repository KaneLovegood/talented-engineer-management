'use client';

import { LoaderCircle, Send } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import {
  invalidatedImpactLines,
  type ResubmissionImpactLine,
} from '@/features/achievements/lib/application-resubmission';
import { criterionReviewStatusLabel } from '@/features/admission-cycles/lib/review-status-vocabulary';

interface StepperOverlaysProps {
  busy: boolean;
  confirmImpact: ResubmissionImpactLine[];
  isSubmitting: boolean;
  isWithdrawPending: boolean;
  onClosePreview: () => void;
  onCloseResubmitConfirm: () => void;
  onCloseWithdraw: () => void;
  onConfirmResubmit: () => void;
  onConfirmWithdraw: () => void;
  pdfPreviewFile: PreviewFile | null;
  showResubmitConfirm: boolean;
  showWithdrawConfirm: boolean;
}

// Modal hủy nháp + xem PDF + xác nhận nộp lại, tách từ
// student-application-stepper.tsx (không đổi UI).
export function StepperOverlays({
  busy,
  confirmImpact,
  isSubmitting,
  isWithdrawPending,
  onClosePreview,
  onCloseResubmitConfirm,
  onCloseWithdraw,
  onConfirmResubmit,
  onConfirmWithdraw,
  pdfPreviewFile,
  showResubmitConfirm,
  showWithdrawConfirm,
}: StepperOverlaysProps) {
  return (
    <>
      {/* Confirmation Modal for Withdrawing Draft */}
      <ConfirmationModal
        isOpen={showWithdrawConfirm}
        onClose={onCloseWithdraw}
        onConfirm={onConfirmWithdraw}
        isLoading={isWithdrawPending}
        variant="destructive"
        title="Xác nhận hủy bản nháp hồ sơ"
        description="Bạn có chắc chắn muốn hủy bản nháp hồ sơ xét tuyển này không? Dữ liệu bạn đang điền cho đợt tuyển sinh này sẽ bị xóa. Các thành tích và minh chứng cá nhân trong kho của bạn vẫn được giữ nguyên an toàn."
        confirmText="Hủy bản nháp"
        cancelText="Giữ lại"
      />

      {/* File Preview Modal for PDF */}
      <FilePreviewModal file={pdfPreviewFile} onClose={onClosePreview} />

      {/* Modal xác nhận nộp lại: liệt kê đúng thành tích mất hiệu lực */}
      {showResubmitConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận nộp lại hồ sơ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={onCloseResubmitConfirm}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">Xác nhận nộp lại hồ sơ</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              Kết quả duyệt trước của các thành tích này sẽ không còn hiệu lực sau khi nộp lại.
              Thành tích chuyển về Chờ duyệt và cần được giảng viên duyệt lại.
            </p>
            <ul className="mt-3 max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
              {invalidatedImpactLines(confirmImpact).map((line) => (
                <li
                  key={`${line.criterionCode}::${line.sourceAchievementId}`}
                  className="flex items-start justify-between gap-2"
                >
                  <span className="font-medium text-slate-800">
                    {line.title ?? line.sourceAchievementId}
                    <span className="ml-1.5 text-xs font-normal text-slate-500">
                      ({line.criterionName ?? line.criterionCode})
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                    {line.previousReviewStatus === 'APPROVED'
                      ? 'Đạt sẽ bị hủy hiệu lực'
                      : criterionReviewStatusLabel(line.previousReviewStatus ?? '')}
                  </span>
                </li>
              ))}
              {invalidatedImpactLines(confirmImpact).length === 0 && (
                <li className="text-xs text-slate-500">Không có kết quả duyệt nào bị ảnh hưởng.</li>
              )}
            </ul>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={onCloseResubmitConfirm}
                className="cursor-pointer border-slate-300"
              >
                Hủy, giữ kết quả cũ
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={onConfirmResubmit}
                className="cursor-pointer bg-blue-700 font-semibold text-white hover:bg-blue-800"
              >
                {isSubmitting ? (
                  <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Send className="mr-1.5 size-4" />
                )}
                Xác nhận nộp lại
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
