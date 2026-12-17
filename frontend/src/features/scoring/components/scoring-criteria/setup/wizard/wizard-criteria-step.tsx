'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, BookCopy, ClipboardList, Languages, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { EmptyState } from '@/components/ui/empty-state';
import { TableSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { deleteCriterion, saveCriterion } from '@/features/scoring/api/scoring.api';
import { CriterionErrorBoundary } from '@/features/scoring/components/scoring-criteria/criterion/criterion-error-boundary';
import { ScoringCriteriaTable } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criteria-table';
import { ScoringCriterionDetailDrawer } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-detail-drawer';
import { ScoringCriterionForm } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-form';
import { EnglishBenchmarkModal } from '@/features/scoring/components/scoring-criteria/dialogs/english-benchmark-modal';
import { ScoringCriteriaReuseView } from '@/features/scoring/components/scoring-criteria/views/scoring-criteria-reuse-view';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type {
  CriterionInput,
  EvaluationCriterion,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { openCriterionPreviewFromCriterion } from '@/features/scoring/utils/criterion-preview';
import { notification, notifyApiError } from '@/lib/notification';

export interface WizardCriteriaStepProps {
  criteria: EvaluationCriterion[];
  errorMessage?: string | null;
  formAssignedCodes: Set<string>;
  isLoading: boolean;
  isRetrying?: boolean;
  onFormTemplateCopied?: () => Promise<void> | void;
  onRetry?: () => void | Promise<void>;
  onSubViewOpenChange: (open: boolean) => void;
  ruleSet: ScoringRuleSet | null;
  ruleSetId: string;
  ruleSetName: string;
  versionId: string;
  versionNumber: number;
}

/** Step 2 of the RuleSet creation wizard: manage draft criteria, reuse, and preview. */
export function WizardCriteriaStep({
  criteria,
  errorMessage,
  formAssignedCodes,
  isLoading,
  isRetrying = false,
  onFormTemplateCopied,
  onRetry,
  onSubViewOpenChange,
  ruleSet,
  ruleSetId,
  ruleSetName,
  versionId,
  versionNumber,
}: WizardCriteriaStepProps) {
  const queryClient = useQueryClient();

  const [showReuseView, setShowReuseView] = useState(false);
  const [showCriterionForm, setShowCriterionForm] = useState(false);
  const [editingCriterion, setEditingCriterion] = useState<EvaluationCriterion | null>(null);
  const [detailingCriterion, setDetailingCriterion] = useState<EvaluationCriterion | null>(null);
  const [showEnglishBenchmarkModal, setShowEnglishBenchmarkModal] = useState(false);
  const [deleteCriterionId, setDeleteCriterionId] = useState<string | null>(null);

  const isSubViewOpen = showReuseView || showCriterionForm || Boolean(editingCriterion);

  useEffect(() => {
    onSubViewOpenChange(isSubViewOpen);
    return () => {
      onSubViewOpenChange(false);
    };
  }, [isSubViewOpen, onSubViewOpenChange]);

  const totalMaxScore = useMemo(() => {
    const sum = criteria.reduce((acc, item) => acc + item.maxScore * (item.weight ?? 1), 0);
    return Math.round(sum * 100) / 100;
  }, [criteria]);

  const saveMutation = useMutation({
    mutationFn: ({
      diff,
      id,
      input,
      isPartial,
    }: {
      diff?: Partial<CriterionInput>;
      id?: string;
      input: CriterionInput;
      isPartial?: boolean;
    }) => saveCriterion(versionId, input, id, { isPartial, diff }),
    onSuccess: (saved) => {
      queryClient.setQueryData<EvaluationCriterion[]>(
        scoringQueryKeys.criteria(versionId),
        (current = []) => [saved, ...current.filter((item) => item.id !== saved.id)],
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCriterion,
    onSuccess: (_, id) => {
      queryClient.setQueryData<EvaluationCriterion[]>(
        scoringQueryKeys.criteria(versionId),
        (current = []) => current.filter((item) => item.id !== id),
      );
    },
  });

  const isBusy = saveMutation.isPending || deleteMutation.isPending;

  async function invalidateCriterionQueries() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: scoringQueryKeys.criteria(versionId) }),
      queryClient.invalidateQueries({ queryKey: scoringQueryKeys.versions(ruleSetId) }),
    ]);
  }

  async function handleSaveCriterion(
    input: CriterionInput,
    id?: string,
    isPartial?: boolean,
    diff?: Partial<CriterionInput>,
  ) {
    const prevCriterion = id ? criteria.find((item) => item.id === id) : null;
    const prevKeys = (prevCriterion?.inputSchema ?? [])
      .map((field) => field.key)
      .sort()
      .join('|');
    const saved = await saveMutation.mutateAsync({ diff, id, input, isPartial });
    setEditingCriterion(null);
    setShowCriterionForm(false);
    notification.success(id ? 'Đã cập nhật tiêu chí.' : 'Đã thêm tiêu chí.');
    const nextKeys = (saved.inputSchema ?? [])
      .map((field) => field.key)
      .sort()
      .join('|');
    if (
      id &&
      prevCriterion &&
      formAssignedCodes.has(prevCriterion.code.toUpperCase()) &&
      prevKeys !== nextKeys
    ) {
      notification.info(
        'Trường dữ liệu của tiêu chí vừa thay đổi — hãy kiểm tra lại hiển thị trên mẫu đơn.',
      );
    }
    await invalidateCriterionQueries();
  }

  async function handleDeleteCriterion(
    id: string,
    { showErrorToast = true }: { showErrorToast?: boolean } = {},
  ) {
    const removedCriterion = criteria.find((item) => item.id === id);
    try {
      await deleteMutation.mutateAsync(id);
      notification.success('Đã xóa tiêu chí.');
      if (removedCriterion && formAssignedCodes.has(removedCriterion.code.toUpperCase())) {
        notification.warning(
          'Tiêu chí vừa xóa đang gắn trên mẫu đơn giấy. Vui lòng cập nhật lại mẫu đơn trước khi kích hoạt.',
        );
      }
      setDeleteCriterionId(null);
      setEditingCriterion(null);
      setShowCriterionForm(false);
      await invalidateCriterionQueries();
    } catch (cause) {
      if (showErrorToast) {
        notifyApiError(cause, {
          fallback: 'Không thể xóa tiêu chí. Vui lòng thử lại.',
          id: 'wizard-delete-criterion-error',
        });
      }
      throw cause;
    }
  }

  if (showReuseView && versionId) {
    return (
      <ScoringCriteriaReuseView
        embedded
        targetRuleSet={ruleSet}
        targetRuleSetId={ruleSetId}
        targetVersionId={versionId}
        onExit={() => setShowReuseView(false)}
        onCopied={async (formTemplateCopied) => {
          if (formTemplateCopied) {
            await onFormTemplateCopied?.();
          }
          setShowReuseView(false);
        }}
      />
    );
  }

  if (showCriterionForm || Boolean(editingCriterion)) {
    return (
      <CriterionErrorBoundary>
        <ScoringCriterionForm
          key={editingCriterion?.id ?? 'new'}
          criterion={editingCriterion}
          existingCriteria={criteria}
          ruleSetName={ruleSetName}
          versionNumber={versionNumber}
          onClose={() => {
            setEditingCriterion(null);
            setShowCriterionForm(false);
          }}
          onSave={handleSaveCriterion}
          onDelete={(criterionId) => handleDeleteCriterion(criterionId, { showErrorToast: false })}
        />
      </CriterionErrorBoundary>
    );
  }

  const pendingDeleteItem = deleteCriterionId
    ? criteria.find((item) => item.id === deleteCriterionId)
    : null;

  const renderCriteriaError = () => (
    <DismissibleNotice
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs text-rose-800 sm:flex-row sm:items-center sm:justify-between sm:text-sm dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle
          className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400"
          aria-hidden="true"
        />
        <div className="space-y-0.5">
          <p className="font-semibold">Không thể tải danh sách tiêu chí</p>
          <p className="opacity-90">{errorMessage}</p>
        </div>
      </div>
      {onRetry ? (
        <Button
          type="button"
          variant="drive-outline"
          shape="pill"
          size="pill-sm"
          disabled={isRetrying}
          onClick={() => void onRetry()}
          className="shrink-0 self-start sm:self-center"
        >
          <RefreshCw
            className={isRetrying ? 'size-3.5 animate-spin' : 'size-3.5'}
            aria-hidden="true"
          />
          <span>{isRetrying ? 'Đang thử lại...' : 'Thử lại'}</span>
        </Button>
      ) : null}
    </DismissibleNotice>
  );

  const renderCriteriaBody = () => {
    if (errorMessage && criteria.length === 0) {
      return renderCriteriaError();
    }
    if (isLoading) {
      return <TableSkeleton rows={4} label="Đang tải danh sách tiêu chí..." />;
    }
    if (criteria.length === 0) {
      return (
        <EmptyState
          variant="dashed"
          icon={<ClipboardList aria-hidden="true" />}
          title="Chưa có tiêu chí nào"
          description="Phiên bản nháp này hiện chưa có tiêu chí đánh giá. Bạn có thể thêm tiêu chí mới hoặc tham khảo, dùng lại từ Thư viện mẫu và các bộ tiêu chí công khai trong phạm vi của bạn."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                disabled={!versionId || isBusy}
                onClick={() => setShowReuseView(true)}
              >
                <BookCopy className="size-4" aria-hidden="true" />
                <span>Dùng lại</span>
              </Button>
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill-sm"
                disabled={!versionId || isBusy}
                onClick={() => {
                  setEditingCriterion(null);
                  setShowCriterionForm(true);
                }}
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>Thêm tiêu chí đầu tiên</span>
              </Button>
            </div>
          }
        />
      );
    }
    return (
      <div className="space-y-4">
        {errorMessage ? renderCriteriaError() : null}
        <section aria-label="Danh sách tiêu chí đánh giá">
          <ScoringCriteriaTable
            criteria={criteria}
            isBusy={isBusy}
            isEditable
            onDelete={(criterionId) => setDeleteCriterionId(criterionId)}
            onDetail={(criterion) => setDetailingCriterion(criterion)}
            onEdit={(criterion) => setEditingCriterion(criterion)}
            onPreview={(criterion) => openCriterionPreviewFromCriterion(criterion)}
          />
        </section>
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-4 sm:space-y-5">
      <header className="flex items-start justify-between gap-2.5 sm:items-center">
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-xl dark:text-neutral-100">
            Tiêu chí đánh giá
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
            {criteria.length} tiêu chí · Tổng điểm tối đa {totalMaxScore} điểm
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <SimpleTooltip content="Chuẩn tiếng Anh (CEFR)">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={() => setShowEnglishBenchmarkModal(true)}
              aria-label="Chuẩn tiếng Anh"
              title="Xem bảng quy chuẩn mức điểm tiếng Anh theo CEFR"
              className="size-9 px-0 sm:w-auto sm:px-4"
            >
              <Languages className="text-drive-blue size-4 dark:text-sky-300" aria-hidden="true" />
              <span className="hidden sm:inline">Chuẩn tiếng Anh</span>
            </Button>
          </SimpleTooltip>
          <SimpleTooltip content="Dùng lại tiêu chí">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              disabled={!versionId || isBusy}
              onClick={() => setShowReuseView(true)}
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
              disabled={!versionId || isBusy}
              onClick={() => {
                setEditingCriterion(null);
                setShowCriterionForm(true);
              }}
              aria-label="Thêm tiêu chí"
              title="Thêm tiêu chí mới"
              className="size-9 px-0 sm:w-auto sm:px-4"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Thêm tiêu chí</span>
            </Button>
          </SimpleTooltip>
        </div>
      </header>

      {renderCriteriaBody()}

      <EnglishBenchmarkModal
        isOpen={showEnglishBenchmarkModal}
        onClose={() => setShowEnglishBenchmarkModal(false)}
      />

      {detailingCriterion ? (
        <ScoringCriterionDetailDrawer
          criterion={detailingCriterion}
          isEditable
          onClose={() => setDetailingCriterion(null)}
          onEdit={(criterion) => {
            setDetailingCriterion(null);
            setEditingCriterion(criterion);
          }}
        />
      ) : null}

      <ConfirmationModal
        isOpen={Boolean(deleteCriterionId)}
        onClose={() => setDeleteCriterionId(null)}
        variant="danger"
        title="Xác nhận xóa tiêu chí"
        description={
          pendingDeleteItem
            ? `Xóa tiêu chí "${pendingDeleteItem.name}" và toàn bộ quy tắc đi kèm? Thao tác này không thể hoàn tác.`
            : 'Xóa tiêu chí này và toàn bộ quy tắc đi kèm? Thao tác này không thể hoàn tác.'
        }
        confirmText="Xóa tiêu chí"
        cancelText="Hủy bỏ"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteCriterionId) {
            void handleDeleteCriterion(deleteCriterionId).catch(() => undefined);
          }
        }}
      />
    </div>
  );
}
