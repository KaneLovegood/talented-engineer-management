'use client';

import { BookCopy, ClipboardList, Info, Languages, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { TableSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { EvaluationCriterion, RuleSetVersion } from '@/features/scoring/types/scoring.types';
import { openCriterionPreviewFromCriterion } from '@/features/scoring/utils/criterion-preview';
import type { FormTemplateSyncStatus } from '@/features/scoring/utils/form-template-sync';

import { ScoringCriteriaTable } from '../../criterion/scoring-criteria-table';
import { FormTemplateSyncBanner } from '../../ui/form-template-sync-banner';

interface RuleSetDetailCriteriaSectionProps {
  criteria: EvaluationCriterion[];
  formSync: FormTemplateSyncStatus;
  isBusy: boolean;
  isEditable: boolean;
  isLoading: boolean;
  isPublishedAndEditable: boolean;
  onAddCriterion: () => void;
  onCommentCriterion?: (criterion: EvaluationCriterion) => void;
  onDeleteCriterion: (criterionId: string) => void;
  onDetailCriterion: (criterion: EvaluationCriterion) => void;
  onEditCriterion: (criterion: EvaluationCriterion) => void;
  onOpenEnglishBenchmark: () => void;
  onOpenFormSection: () => void;
  onOpenReuse: () => void;
  selectedVersion: RuleSetVersion | null;
}

/**
 * Section 2 (`2. Tiêu chí`) of RuleSet detail view, aligned with `WizardCriteriaStep`:
 * Silent Canvas header + stats + pill tool actions + `ScoringCriteriaTable`.
 */
export function RuleSetDetailCriteriaSection({
  criteria,
  formSync,
  isBusy,
  isEditable,
  isLoading,
  isPublishedAndEditable,
  onAddCriterion,
  onCommentCriterion,
  onDeleteCriterion,
  onDetailCriterion,
  onEditCriterion,
  onOpenEnglishBenchmark,
  onOpenFormSection,
  onOpenReuse,
  selectedVersion,
}: RuleSetDetailCriteriaSectionProps) {
  const [dismissedNoticeKey, setDismissedNoticeKey] = useState<string | null>(null);
  const directEditNoticeKey = selectedVersion?.id ?? 'direct-edit-notice';
  const showDirectEditNotice = isPublishedAndEditable && dismissedNoticeKey !== directEditNoticeKey;

  const totalMaxScore = useMemo(() => {
    const sum = criteria.reduce((acc, item) => acc + item.maxScore * (item.weight ?? 1), 0);
    return Math.round(sum * 100) / 100;
  }, [criteria]);

  let versionEditHint = 'Đang chỉnh sửa';
  if (isPublishedAndEditable) {
    versionEditHint = 'Chỉnh sửa trực tiếp bản công bố';
  } else if (selectedVersion?.status === 'PUBLISHED') {
    versionEditHint = 'Phiên bản bất biến';
  } else if (selectedVersion?.status === 'ARCHIVED') {
    versionEditHint = 'Đã lưu trữ';
  } else if (!isEditable) {
    versionEditHint = 'Chế độ chỉ xem';
  }

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-4 sm:space-y-5">
      <header className="flex items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <h2
            id="criteria-title"
            className="text-base font-bold tracking-tight text-slate-900 sm:text-xl dark:text-neutral-100"
          >
            Tiêu chí đánh giá
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
            <span className="whitespace-nowrap">{criteria.length} tiêu chí</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap sm:hidden">Tối đa {totalMaxScore}đ</span>
            <span className="hidden whitespace-nowrap sm:inline">
              Tổng điểm tối đa {totalMaxScore} điểm
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{versionEditHint}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <SimpleTooltip content="Chuẩn tiếng Anh (CEFR)">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={onOpenEnglishBenchmark}
              aria-label="Chuẩn tiếng Anh"
              title="Xem bảng quy chuẩn mức điểm tiếng Anh theo CEFR"
              className="size-9 px-0 sm:w-auto sm:px-4"
            >
              <Languages className="text-drive-blue size-4 dark:text-sky-300" aria-hidden="true" />
              <span className="hidden sm:inline">Chuẩn tiếng Anh</span>
            </Button>
          </SimpleTooltip>

          {isEditable ? (
            <>
              <SimpleTooltip content="Dùng lại tiêu chí">
                <Button
                  type="button"
                  variant="drive-outline"
                  shape="pill"
                  size="pill-sm"
                  disabled={isBusy}
                  onClick={onOpenReuse}
                  aria-label="Dùng lại tiêu chí"
                  title="Tham khảo từ Thư viện mẫu hoặc các bộ tiêu chí khác"
                  className="size-9 px-0 sm:w-auto sm:px-4"
                >
                  <BookCopy className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Dùng lại</span>
                </Button>
              </SimpleTooltip>

              <SimpleTooltip content="Thêm tiêu chí">
                <Button
                  type="button"
                  variant="drive-tonal"
                  shape="pill"
                  size="pill-sm"
                  disabled={isBusy}
                  onClick={onAddCriterion}
                  aria-label="Thêm tiêu chí"
                  title="Thêm tiêu chí mới"
                  className="size-9 px-0 sm:w-auto sm:px-4"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Thêm tiêu chí</span>
                </Button>
              </SimpleTooltip>
            </>
          ) : null}
        </div>
      </header>

      {showDirectEditNotice ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/75 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-100">
          <Info
            className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1 leading-relaxed">
            Bộ tiêu chí chưa được gắn cho chương trình hay đợt xét tuyển nào, nên mọi thay đổi có
            hiệu lực ngay mà không cần tạo phiên bản mới.
          </p>
          <button
            type="button"
            onClick={() => setDismissedNoticeKey(directEditNoticeKey)}
            aria-label="Đóng thông báo"
            title="Đóng thông báo"
            className="-mt-0.5 -mr-1.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-amber-700/80 transition-colors hover:bg-amber-200/60 hover:text-amber-950 focus-visible:ring-2 focus-visible:ring-amber-500/40 focus-visible:outline-none dark:text-amber-300/80 dark:hover:bg-amber-800/50 dark:hover:text-amber-50"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {isEditable && formSync.severity !== 'ok' ? (
        <FormTemplateSyncBanner status={formSync} onOpenDesigner={onOpenFormSection} />
      ) : null}

      {isLoading ? (
        <TableSkeleton rows={4} label="Đang tải danh sách tiêu chí..." />
      ) : criteria.length === 0 ? (
        <EmptyState
          variant="dashed"
          icon={<ClipboardList aria-hidden="true" />}
          title="Chưa có tiêu chí nào"
          description={
            isEditable
              ? 'Phiên bản này hiện chưa có tiêu chí đánh giá. Bạn có thể thêm tiêu chí mới hoặc tham khảo, dùng lại từ Thư viện mẫu và các bộ tiêu chí khác.'
              : 'Phiên bản này hiện không có tiêu chí đánh giá nào.'
          }
          action={
            isEditable ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="drive-outline"
                  shape="pill"
                  size="pill-sm"
                  disabled={isBusy}
                  onClick={onOpenReuse}
                >
                  <BookCopy className="size-4" aria-hidden="true" />
                  <span>Dùng lại</span>
                </Button>
                <Button
                  type="button"
                  variant="drive-primary"
                  shape="pill"
                  size="pill-sm"
                  disabled={isBusy}
                  onClick={onAddCriterion}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span>Thêm tiêu chí đầu tiên</span>
                </Button>
              </div>
            ) : undefined
          }
        />
      ) : (
        <section aria-labelledby="criteria-title">
          <ScoringCriteriaTable
            criteria={criteria}
            isBusy={isBusy}
            isEditable={isEditable}
            onDelete={isEditable ? onDeleteCriterion : undefined}
            onEdit={onEditCriterion}
            onPreview={(criterion) => openCriterionPreviewFromCriterion(criterion)}
            onDetail={onDetailCriterion}
            onComment={onCommentCriterion}
          />
        </section>
      )}
    </div>
  );
}
