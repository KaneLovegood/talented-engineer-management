'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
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
import {
  type FormTemplateSyncStatus,
  pruneStaleHiddenFieldLabels,
} from '@/features/scoring/utils/form-template-sync';
import { notification } from '@/lib/notification';

import {
  ApplicationFormCanvas,
  type ApplicationFormCanvasHost,
} from '../../application-form-canvas';
import type { AssignableCriterionOption } from '../../canvas/lib/canvas-types';
import { TemplateFormImportModal } from '../../dialogs/template-form-import-modal';
import { FormTemplateSyncBanner } from '../../ui/form-template-sync-banner';

interface RuleSetDetailFormSectionProps {
  criteria: EvaluationCriterion[];
  formSync: FormTemplateSyncStatus;
  formTemplateQuery: UseQueryResult<RuleSetFormTemplateResponse>;
  isEditable: boolean;
  onLiveBlocksChange: (blocks: CanvasDocumentBlock[]) => void;
  ruleSet: ScoringRuleSet;
  versionId: string;
  versionNumber?: number;
}

/**
 * Section 3 (`3. Mẫu đơn`) of RuleSet detail view, aligned with `WizardFormStep`:
 * Inline read-only/editable `ApplicationFormCanvas` with template library import.
 */
export function RuleSetDetailFormSection({
  criteria,
  formSync,
  formTemplateQuery,
  isEditable,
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

  const importDisabled =
    !versionId || formTemplateQuery.isPending || Boolean(formTemplateQuery.error);

  const host: ApplicationFormCanvasHost = {
    criteria: assignableCriteria,
    editable: isEditable,
    fullscreenTitle: `${ruleSet.name} · Mẫu đơn v${versionNumber ?? 1}`,
    importTemplateDisabled: importDisabled,
    initialBlocks,
    onBlocksChange: (blocks) => {
      if (importedBlocks && blocks !== importedBlocks) {
        setImportedBlocks(null);
      }
      onLiveBlocksChange(blocks);
    },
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

  return (
    <div className="mx-auto w-full max-w-[1360px] space-y-3">
      <h2 className="sr-only">Mẫu đơn đi kèm — Phiên bản v{versionNumber ?? 1}</h2>

      {isEditable && formSync.severity !== 'ok' ? (
        <FormTemplateSyncBanner status={formSync} />
      ) : null}

      {formTemplateQuery.error ? (
        <div
          role="alert"
          className="border-danger/30 bg-danger-soft text-danger flex flex-col gap-3 rounded-2xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold">Không thể tải mẫu đơn của phiên bản này</p>
              <p className="text-xs opacity-90 sm:text-sm">
                {scoringErrorMessage(formTemplateQuery.error)}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            disabled={formTemplateQuery.isFetching}
            onClick={() => void formTemplateQuery.refetch()}
            className="shrink-0 self-start sm:self-center"
          >
            <RefreshCw
              className={formTemplateQuery.isFetching ? 'size-3.5 animate-spin' : 'size-3.5'}
              aria-hidden="true"
            />
            <span>{formTemplateQuery.isFetching ? 'Đang thử lại...' : 'Thử lại'}</span>
          </Button>
        </div>
      ) : !versionId || formTemplateQuery.isPending ? (
        <DetailSkeleton label="Đang tải mẫu đơn xét tuyển" />
      ) : (
        <ApplicationFormCanvas key={`${versionId}-${canvasRevision}`} host={host} />
      )}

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
    </div>
  );
}
