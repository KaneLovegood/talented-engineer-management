'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import {
  type CanvasDocumentBlock,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
} from '@/features/admission-cycles/types/application-form-template.types';
import { updateVersionFormTemplate } from '@/features/scoring/api/scoring.api';
import {
  ApplicationFormCanvas,
  type ApplicationFormCanvasHost,
} from '@/features/scoring/components/scoring-criteria/application-form-canvas';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { CanvasFullscreenStatusModal } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-fullscreen-status-modal';
import { TemplateFormImportModal } from '@/features/scoring/components/scoring-criteria/dialogs/template-form-import-modal';
import {
  scoringQueryKeys,
  versionFormTemplateQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type { EvaluationCriterion, ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import { pruneStaleHiddenFieldLabels } from '@/features/scoring/utils/form-template-sync';
import { notification } from '@/lib/notification';

export function RuleSetTemplateDesignerView({
  ruleSet,
  versionId,
  versionNumber,
  criteria,
  canSave,
  onExit,
}: {
  ruleSet: ScoringRuleSet;
  versionId: string;
  versionNumber?: number;
  criteria: EvaluationCriterion[];
  canSave: boolean;
  onExit: () => void;
}) {
  const queryClient = useQueryClient();
  const templateQuery = useQuery(versionFormTemplateQueryOptions(versionId, Boolean(versionId)));

  const [importedBlocks, setImportedBlocks] = useState<CanvasDocumentBlock[] | null>(null);
  const [canvasRevision, setCanvasRevision] = useState(0);
  const [showImportModal, setShowImportModal] = useState(false);

  const savedTemplate = templateQuery.data?.applicationFormTemplate ?? null;
  const assignableCriteria = useMemo<AssignableCriterionOption[]>(
    () =>
      criteria.map((c) => ({
        code: c.code,
        inputSchema: c.inputSchema ?? [],
        maxScore: c.maxScore,
        name: c.name,
      })),
    [criteria],
  );

  const initialBlocks = importedBlocks ?? savedTemplate?.blocks ?? null;
  const fullscreenTitle = `${ruleSet.name} · Mẫu đơn v${versionNumber ?? 1}`;

  const host: ApplicationFormCanvasHost = {
    criteria: assignableCriteria,
    defaultOpenFullscreen: true,
    editable: canSave,
    fullscreenTitle,
    initialBlocks,
    onFullscreenClose: onExit,
    onOpenImportTemplate: canSave ? () => setShowImportModal(true) : undefined,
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
      'Phiên bản này đang ở chế độ chỉ xem hoặc đã khóa. Hãy tạo phiên bản nháp mới để chỉnh sửa mẫu đơn.',
  };

  if (templateQuery.isPending) {
    return (
      <CanvasFullscreenStatusModal
        isLoading
        loadingLabel="Đang tải mẫu đơn xét tuyển..."
        onClose={onExit}
        title={fullscreenTitle}
      />
    );
  }

  if (templateQuery.error) {
    return (
      <CanvasFullscreenStatusModal
        errorMessages={[
          'Không thể tải mẫu đơn của phiên bản bộ tiêu chí này. Vui lòng thử lại sau.',
        ]}
        errorTitle="Không thể tải mẫu đơn xét tuyển"
        isRetrying={templateQuery.isFetching}
        onClose={onExit}
        onRetry={() => void templateQuery.refetch()}
        title={fullscreenTitle}
      />
    );
  }

  return (
    <>
      <ApplicationFormCanvas key={`${versionId}-${canvasRevision}`} host={host} />

      {canSave ? (
        <TemplateFormImportModal
          isOpen={showImportModal}
          onClose={() => setShowImportModal(false)}
          onApplyBlocks={(blocks, sourceName) => {
            setImportedBlocks(blocks);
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
