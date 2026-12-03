'use client';

import { LoaderCircle, Send } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import {
  addedImpactLines,
  invalidatedImpactLines,
  type ResubmissionImpactLine,
} from '@/features/achievements/lib/application-resubmission';
import type { StudentApplicationSelection } from '@/features/achievements/types/achievement.types';

interface StepperOverlaysProps {
  busy: boolean;
  confirmImpact?: ResubmissionImpactLine[];
  draftSelections: Array<Pick<StudentApplicationSelection, 'criterionCode'>>;
  invalidatesReview: boolean;
  isSubmitting: boolean;
  isWithdrawPending: boolean;
  onClosePreview: () => void;
  onCloseResubmitConfirm: () => void;
  onCloseWithdraw: () => void;
  onConfirmResubmit: () => void;
  onConfirmWithdraw: () => void;
  pdfPreviewFile: PreviewFile | null;
  showWithdrawConfirm: boolean;
  submittedSelections: StudentApplicationSelection[];
}

// Modal hủy nháp + xem PDF + xác nhận nộp lại, tách từ
// student-application-stepper.tsx (không đổi UI).
export function StepperOverlays({
  busy,
  confirmImpact,
  draftSelections,
  invalidatesReview,
  isSubmitting,
  isWithdrawPending,
  onClosePreview,
  onCloseResubmitConfirm,
  onCloseWithdraw,
  onConfirmResubmit,
  onConfirmWithdraw,
  pdfPreviewFile,
  showWithdrawConfirm,
  submittedSelections,
}: StepperOverlaysProps) {
  const draftCodes = new Set(
    draftSelections.map(({ criterionCode }) => criterionCode.trim().toUpperCase()),
  );
  const submittedCodes = new Set(
    submittedSelections.map(({ criterionCode }) => criterionCode.trim().toUpperCase()),
  );
  const added = addedImpactLines(confirmImpact ?? []);
  const invalidated = invalidatedImpactLines(confirmImpact ?? []);
  const criterionGroups = [
    {
      label: 'Tiêu chí nộp lại',
      lines: [
        ...invalidated.filter((line) => draftCodes.has(line.criterionCode)),
        ...added.filter((line) => submittedCodes.has(line.criterionCode)),
      ],
    },
    {
      label: 'Tiêu chí nộp thêm',
      lines: added.filter((line) => !submittedCodes.has(line.criterionCode)),
    },
    {
      label: 'Tiêu chí không nộp lại',
      lines: (confirmImpact ?? []).filter(
        (line) => !draftCodes.has(line.criterionCode) && submittedCodes.has(line.criterionCode),
      ),
    },
  ].filter(({ lines }) => lines.length > 0);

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

      {confirmImpact && (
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
            {criterionGroups.length > 0 && (
              <div className="mt-3 max-h-56 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm">
                {criterionGroups.map(({ label, lines }) => {
                  const namesByCode = new Map(
                    lines.map(({ criterionCode, criterionName }) => [criterionCode, criterionName]),
                  );
                  return (
                    <div key={label} className="space-y-1 py-3">
                      <h4 className="text-xs font-semibold text-slate-600">
                        {label} ({namesByCode.size})
                      </h4>
                      <ul className="space-y-1 font-medium break-words text-slate-800">
                        {[...namesByCode].map(([code, name]) => (
                          <li key={code}>{name ?? 'Không rõ tên tiêu chí'}</li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={onCloseResubmitConfirm}
                className="cursor-pointer border-slate-300"
              >
                Hủy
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
                Nộp lại hồ sơ
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
