'use client';

import { AlertTriangle, Check, CheckCircle2, Info, LoaderCircle, XCircle } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { cn } from '@/lib/utils';

type DecisionMode = 'APPROVED' | 'NOT_PASS' | null;

interface DecisionPanelProps {
  allCriteriaReviewed?: boolean;
  comment: string;
  currentReviewStatus?: string | null;
  decisionBusy: string | null;
  hasNextCriterion?: boolean;
  initialMode?: DecisionMode;
  initialRequireResubmit?: boolean;
  isDecisionDisabled: boolean;
  isLastPendingCriterion?: boolean;
  onAdvanceToNext?: () => void;
  onCommentChange: (value: string) => void;
  onCompleteAllCriteria?: () => void;
  onConfirmAccept: (saveAndNext?: boolean) => Promise<boolean> | void;
  onConfirmNotPass: (requireResubmit: boolean, saveAndNext?: boolean) => Promise<boolean> | void;
  savedComment?: string;
}

function resolveInitialMode(status?: string | null): DecisionMode {
  if (status === 'APPROVED') {
    return 'APPROVED';
  }
  if (status === 'NEEDS_SUPPLEMENT' || status === 'REJECTED') {
    return 'NOT_PASS';
  }
  return null;
}

/** Khối chấm điểm đơn giản 2 trạng thái (Đạt / Không đạt) đặt dưới biểu mẫu Google Form. */
export function DecisionPanel({
  allCriteriaReviewed = false,
  comment,
  currentReviewStatus,
  decisionBusy,
  hasNextCriterion = false,
  initialMode,
  initialRequireResubmit,
  isDecisionDisabled,
  isLastPendingCriterion = false,
  onAdvanceToNext,
  onCommentChange,
  onCompleteAllCriteria,
  onConfirmAccept,
  onConfirmNotPass,
  savedComment,
}: DecisionPanelProps) {
  const savedMode = initialMode ?? resolveInitialMode(currentReviewStatus);
  const savedRequireResubmit = initialRequireResubmit ?? currentReviewStatus !== 'REJECTED';
  const [initialCommentSnapshot] = useState(() => savedComment ?? comment);
  const [mode, setMode] = useState<DecisionMode>(() => savedMode);
  const [requireResubmit, setRequireResubmit] = useState<boolean>(() => savedRequireResubmit);

  const baselineComment = savedComment ?? initialCommentSnapshot;
  const hasUnsavedChanges =
    mode !== savedMode ||
    comment.trim() !== baselineComment.trim() ||
    (mode === 'NOT_PASS' && requireResubmit !== savedRequireResubmit);

  const isBusy = decisionBusy !== null;
  const mustSaveCurrent = savedMode === null || hasUnsavedChanges;
  const isSaveDisabled =
    isDecisionDisabled || isBusy || mode === null || (mode === 'NOT_PASS' && !comment.trim());
  const showDoneAction =
    (allCriteriaReviewed || isLastPendingCriterion) && Boolean(onCompleteAllCriteria);
  const canSkipSaveAndAdvance =
    !hasUnsavedChanges && savedMode !== null && hasNextCriterion && Boolean(onAdvanceToNext);
  const isNextDisabled = isDecisionDisabled || isBusy || (!canSkipSaveAndAdvance && isSaveDisabled);
  const isDoneDisabled = isDecisionDisabled || isBusy || (mustSaveCurrent && isSaveDisabled);

  const handleSelectMode = (nextMode: Exclude<DecisionMode, null>) => {
    if (mode !== nextMode) {
      if (nextMode === 'NOT_PASS') {
        setRequireResubmit(currentReviewStatus !== 'REJECTED');
        if (mode === 'APPROVED' || currentReviewStatus === 'APPROVED') {
          onCommentChange('');
        }
      } else if (
        mode === 'NOT_PASS' ||
        currentReviewStatus === 'NEEDS_SUPPLEMENT' ||
        currentReviewStatus === 'REJECTED'
      ) {
        onCommentChange('');
      }
    }
    setMode(nextMode);
  };

  const handleSave = (saveAndNext = false) => {
    if (mode === 'APPROVED') {
      return onConfirmAccept(saveAndNext);
    }
    if (mode === 'NOT_PASS') {
      return onConfirmNotPass(requireResubmit, saveAndNext);
    }
    return false;
  };

  const handleNextAction = () => {
    if (canSkipSaveAndAdvance) {
      onAdvanceToNext?.();
      return;
    }
    void handleSave(true);
  };

  const handleCompleteAction = async () => {
    if (!mustSaveCurrent) {
      onCompleteAllCriteria?.();
      return;
    }
    const result = await handleSave(false);
    if (result !== false) {
      onCompleteAllCriteria?.();
    }
  };

  return (
    <section
      aria-label="Chấm điểm tiêu chí"
      className="rounded-xl border border-[#c6dafc] bg-white p-5 shadow-xs sm:px-6 sm:py-5 dark:border-blue-900/60 dark:bg-neutral-900"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
            Kết quả thẩm định
          </h2>
          {isDecisionDisabled && !isBusy && (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
              <Info className="size-3.5" aria-hidden="true" />
              <span>Hồ sơ không ở trạng thái chờ duyệt</span>
            </span>
          )}
        </div>

        {/* Hai trạng thái chấm dưới dạng segmented control */}
        <div
          role="group"
          aria-label="Chọn kết quả thẩm định"
          className="border-line/70 bg-drive-surface flex w-full items-center gap-1 rounded-full border p-1"
        >
          <button
            type="button"
            disabled={isDecisionDisabled || isBusy}
            aria-pressed={mode === 'APPROVED'}
            onClick={() => handleSelectMode('APPROVED')}
            className={cn(
              'flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm',
              mode === 'APPROVED'
                ? 'bg-emerald-50 text-emerald-800 shadow-2xs dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
            )}
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <span>Đạt</span>
          </button>

          <span aria-hidden="true" className="bg-line h-5 w-px shrink-0" />

          <button
            type="button"
            disabled={isDecisionDisabled || isBusy}
            aria-pressed={mode === 'NOT_PASS'}
            onClick={() => handleSelectMode('NOT_PASS')}
            className={cn(
              'flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm',
              mode === 'NOT_PASS'
                ? 'bg-rose-50 text-rose-800 shadow-2xs dark:bg-rose-950/60 dark:text-rose-200'
                : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
            )}
          >
            <XCircle className="size-4" aria-hidden="true" />
            <span>Không đạt</span>
          </button>
        </div>

        {mode === 'APPROVED' && (
          <div className="space-y-1.5 pt-1">
            <label
              htmlFor="criterion-pass-note"
              className="block text-xs font-semibold text-slate-600 dark:text-neutral-300"
            >
              Ghi chú (không bắt buộc)
            </label>
            <input
              id="criterion-pass-note"
              type="text"
              value={comment}
              disabled={isDecisionDisabled || isBusy}
              onChange={(e) => onCommentChange(e.target.value)}
              placeholder="Nhập ghi chú ngắn nếu cần..."
              className="focus:border-drive-blue focus:ring-drive-blue/15 h-10 w-full rounded-xl border border-slate-200/90 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none disabled:opacity-60 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
            />
          </div>
        )}

        {mode === 'NOT_PASS' && (
          <div className="space-y-3 border-t border-slate-200/70 pt-3.5 dark:border-neutral-800">
            <label className="flex cursor-pointer items-start gap-2.5 text-sm font-semibold text-slate-800 select-none dark:text-neutral-100">
              <input
                type="checkbox"
                checked={requireResubmit}
                disabled={isDecisionDisabled || isBusy}
                onChange={(e) => setRequireResubmit(e.target.checked)}
                className="accent-drive-blue mt-0.5 size-4 shrink-0 cursor-pointer rounded"
              />
              <span>Yêu cầu sinh viên nộp lại minh chứng</span>
            </label>

            {!requireResubmit && (
              <DismissibleNotice
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200/90 bg-rose-50/90 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
              >
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <span>Sinh viên sẽ không thể nộp lại minh chứng cho tiêu chí này.</span>
              </DismissibleNotice>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="criterion-fail-reason"
                className="block text-xs font-semibold text-slate-700 sm:text-sm dark:text-neutral-200"
              >
                Lý do gửi sinh viên <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="criterion-fail-reason"
                required
                value={comment}
                disabled={isDecisionDisabled || isBusy}
                onChange={(e) => onCommentChange(e.target.value)}
                rows={3}
                placeholder="Nêu rõ lý do để sinh viên biết cần chỉnh sửa hoặc vì sao không đạt..."
                className="focus:border-drive-blue focus:ring-drive-blue/15 w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none disabled:opacity-60 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              />
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-slate-200/70 pt-3.5 sm:flex-row sm:items-center sm:justify-end dark:border-neutral-800">
          {showDoneAction ? (
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              disabled={isDoneDisabled}
              onClick={() => void handleCompleteAction()}
              className="h-10 w-full px-5 sm:w-auto"
            >
              {isBusy ? (
                <LoaderCircle className="mr-1.5 size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="mr-1.5 size-4" aria-hidden="true" />
              )}
              Xong
            </Button>
          ) : (
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              disabled={isNextDisabled}
              onClick={handleNextAction}
              className="h-10 w-full px-5 sm:w-auto"
            >
              {isBusy && <LoaderCircle className="mr-1.5 size-4 animate-spin" aria-hidden="true" />}
              Lưu &amp; Tiếp theo
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
