'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, PenTool } from 'lucide-react';
import { useMemo, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { DetailSkeleton } from '@/components/ui/skeleton';
import {
  type CanvasDocumentBlock,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
} from '@/features/admission-cycles/types/application-form-template.types';
import { updateVersionFormTemplate } from '@/features/scoring/api/scoring.api';
import {
  ApplicationFormCanvas,
  type ApplicationFormCanvasHost,
  type CanvasActionRequest,
} from '@/features/scoring/components/scoring-criteria/application-form-canvas';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { TemplateFormImportModal } from '@/features/scoring/components/scoring-criteria/dialogs/template-form-import-modal';
import { FormTemplateSyncBanner } from '@/features/scoring/components/scoring-criteria/ui/form-template-sync-banner';
import {
  scoringQueryKeys,
  versionFormTemplateQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type { EvaluationCriterion, ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import {
  computeFormTemplateSyncStatus,
  pruneStaleHiddenFieldLabels,
} from '@/features/scoring/utils/form-template-sync';
import { notification } from '@/lib/notification';

import { Page } from './views/scoring-criteria-subviews';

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
  const [liveBlocks, setLiveBlocks] = useState<CanvasDocumentBlock[] | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [canvasActionRequest, setCanvasActionRequest] = useState<CanvasActionRequest | null>(null);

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
  const currentBlocks = liveBlocks ?? initialBlocks;

  const syncStatus = useMemo(
    () =>
      computeFormTemplateSyncStatus({
        criteria: assignableCriteria,
        formTemplate: currentBlocks ? { blocks: currentBlocks } : null,
        templateKind: ruleSet.templateKind,
      }),
    [assignableCriteria, currentBlocks, ruleSet.templateKind],
  );

  const host: ApplicationFormCanvasHost = {
    criteria: assignableCriteria,
    editable: canSave,
    initialBlocks,
    onBlocksChange: setLiveBlocks,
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

  return (
    <Page>
      <PageHeader
        backButton={<BackButton onClick={onExit} title="Quay lại chi tiết" />}
        icon={PenTool}
        title="Thiết kế Mẫu đơn xét tuyển"
        badge={
          <span className="rounded-md border border-slate-200/90 bg-slate-100/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
            v{versionNumber ?? 1}
          </span>
        }
        subtitle={`${ruleSet.name} · Phiên bản v${versionNumber ?? 1} · Mẫu đơn độc lập của phiên bản này`}
        actions={
          canSave ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowImportModal(true)}
              className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <BookOpen className="size-4" aria-hidden="true" />
              <span>Lấy phôi từ Thư viện mẫu</span>
            </Button>
          ) : undefined
        }
      />

      {canSave && syncStatus.severity !== 'ok' && (
        <FormTemplateSyncBanner
          actionLabel={
            syncStatus.orphanedCodes.length > 0 ? 'Kiểm tra vị trí lỗi' : 'Gắn tiêu chí ngay'
          }
          onOpenDesigner={
            syncStatus.orphanedCodes.length > 0 || syncStatus.unassignedCriteria.length > 0
              ? () => {
                  const kind =
                    syncStatus.orphanedCodes.length > 0 ? 'FOCUS_ORPHAN' : 'OPEN_CRITERIA';
                  setCanvasActionRequest((prev) => ({ kind, seq: (prev?.seq ?? 0) + 1 }));
                }
              : undefined
          }
          status={syncStatus}
        />
      )}

      {templateQuery.isPending ? (
        <DetailSkeleton label="Đang tải mẫu đơn xét tuyển" />
      ) : templateQuery.error ? (
        <div
          role="alert"
          className="border-danger/30 bg-danger-soft text-danger rounded-xl border p-4 text-sm"
        >
          Không thể tải mẫu đơn của phiên bản bộ tiêu chí này. Vui lòng thử lại sau.
        </div>
      ) : (
        <ApplicationFormCanvas
          key={`${versionId}-${canvasRevision}`}
          actionRequest={canvasActionRequest}
          host={host}
        />
      )}

      <TemplateFormImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onApplyBlocks={(blocks, sourceName) => {
          setCanvasActionRequest(null);
          setImportedBlocks(blocks);
          setLiveBlocks(blocks);
          setCanvasRevision((prev) => prev + 1);
          notification.info(
            `Đã nạp bố cục từ "${sourceName}". Kiểm tra gán tiêu chí và nhấn Lưu để áp dụng.`,
          );
        }}
      />
    </Page>
  );
}
