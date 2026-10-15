'use client';

import { FileText, GraduationCap, UploadCloud, X } from 'lucide-react';
import type { ChangeEvent } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudyPlanData } from '@/features/achievements/types/achievement.types';
import { PaperApplicationDialog } from '@/features/admission-cycles/components/paper-application-dialog';

interface CycleApplicationsModalsProps {
  bulkCount: number;
  confirmActionLabel: string;
  confirmNote: string;
  cycle: any;
  cycleId: string;
  detailCriteria: any[];
  isBulkConfirmOpen: boolean;
  isBulkConfirming: boolean;
  isConfirmingOutcome: boolean;
  isConfirmingReceipt: boolean;
  isPaperDialogOpen: boolean;
  isUploadingScan: boolean;
  onBulkConfirm: () => void;
  onCloseBulk: () => void;
  onCloseLetter: () => void;
  onCloseOutcome: () => void;
  onClosePaper: () => void;
  onClosePlan: () => void;
  onCloseReceipt: () => void;
  onConfirmNoteChange: (value: string) => void;
  onConfirmOutcome: () => void;
  onConfirmReceipt: () => void;
  onScanUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  outcomeApp: any;
  paperStudentCode: string;
  receiptApp: any;
  viewingLetterApp: {
    studentName: string;
    studentCode: string;
    applicationForm: any;
    submittedAt?: string | null;
    achievements: any[];
    selections: Record<string, string[]>;
    criteria: any[];
  } | null;
  viewingPlanApp: {
    studentName: string;
    studentCode: string;
    studyPlan: any;
    submittedAt?: string | null;
  } | null;
}

// Toàn bộ modal/dialog của màn hình, tách từ admission-cycle-applications-view.tsx.
export function CycleApplicationsModals({
  bulkCount,
  confirmActionLabel,
  confirmNote,
  cycle,
  cycleId,
  detailCriteria,
  isBulkConfirmOpen,
  isBulkConfirming,
  isConfirmingOutcome,
  isConfirmingReceipt,
  isPaperDialogOpen,
  isUploadingScan,
  onBulkConfirm,
  onCloseBulk,
  onCloseLetter,
  onCloseOutcome,
  onClosePaper,
  onClosePlan,
  onCloseReceipt,
  onConfirmNoteChange,
  onConfirmOutcome,
  onConfirmReceipt,
  onScanUpload,
  outcomeApp,
  paperStudentCode,
  receiptApp,
  viewingLetterApp,
  viewingPlanApp,
}: CycleApplicationsModalsProps) {
  return (
    <>
      {/* CONFIRM OUTCOME MODAL (xếp lớp / tiếp tục học / hoàn thành theo loại đợt) */}
      <ConfirmationModal
        isOpen={Boolean(outcomeApp)}
        onClose={onCloseOutcome}
        onConfirm={onConfirmOutcome}
        isLoading={isConfirmingOutcome}
        title={confirmActionLabel}
        description={`${confirmActionLabel} cho sinh viên ${outcomeApp?.studentName || ''} (MSSV: ${outcomeApp?.studentCode || ''})?`}
        confirmText="Xác nhận"
        cancelText="Hủy"
      />

      {/* BULK CONFIRM OUTCOME MODAL */}
      <ConfirmationModal
        isOpen={isBulkConfirmOpen}
        onClose={onCloseBulk}
        onConfirm={onBulkConfirm}
        isLoading={isBulkConfirming}
        title={confirmActionLabel}
        description={`Xác nhận ${bulkCount} hồ sơ Đạt?`}
        confirmText="Xác nhận"
        cancelText="Hủy"
      />

      {/* PAPER APPLICATION CREATION DIALOG */}
      <PaperApplicationDialog
        cycleId={cycleId}
        cycleName={cycle.name}
        isOpen={isPaperDialogOpen}
        initialStudentCode={paperStudentCode}
        onClose={onClosePaper}
      />

      {/* PAPER RECEIPT CONFIRMATION MODAL */}
      <ConfirmationModal
        isOpen={Boolean(receiptApp)}
        onClose={onCloseReceipt}
        onConfirm={onConfirmReceipt}
        isLoading={isConfirmingReceipt}
        title="Xác nhận tiếp nhận hồ sơ giấy"
        description={`Xác nhận đã nhận bản cứng đơn đăng ký xét tuyển từ sinh viên ${receiptApp?.studentId}.`}
        confirmText="Xác nhận tiếp nhận"
        cancelText="Hủy"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Tệp scan đơn đăng ký đã ký (tùy chọn)
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={onScanUpload}
                disabled={isUploadingScan}
                className="block w-full text-xs text-slate-500 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
              />
              {isUploadingScan && <UploadCloud className="text-accent size-4 animate-spin" />}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Ghi chú tiếp nhận</label>
            <textarea
              value={confirmNote}
              onChange={(e) => onConfirmNoteChange(e.target.value)}
              rows={2}
              placeholder="Ghi chú người nhận, tình trạng đơn..."
              className="focus:border-accent mt-1 w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-900 outline-none"
            />
          </div>
        </div>
      </ConfirmationModal>

      {/* MODAL RIÊNG: XEM ĐƠN XÉT TUYỂN (A4 LETTER) */}
      {viewingLetterApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <FileText className="text-accent size-4" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Đơn xin xét tuyển — {viewingLetterApp.studentName}
                  </h3>
                  <p className="text-[11px] text-slate-500">MSSV: {viewingLetterApp.studentCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseLetter}
                className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 scrollbar-thin overflow-y-auto bg-slate-100 p-4 sm:p-6">
              <div className="mx-auto max-w-[850px] rounded-xl bg-white p-6 shadow-md sm:p-8">
                <KstnApplicationLetterPreview
                  achievements={(viewingLetterApp.achievements as any) || []}
                  applicationForm={viewingLetterApp.applicationForm as any}
                  cycle={
                    {
                      ...cycle,
                      criteria: viewingLetterApp.criteria?.length
                        ? viewingLetterApp.criteria
                        : (cycle as any)?.criteria?.length
                          ? (cycle as any).criteria
                          : detailCriteria || [],
                    } as any
                  }
                  selections={viewingLetterApp.selections || {}}
                  submittedAt={viewingLetterApp.submittedAt}
                  readOnly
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

      {/* MODAL RIÊNG: XEM KẾ HOẠCH HỌC TẬP (A4 DOCUMENT) */}
      {viewingPlanApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="size-4 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Bản kế hoạch học tập — {viewingPlanApp.studentName}
                  </h3>
                  <p className="text-[11px] text-slate-500">MSSV: {viewingPlanApp.studentCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClosePlan}
                className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 scrollbar-thin overflow-y-auto bg-slate-100 p-4 sm:p-6">
              <div className="mx-auto max-w-[850px] rounded-xl bg-white p-6 shadow-md sm:p-8">
                <StudyPlanDocument
                  studyPlan={viewingPlanApp.studyPlan as unknown as StudyPlanData}
                  studentName={viewingPlanApp.studentName}
                  studentCode={viewingPlanApp.studentCode}
                  submittedAt={viewingPlanApp.submittedAt}
                  defaultProgramName={cycle?.name}
                  defaultAcademicYear={cycle?.academicYear}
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
