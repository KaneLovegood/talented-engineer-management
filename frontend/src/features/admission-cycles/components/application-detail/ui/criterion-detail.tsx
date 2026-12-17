'use client';

import { Download, Eye, FileText, LoaderCircle, Pencil } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  reviewStatusClass,
  reviewStatusDotClass,
  reviewStatusNames,
} from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import { CriterionSubmittedAnswers } from '@/features/admission-cycles/components/application-detail/ui/criterion-submitted-answers';
import { cn } from '@/lib/utils';

interface CriterionDetailProps {
  activeScore?: number;
  autoScore?: number;
  canEditScore?: boolean;
  evidenceFiles: any[];
  formAttributes: Record<string, unknown>;
  isAutoScored?: boolean;
  isLoadingFileId: string | null;
  isResubmitted?: boolean;
  isSavingScore?: boolean;
  maxScore?: number;
  onDownloadFile: (file: { fileId: string; originalName: string }) => void;
  onDraftScoreChange?: (score: number | null) => void;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
  onRestoreAutoScore?: () => Promise<void> | void;
  onSaveManualScore?: (score: number) => Promise<void> | void;
  reviewStatus?: string | null;
  selectedCriterion: any;
  selectedSnap: any;
}

/** Biểu mẫu tiêu chí đã nộp của sinh viên theo chuẩn Google Forms (toàn màn hình). */
export function CriterionDetail({
  activeScore,
  autoScore,
  canEditScore = false,
  evidenceFiles,
  formAttributes,
  isAutoScored = true,
  isLoadingFileId,
  isResubmitted = false,
  isSavingScore = false,
  maxScore,
  onDownloadFile,
  onDraftScoreChange,
  onPreviewFile,
  onRestoreAutoScore,
  onSaveManualScore,
  reviewStatus,
  selectedCriterion,
  selectedSnap,
}: CriterionDetailProps) {
  const displayAutoScore = Number(autoScore ?? 0);
  const displayMaxScore = Number(maxScore ?? selectedCriterion?.maxScore ?? 10);
  const currentActiveScore = Number(
    isAutoScored === false ? (activeScore ?? displayAutoScore) : displayAutoScore,
  );
  const [isEditingScore, setIsEditingScore] = useState(false);
  const [draftScore, setDraftScore] = useState<number>(currentActiveScore);
  const criterionTitle = selectedCriterion?.name || selectedSnap?.title || 'Chi tiết tiêu chí';
  const snapTitle = selectedSnap?.title || selectedSnap?.name || '';
  const showDistinctSnapTitle = Boolean(snapTitle && snapTitle !== criterionTitle);
  const hasBadges = Boolean(selectedCriterion?.isMandatory || reviewStatus || isResubmitted);

  const toggleScoreEditor = () => {
    const nextEditing = !isEditingScore;
    setDraftScore(currentActiveScore);
    setIsEditingScore(nextEditing);
    onDraftScoreChange?.(nextEditing ? currentActiveScore : null);
  };

  return (
    <div id="criterion-detail" className="scroll-mt-20 space-y-3">
      {/* Thẻ tiêu đề biểu mẫu kiểu Google Forms */}
      <section
        aria-label={`Chi tiết tiêu chí ${criterionTitle}`}
        className="overflow-hidden rounded-xl border border-[#dadce0] bg-white shadow-2xs dark:border-neutral-800 dark:bg-neutral-900"
      >
        <div className="bg-drive-blue h-2.5 w-full" aria-hidden="true" />

        <div className="p-4 sm:px-6 sm:py-5">
          <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              {hasBadges && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedCriterion?.isMandatory && (
                    <span className="inline-flex shrink-0 items-center rounded-full border border-rose-200/90 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-rose-700 sm:px-2.5 sm:text-xs dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                      Bắt buộc
                    </span>
                  )}

                  {reviewStatus ? (
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap sm:px-2.5 sm:text-xs',
                        reviewStatusClass(reviewStatus),
                      )}
                    >
                      <span
                        className={cn(
                          'size-1.5 shrink-0 rounded-full',
                          reviewStatusDotClass(reviewStatus),
                        )}
                        aria-hidden="true"
                      />
                      <span>{reviewStatusNames[reviewStatus] || reviewStatus}</span>
                    </span>
                  ) : null}

                  {isResubmitted && (
                    <span className="inline-flex shrink-0 items-center rounded-full border border-amber-200/90 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-amber-800 sm:px-2.5 sm:text-xs dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
                      Nộp lại
                    </span>
                  )}
                </div>
              )}

              <h1 className="text-base leading-snug font-bold [overflow-wrap:anywhere] text-slate-900 sm:text-xl dark:text-neutral-100">
                {criterionTitle}
              </h1>

              {showDistinctSnapTitle && (
                <p className="text-xs font-medium [overflow-wrap:anywhere] text-slate-500 dark:text-neutral-400">
                  {snapTitle}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 sm:shrink-0 sm:flex-col sm:items-end sm:justify-start sm:gap-1.5 sm:border-t-0 sm:pt-0 dark:border-neutral-800">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:flex-col sm:items-end sm:gap-1.5">
                {isAutoScored === false ? (
                  <>
                    <div className="border-accent/25 bg-accent/8 inline-flex items-baseline gap-1.5 rounded-xl border px-3 py-1.5 tabular-nums sm:flex-col sm:items-end sm:gap-0.5 sm:px-3.5 sm:py-2">
                      <span className="text-accent text-[11px] font-semibold whitespace-nowrap">
                        Chấm tay
                      </span>{' '}
                      <span className="text-accent text-lg leading-none font-bold tracking-tight sm:text-xl">
                        {currentActiveScore.toFixed(2)}đ
                      </span>
                    </div>
                    <span className="text-fg-muted inline-flex items-baseline gap-1 text-[11px] font-semibold whitespace-nowrap tabular-nums">
                      Hệ thống chấm{' '}
                      <strong className="font-bold text-slate-600 dark:text-neutral-300">
                        {displayAutoScore.toFixed(2)}đ
                      </strong>
                    </span>
                  </>
                ) : (
                  <div className="bg-drive-bg inline-flex items-baseline gap-1.5 rounded-xl px-3 py-1.5 tabular-nums sm:flex-col sm:items-end sm:gap-0.5 sm:px-3.5 sm:py-2 dark:bg-neutral-800">
                    <span className="text-[11px] font-semibold whitespace-nowrap text-slate-500 dark:text-neutral-400">
                      Hệ thống chấm
                    </span>{' '}
                    <span className="text-drive-blue text-lg leading-none font-bold tracking-tight sm:text-xl dark:text-blue-300">
                      {displayAutoScore.toFixed(2)}đ
                    </span>
                  </div>
                )}
              </div>

              {canEditScore && onSaveManualScore && (
                <button
                  type="button"
                  onClick={toggleScoreEditor}
                  className="text-drive-blue hover:bg-drive-blue-container/40 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:py-1 dark:text-blue-300"
                >
                  <Pencil className="size-3" aria-hidden="true" />
                  <span>{isEditingScore ? 'Đóng chấm tay' : 'Chấm tay'}</span>
                </button>
              )}
            </div>
          </div>

          {canEditScore && isEditingScore && onSaveManualScore && (
            <div className="mt-3.5 flex flex-col gap-3 border-t border-slate-200/70 pt-3.5 sm:mt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-neutral-800">
              <div className="flex flex-wrap items-center gap-2 tabular-nums">
                <label
                  htmlFor="criterion-manual-score"
                  className="text-xs font-semibold text-slate-600 dark:text-neutral-300"
                >
                  Điểm chấm:
                </label>
                <input
                  id="criterion-manual-score"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={displayMaxScore}
                  step={0.01}
                  value={draftScore}
                  disabled={isSavingScore}
                  onChange={(e) => {
                    const nextScore = Math.min(
                      displayMaxScore,
                      Math.max(0, Number(e.target.value) || 0),
                    );
                    setDraftScore(nextScore);
                    onDraftScoreChange?.(nextScore);
                  }}
                  className="focus:border-drive-blue focus:ring-drive-blue/15 h-9 w-24 rounded-lg border border-slate-300 bg-white px-2.5 text-center text-base font-bold text-slate-900 focus:ring-2 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                />
                <span className="text-xs text-slate-500 dark:text-neutral-400">
                  đ (Hệ thống chấm: {displayAutoScore.toFixed(2)}đ)
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {isAutoScored === false && onRestoreAutoScore && (
                  <Button
                    type="button"
                    variant="drive-outline"
                    shape="pill"
                    size="pill-sm"
                    disabled={isSavingScore}
                    onClick={async () => {
                      try {
                        await onRestoreAutoScore();
                        onDraftScoreChange?.(null);
                        setIsEditingScore(false);
                      } catch {
                        // Error toast handled by mutation handler
                      }
                    }}
                  >
                    Khôi phục mặc định
                  </Button>
                )}
                <Button
                  type="button"
                  variant="drive-primary"
                  shape="pill"
                  size="pill-sm"
                  disabled={isSavingScore}
                  onClick={async () => {
                    try {
                      await onSaveManualScore(draftScore);
                      onDraftScoreChange?.(null);
                      setIsEditingScore(false);
                    } catch {
                      // Error toast handled by mutation handler
                    }
                  }}
                >
                  {isSavingScore ? 'Đang lưu...' : 'Lưu điểm'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Thẻ câu hỏi biểu mẫu đã nộp */}
      <CriterionSubmittedAnswers
        fields={selectedCriterion?.inputSchema ?? []}
        formAttributes={formAttributes}
        layout={selectedCriterion?.formLayout}
        scoringConfig={selectedCriterion?.scoring}
      />

      {/* Thẻ tệp minh chứng đính kèm */}
      <section
        aria-label="Minh chứng đính kèm"
        className="rounded-xl border border-[#dadce0] bg-white px-4 py-4 shadow-2xs sm:px-6 sm:py-5 dark:border-neutral-800 dark:bg-neutral-900"
      >
        <h3 className="text-sm font-medium text-slate-800 dark:text-neutral-200">
          Minh chứng đính kèm ({evidenceFiles.length})
        </h3>

        {evidenceFiles.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400 italic dark:text-neutral-500">
            Không có tệp minh chứng đính kèm.
          </p>
        ) : (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {evidenceFiles.map((file: any) => {
              const fileId = file.fileId || file.id;
              const fileName = file.originalName || file.name || 'Minh chứng đính kèm';
              if (!fileId) {
                return null;
              }
              const isPreviewLoading = isLoadingFileId === fileId;
              return (
                <div
                  key={fileId}
                  className="bg-drive-bg flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-3 py-2 text-xs transition-colors hover:bg-slate-100/70 dark:border-neutral-800 dark:bg-neutral-800/60 dark:hover:bg-neutral-800"
                >
                  <button
                    type="button"
                    disabled={isPreviewLoading}
                    onClick={() => void onPreviewFile({ fileId, originalName: fileName })}
                    title={`Xem trực tiếp tệp ${fileName}`}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-1 text-left disabled:opacity-50"
                  >
                    <FileText
                      className="text-drive-blue size-4 shrink-0 dark:text-blue-300"
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-slate-800 dark:text-neutral-100">
                      {fileName}
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={isPreviewLoading}
                      onClick={() => void onPreviewFile({ fileId, originalName: fileName })}
                      className="text-drive-blue hover:bg-drive-blue-container/60 grid size-9 cursor-pointer place-items-center rounded-full border border-slate-200/90 bg-white transition-colors disabled:opacity-50 sm:size-8 dark:border-neutral-700 dark:bg-neutral-900 dark:text-blue-300"
                      title="Xem trực tiếp tệp"
                      aria-label={`Xem trực tiếp tệp ${fileName}`}
                    >
                      {isPreviewLoading ? (
                        <LoaderCircle className="size-4 animate-spin sm:size-3.5" />
                      ) : (
                        <Eye className="size-4 sm:size-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDownloadFile({ fileId, originalName: fileName })}
                      className="grid size-9 cursor-pointer place-items-center rounded-full border border-slate-200/90 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:size-8 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      title="Tải về"
                      aria-label={`Tải tệp ${fileName} về`}
                    >
                      <Download className="size-4 sm:size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
