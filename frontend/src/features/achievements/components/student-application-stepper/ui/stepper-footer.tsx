'use client';

import { ArrowLeft, ArrowRight, LoaderCircle, Save, Send, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { scrollToStepperTop } from '@/features/achievements/components/student-application-stepper/lib/stepper-constants';
import type { ApplicationStep } from '@/features/achievements/components/student-application-stepper/lib/stepper-types';

interface StepperFooterProps {
  busy: boolean;
  editingSubmitted: boolean;
  isSubmitting: boolean;
  isSupplementMode: boolean;
  isViewingSubmitted: boolean;
  lastSavedAt: string | null;
  onNext: () => void;
  onSave: () => void;
  onSelectStep: (step: ApplicationStep) => void;
  onSubmit: () => void;
  onWithdrawClick: () => void;
  readOnly: boolean;
  requiresCriteriaResubmission: boolean;
  savePending: boolean;
  step: ApplicationStep;
  submitDisabled: boolean;
  withdrawPending: boolean;
}

// Footer điều hướng stepper (Quay lại / Lưu nháp / Hủy / Tiếp tục / Nộp),
// tách từ student-application-stepper.tsx (không đổi UI).
export function StepperFooter({
  busy,
  editingSubmitted,
  isSubmitting,
  isSupplementMode,
  isViewingSubmitted,
  lastSavedAt,
  onNext,
  onSave,
  onSelectStep,
  onSubmit,
  onWithdrawClick,
  readOnly,
  requiresCriteriaResubmission,
  savePending,
  step,
  submitDisabled,
  withdrawPending,
}: StepperFooterProps) {
  if (isViewingSubmitted && !editingSubmitted) {
    return null;
  }
  if (readOnly && step >= 4) {
    return null;
  }
  return (
    <>
      {/* Desktop Footer (in-page) */}
      <footer className="border-line hidden items-center justify-between border-t pt-4 md:flex">
        {!readOnly && step > 1 ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onSelectStep((step - 1) as ApplicationStep);
              scrollToStepperTop();
            }}
            disabled={busy}
            className="border-slate-300"
          >
            <ArrowLeft className="mr-1.5 size-4" /> Quay lại
          </Button>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          {!readOnly && (
            <div className="flex items-center gap-2">
              {lastSavedAt && (
                <span className="text-xs text-slate-500 italic">
                  ✓ Đã lưu nháp lúc{' '}
                  {new Intl.DateTimeFormat('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    day: '2-digit',
                    month: '2-digit',
                  }).format(new Date(lastSavedAt))}
                </span>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={onSave}
                disabled={savePending || busy}
                className="cursor-pointer border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                {savePending ? (
                  <LoaderCircle className="mr-1.5 size-4 animate-spin text-slate-500" />
                ) : (
                  <Save className="mr-1.5 size-4 text-slate-500" />
                )}
                Lưu nháp
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onWithdrawClick}
                disabled={busy || withdrawPending}
                className="cursor-pointer border-rose-300 text-rose-600 hover:border-rose-400 hover:bg-rose-50 hover:text-rose-700"
              >
                {withdrawPending ? (
                  <LoaderCircle className="mr-1.5 size-4 animate-spin text-rose-500" />
                ) : (
                  <Trash2 className="mr-1.5 size-4 text-rose-500" />
                )}
                Hủy bản nháp
              </Button>
            </div>
          )}

          {step < 4 ? (
            <Button
              type="button"
              onClick={onNext}
              disabled={busy}
              className="bg-accent hover:bg-accent-strong text-white"
            >
              Tiếp tục <ArrowRight className="ml-1.5 size-4" />
            </Button>
          ) : !readOnly ? (
            <Button
              type="button"
              disabled={submitDisabled}
              onClick={onSubmit}
              className="bg-accent hover:bg-accent-strong text-white"
            >
              {isSubmitting ? (
                <LoaderCircle className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Send className="mr-1.5 size-4" />
              )}
              {editingSubmitted
                ? 'Nộp lại hồ sơ'
                : requiresCriteriaResubmission
                  ? 'Nộp lại hồ sơ theo tiêu chí mới'
                  : isSupplementMode
                    ? 'Nộp lại hồ sơ bổ sung'
                    : 'Nộp hồ sơ xét tuyển'}
            </Button>
          ) : null}
        </div>
      </footer>

      {/* Mobile Sticky Bottom Navigation */}
      <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur-xs md:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {!readOnly && step > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onSelectStep((step - 1) as ApplicationStep);
                  scrollToStepperTop();
                }}
                disabled={busy}
                className="h-9 border-slate-300 px-2.5 text-slate-700"
                title="Quay lại bước trước"
                aria-label="Quay lại"
              >
                <ArrowLeft className="size-4" />
              </Button>
            )}

            {!readOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onSave}
                disabled={savePending || busy}
                className="h-9 border-slate-300 px-2.5 text-slate-700"
                title="Lưu bản nháp"
                aria-label="Lưu bản nháp"
              >
                {savePending ? (
                  <LoaderCircle className="size-4 animate-spin text-slate-500" />
                ) : (
                  <Save className="size-4 text-slate-500" />
                )}
                <span>Lưu</span>
              </Button>
            )}
          </div>

          <div className="flex flex-1 justify-end">
            {step < 4 ? (
              <Button
                type="button"
                onClick={onNext}
                disabled={busy}
                className="bg-accent hover:bg-accent-strong h-9 px-4 text-xs font-semibold text-white shadow-xs"
              >
                Tiếp tục <ArrowRight className="ml-1 size-3.5" />
              </Button>
            ) : !readOnly ? (
              <Button
                type="button"
                disabled={submitDisabled}
                onClick={onSubmit}
                className="bg-accent hover:bg-accent-strong h-9 px-4 text-xs font-semibold text-white shadow-xs"
              >
                {isSubmitting ? (
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Send className="mr-1.5 size-3.5" />
                )}
                <span>
                  {editingSubmitted
                    ? 'Nộp lại'
                    : requiresCriteriaResubmission
                      ? 'Nộp lại'
                      : isSupplementMode
                        ? 'Bổ sung'
                        : 'Nộp hồ sơ'}
                </span>
              </Button>
            ) : null}
          </div>
        </div>
      </footer>
    </>
  );
}
