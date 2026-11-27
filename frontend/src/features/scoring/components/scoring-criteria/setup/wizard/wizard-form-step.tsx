'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Info, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import {
  ApplicationFormCanvas,
  type ApplicationFormCanvasHost,
  type CanvasActionRequest,
} from '@/features/scoring/components/scoring-criteria/application-form-canvas';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { TemplateFormImportModal } from '@/features/scoring/components/scoring-criteria/dialogs/template-form-import-modal';
import { FormTemplateSyncBanner } from '@/features/scoring/components/scoring-criteria/ui/form-template-sync-banner';
import type {
  CreateRuleSetInput,
  EvaluationCriterion,
  RuleSetFormTemplateResponse,
} from '@/features/scoring/types/scoring.types';
import {
  type FormTemplateSyncStatus,
  pruneStaleHiddenFieldLabels,
} from '@/features/scoring/utils/form-template-sync';
import { notification } from '@/lib/notification';

export interface WizardFormStepProps {
  criteria: EvaluationCriterion[];
  criteriaError?: unknown;
  formResetNonce?: number;
  formSync: FormTemplateSyncStatus;
  formTemplateQuery: UseQueryResult<RuleSetFormTemplateResponse>;
  isActivating: boolean;
  isFormHydrated: boolean;
  isRetryingCriteria?: boolean;
  isRetryingFormTemplate?: boolean;
  liveBlocks: CanvasDocumentBlock[] | null;
  onBlocksChange: (blocks: CanvasDocumentBlock[]) => void;
  onRequestActivate: () => void | Promise<void>;
  onRetryCriteria?: () => void | Promise<void>;
  onRetryFormTemplate?: () => void | Promise<void>;
  onSaveBlocksNow: (blocks: CanvasDocumentBlock[]) => Promise<RuleSetFormTemplateResponse>;
  templateKind: NonNullable<CreateRuleSetInput['templateKind']>;
  versionId: string;
}

/** Step 3 of the RuleSet creation wizard: design & map the optional/required form template. */
export function WizardFormStep({
  criteria,
  criteriaError,
  formResetNonce = 0,
  formSync,
  formTemplateQuery,
  isActivating,
  isFormHydrated,
  isRetryingCriteria = false,
  isRetryingFormTemplate = false,
  liveBlocks,
  onBlocksChange,
  onRequestActivate,
  onRetryCriteria,
  onRetryFormTemplate,
  onSaveBlocksNow,
  templateKind,
  versionId,
}: WizardFormStepProps) {
  const [importedState, setImportedState] = useState<{
    blocks: CanvasDocumentBlock[];
    resetNonce: number;
  } | null>(null);
  const [canvasRevision, setCanvasRevision] = useState(0);
  const [showImportModal, setShowImportModal] = useState(false);
  const [canvasActionRequest, setCanvasActionRequest] = useState<CanvasActionRequest | null>(null);

  const importedBlocks = importedState?.resetNonce === formResetNonce ? importedState.blocks : null;
  const savedTemplate = formTemplateQuery.data?.applicationFormTemplate ?? null;
  const resolvedFormError = formTemplateQuery.error;
  const hasLoadError = Boolean(resolvedFormError || criteriaError);

  const assignableCriteria = useMemo<AssignableCriterionOption[]>(
    () =>
      criteria.map((item) => ({
        code: item.code,
        inputSchema: item.inputSchema ?? [],
        maxScore: item.maxScore,
        name: item.name,
      })),
    [criteria],
  );

  const initialBlocks = importedBlocks ?? liveBlocks ?? savedTemplate?.blocks ?? null;
  const isOptionalFormKind = templateKind === 'PROMOTION' || templateKind === 'COMPLETION';
  const canQuickActivate =
    !hasLoadError && !isActivating && criteria.length > 0 && formSync.orphanedCodes.length === 0;

  const handleCanvasBlocksChange = (blocks: CanvasDocumentBlock[]) => {
    if (importedBlocks && blocks !== importedBlocks) {
      setImportedState(null);
    }
    onBlocksChange(blocks);
  };

  const host: ApplicationFormCanvasHost = {
    criteria: assignableCriteria,
    editable: true,
    fullscreenTitle: 'Xem trước mẫu đơn đi kèm',
    importTemplateDisabled: hasLoadError || !versionId || !isFormHydrated,
    initialBlocks,
    onBlocksChange: handleCanvasBlocksChange,
    onOpenImportTemplate: () => setShowImportModal(true),
    onSave: (blocks) => onSaveBlocksNow(pruneStaleHiddenFieldLabels(blocks, assignableCriteria)),
    onSaved: () => {
      setImportedState(null);
      notification.success('Đã lưu bố cục mẫu đơn.');
    },
    readOnlyHint: '',
  };

  const renderCanvasContent = () => {
    if (resolvedFormError || criteriaError) {
      const messages = [
        resolvedFormError
          ? `Không thể tải mẫu đơn: ${scoringErrorMessage(resolvedFormError)}`
          : null,
        criteriaError
          ? `Không thể tải danh sách tiêu chí để đồng bộ mẫu đơn: ${scoringErrorMessage(criteriaError)}`
          : null,
      ].filter((msg): msg is string => Boolean(msg));
      const isRetrying = Boolean(isRetryingFormTemplate || isRetryingCriteria);

      return (
        <div
          role="alert"
          className="border-danger/30 bg-danger-soft text-danger flex flex-col gap-3 rounded-xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">Không thể hiển thị trình thiết kế mẫu đơn</p>
              {messages.map((msg) => (
                <p key={msg} className="text-xs opacity-90 sm:text-sm">
                  {msg}
                </p>
              ))}
            </div>
          </div>
          {onRetryFormTemplate || onRetryCriteria ? (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              disabled={isRetrying}
              onClick={() => {
                if (resolvedFormError) {
                  void onRetryFormTemplate?.();
                }
                if (criteriaError) {
                  void onRetryCriteria?.();
                }
              }}
              className="shrink-0 self-start sm:self-center"
            >
              <RefreshCw
                className={isRetrying ? 'size-3.5 animate-spin' : 'size-3.5'}
                aria-hidden="true"
              />
              <span>{isRetrying ? 'Đang thử lại...' : 'Thử lại'}</span>
            </Button>
          ) : null}
        </div>
      );
    }
    if (!versionId || formTemplateQuery.isPending || !isFormHydrated) {
      return <DetailSkeleton label="Đang tải mẫu đơn xét tuyển" />;
    }
    return (
      <ApplicationFormCanvas
        key={`${versionId}-${formResetNonce}-${canvasRevision}`}
        actionRequest={canvasActionRequest}
        host={host}
      />
    );
  };

  const triggerSyncAction = () => {
    const kind = formSync.orphanedCodes.length > 0 ? 'FOCUS_ORPHAN' : 'OPEN_CRITERIA';
    setCanvasActionRequest((prev) => ({ kind, seq: (prev?.seq ?? 0) + 1 }));
  };

  return (
    <div className="mx-auto w-full max-w-[1360px] space-y-3">
      <h1 className="sr-only">Mẫu đơn đi kèm</h1>

      {isOptionalFormKind ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/75 px-4 py-3.5 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between sm:text-sm dark:border-sky-800/70 dark:bg-sky-950/35 dark:text-sky-100">
          <div className="flex items-start gap-2.5">
            <Info
              className="text-drive-blue mt-0.5 size-4 shrink-0 dark:text-sky-300"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Mẫu đơn là tùy chọn cho loại đánh giá này. Bạn có thể kích hoạt bộ tiêu chí ngay hoặc
              tiếp tục tinh chỉnh bố cục đơn bên dưới.
            </p>
          </div>
          <Button
            type="button"
            variant="drive-tonal"
            shape="pill"
            size="pill-sm"
            disabled={!canQuickActivate}
            onClick={() => void onRequestActivate()}
            className="shrink-0 self-end sm:self-center"
          >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            <span>{isActivating ? 'Đang kích hoạt...' : 'Kích hoạt ngay'}</span>
          </Button>
        </div>
      ) : null}

      {!hasLoadError && formSync.severity !== 'ok' ? (
        <FormTemplateSyncBanner
          actionLabel={
            formSync.orphanedCodes.length > 0 ? 'Kiểm tra vị trí lỗi' : 'Gắn tiêu chí ngay'
          }
          onOpenDesigner={
            formSync.orphanedCodes.length > 0 || formSync.unassignedCriteria.length > 0
              ? triggerSyncAction
              : undefined
          }
          status={formSync}
        />
      ) : null}

      {renderCanvasContent()}

      <TemplateFormImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onApplyBlocks={(blocks, sourceName) => {
          setCanvasActionRequest(null);
          setImportedState({ blocks, resetNonce: formResetNonce });
          onBlocksChange(blocks);
          setCanvasRevision((prev) => prev + 1);
          notification.info(
            `Đã nạp bố cục từ "${sourceName}". Kiểm tra gán tiêu chí và nhấn Lưu để áp dụng.`,
          );
        }}
      />
    </div>
  );
}
