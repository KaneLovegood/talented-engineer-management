'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import {
  ApplicationFormCanvas,
  type ApplicationFormCanvasHost,
} from '@/features/scoring/components/scoring-criteria/application-form-canvas';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { CanvasFullscreenStatusModal } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-fullscreen-status-modal';
import { TemplateFormImportModal } from '@/features/scoring/components/scoring-criteria/dialogs/template-form-import-modal';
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
  onClose: () => void;
  onRequestActivate: () => void | Promise<void>;
  onRetryCriteria?: () => void | Promise<void>;
  onRetryFormTemplate?: () => void | Promise<void>;
  onSaveBlocksNow: (blocks: CanvasDocumentBlock[]) => Promise<RuleSetFormTemplateResponse>;
  templateKind: NonNullable<CreateRuleSetInput['templateKind']>;
  versionId: string;
}

/**
 * Step 3 of the RuleSet creation wizard (`3. Mẫu đơn`):
 * Mở thẳng trình chỉnh sửa toàn màn hình; nhấn Đóng sẽ quay lại bước trước đó.
 */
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
  onClose,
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
  const fullscreenTitle = isOptionalFormKind ? 'Mẫu đơn đi kèm (Tùy chọn)' : 'Mẫu đơn đi kèm';

  let activateDisabledReason: string | null = null;
  if (criteria.length === 0) {
    activateDisabledReason = 'Cần thêm ít nhất 1 tiêu chí trước khi hoàn tất và kích hoạt.';
  } else if (formSync.orphanedCodes.length > 0) {
    activateDisabledReason = `Mẫu đơn còn gắn mã tiêu chí đã xóa (${formSync.orphanedCodes.join(', ')}). Vui lòng cập nhật mẫu đơn trước khi kích hoạt.`;
  }

  const handleCanvasBlocksChange = (blocks: CanvasDocumentBlock[]) => {
    if (importedBlocks && blocks !== importedBlocks) {
      setImportedState(null);
    }
    onBlocksChange(blocks);
  };

  const host: ApplicationFormCanvasHost = {
    criteria: assignableCriteria,
    defaultOpenFullscreen: true,
    editable: true,
    fullscreenTitle,
    importTemplateDisabled: hasLoadError || !versionId || !isFormHydrated,
    initialBlocks,
    onBlocksChange: handleCanvasBlocksChange,
    onFullscreenClose: onClose,
    onOpenImportTemplate: () => setShowImportModal(true),
    onSave: (blocks) => onSaveBlocksNow(pruneStaleHiddenFieldLabels(blocks, assignableCriteria)),
    onSaved: () => {
      setImportedState(null);
      notification.success('Đã lưu bố cục mẫu đơn.');
    },
    primaryAction: {
      disabled: hasLoadError || Boolean(activateDisabledReason),
      disabledReason: activateDisabledReason,
      isLoading: isActivating,
      label: 'Hoàn tất & Kích hoạt',
      loadingLabel: 'Đang kích hoạt...',
      mobileLabel: 'Kích hoạt',
      onClick: () => void onRequestActivate(),
    },
    readOnlyHint: '',
  };

  if (resolvedFormError || criteriaError) {
    const messages = [
      resolvedFormError ? `Không thể tải mẫu đơn: ${scoringErrorMessage(resolvedFormError)}` : null,
      criteriaError
        ? `Không thể tải danh sách tiêu chí để đồng bộ mẫu đơn: ${scoringErrorMessage(criteriaError)}`
        : null,
    ].filter((msg): msg is string => Boolean(msg));
    const hasRetry = Boolean(onRetryFormTemplate || onRetryCriteria);

    return (
      <CanvasFullscreenStatusModal
        errorMessages={messages}
        errorTitle="Không thể hiển thị trình thiết kế mẫu đơn"
        isRetrying={Boolean(isRetryingFormTemplate || isRetryingCriteria)}
        onClose={onClose}
        onRetry={
          hasRetry
            ? () => {
                if (resolvedFormError) {
                  void onRetryFormTemplate?.();
                }
                if (criteriaError) {
                  void onRetryCriteria?.();
                }
              }
            : undefined
        }
        title={fullscreenTitle}
      />
    );
  }

  if (!versionId || formTemplateQuery.isPending || !isFormHydrated) {
    return (
      <CanvasFullscreenStatusModal
        isLoading
        loadingLabel="Đang tải mẫu đơn xét tuyển..."
        onClose={onClose}
        title={fullscreenTitle}
      />
    );
  }

  return (
    <>
      <ApplicationFormCanvas key={`${versionId}-${formResetNonce}-${canvasRevision}`} host={host} />

      <TemplateFormImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onApplyBlocks={(blocks, sourceName) => {
          setImportedState({ blocks, resetNonce: formResetNonce });
          onBlocksChange(blocks);
          setCanvasRevision((prev) => prev + 1);
          notification.info(
            `Đã nạp bố cục từ "${sourceName}". Kiểm tra gán tiêu chí và nhấn Lưu để áp dụng.`,
          );
        }}
      />
    </>
  );
}
