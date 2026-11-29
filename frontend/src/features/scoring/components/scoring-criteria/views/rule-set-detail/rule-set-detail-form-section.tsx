'use client';

import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import {
  type CanvasDocumentBlock,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
} from '@/features/admission-cycles/types/application-form-template.types';
import { scoringErrorMessage, updateVersionFormTemplate } from '@/features/scoring/api/scoring.api';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type {
  EvaluationCriterion,
  RuleSetFormTemplateResponse,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { pruneStaleHiddenFieldLabels } from '@/features/scoring/utils/form-template-sync';
import { notification } from '@/lib/notification';

import {
  ApplicationFormCanvas,
  type ApplicationFormCanvasHost,
  type CanvasActionRequest,
} from '../../application-form-canvas';
import type { AssignableCriterionOption } from '../../canvas/lib/canvas-types';
import { CanvasFullscreenStatusModal } from '../../canvas/ui/canvas-fullscreen-status-modal';
import { TemplateFormImportModal } from '../../dialogs/template-form-import-modal';

interface RuleSetDetailFormSectionProps {
  actionRequest?: CanvasActionRequest | null;
  criteria: EvaluationCriterion[];
  formTemplateQuery: UseQueryResult<RuleSetFormTemplateResponse>;
  isEditable: boolean;
  onClose: () => void;
  onLiveBlocksChange: (blocks: CanvasDocumentBlock[]) => void;
  ruleSet: ScoringRuleSet;
  versionId: string;
  versionNumber?: number;
}

/**
 * Mục 3 (`3. Mẫu đơn`) của chi tiết Bộ tiêu chí:
 * Mở thẳng trình xem / chỉnh sửa toàn màn hình (cả bản nháp lẫn chỉ xem),
 * nhấn Đóng sẽ tự quay lại tab trước đó (`1. Thông tin` hoặc `2. Tiêu chí`).
 */
export function RuleSetDetailFormSection({
  actionRequest = null,
  criteria,
  formTemplateQuery,
  isEditable,
  onClose,
  onLiveBlocksChange,
  ruleSet,
  versionId,
  versionNumber,
}: RuleSetDetailFormSectionProps) {
  const queryClient = useQueryClient();
  const [importedBlocks, setImportedBlocks] = useState<CanvasDocumentBlock[] | null>(null);
  const [canvasRevision, setCanvasRevision] = useState(0);
  const [showImportModal, setShowImportModal] = useState(false);

  const savedTemplate = formTemplateQuery.data?.applicationFormTemplate ?? null;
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

  const initialBlocks = importedBlocks ?? savedTemplate?.blocks ?? null;
  const fullscreenTitle = `${ruleSet.name} · Mẫu đơn v${versionNumber ?? 1}`;
  const importDisabled =
    !versionId || formTemplateQuery.isPending || Boolean(formTemplateQuery.error);

  const host: ApplicationFormCanvasHost = {
    criteria: assignableCriteria,
    defaultOpenFullscreen: true,
    editable: isEditable,
    fullscreenTitle,
    importTemplateDisabled: importDisabled,
    initialBlocks,
    onBlocksChange: (blocks) => {
      if (importedBlocks && blocks !== importedBlocks) {
        setImportedBlocks(null);
      }
      onLiveBlocksChange(blocks);
    },
    onFullscreenClose: onClose,
    onOpenImportTemplate: isEditable ? () => setShowImportModal(true) : undefined,
    onSave: (blocks) => {
      const cleanedBlocks = pruneStaleHiddenFieldLabels(blocks, assignableCriteria);
      return updateVersionFormTemplate(versionId, {
        ...(savedTemplate ?? DEFAULT_KSTN_TEMPLATE_CONFIG),
        blocks: cleanedBlocks,
      });
    },
    onSaved: (result) => {
      setImportedBlocks(null);
      queryClient.setQueryData(scoringQueryKeys.versionFormTemplate(versionId), result);
      void queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.ruleSetFormTemplate(ruleSet.id),
      });
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.versions(ruleSet.id) });
      notification.success(`Đã lưu mẫu đơn xét tuyển cho phiên bản v${versionNumber ?? 1}.`);
    },
    readOnlyHint:
      'Phiên bản này đang ở chế độ chỉ xem hoặc đã khóa. Hãy tạo phiên bản mới để chỉnh sửa mẫu đơn.',
  };

  if (formTemplateQuery.error) {
    return (
      <CanvasFullscreenStatusModal
        errorMessages={[scoringErrorMessage(formTemplateQuery.error)]}
        errorTitle="Không thể tải mẫu đơn của phiên bản này"
        isRetrying={formTemplateQuery.isFetching}
        onClose={onClose}
        onRetry={() => void formTemplateQuery.refetch()}
        title={fullscreenTitle}
      />
    );
  }

  if (!versionId || formTemplateQuery.isPending) {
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
      <ApplicationFormCanvas
        key={`${versionId}-${canvasRevision}`}
        actionRequest={actionRequest}
        host={host}
      />

      {isEditable ? (
        <TemplateFormImportModal
          isOpen={showImportModal}
          onClose={() => setShowImportModal(false)}
          onApplyBlocks={(blocks, sourceName) => {
            setImportedBlocks(blocks);
            onLiveBlocksChange(blocks);
            setCanvasRevision((prev) => prev + 1);
            notification.info(
              `Đã nạp bố cục từ "${sourceName}". Kiểm tra gán tiêu chí và nhấn Lưu để áp dụng.`,
            );
          }}
        />
      ) : null}
    </>
  );
}
