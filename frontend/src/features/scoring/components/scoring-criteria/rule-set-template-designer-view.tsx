'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PenTool } from 'lucide-react';

import { BackButton } from '@/components/ui/back-button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import {
  ApplicationFormCanvas,
  type ApplicationFormCanvasHost,
} from '@/features/scoring/components/scoring-criteria/application-form-canvas';
import { DEFAULT_KSTN_TEMPLATE_CONFIG } from '@/features/admission-cycles/types/application-form-template.types';
import { updateRuleSetFormTemplate } from '@/features/scoring/api/scoring.api';
import {
  ruleSetFormTemplateQueryOptions,
  scoringQueryKeys,
} from '@/features/scoring/hooks/scoring.queries';
import type { ScoringRuleSet, EvaluationCriterion } from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

import { Page } from './views/scoring-criteria-subviews';

export function RuleSetTemplateDesignerView({
  ruleSet,
  criteria,
  canSave,
  onExit,
}: {
  ruleSet: ScoringRuleSet;
  criteria: EvaluationCriterion[];
  canSave: boolean;
  onExit: () => void;
}) {
  const queryClient = useQueryClient();
  const templateQuery = useQuery(ruleSetFormTemplateQueryOptions(ruleSet.id));

  const savedTemplate = templateQuery.data?.applicationFormTemplate ?? null;

  const host: ApplicationFormCanvasHost = {
    criteria: criteria.map((c) => ({
      code: c.code,
      inputSchema: c.inputSchema ?? [],
      maxScore: c.maxScore,
      name: c.name,
    })),
    editable: canSave,
    initialBlocks: savedTemplate?.blocks ?? null,
    onSave: (blocks) =>
      updateRuleSetFormTemplate(ruleSet.id, {
        ...(savedTemplate ?? DEFAULT_KSTN_TEMPLATE_CONFIG),
        blocks,
      }),
    onSaved: (result) => {
      queryClient.setQueryData(scoringQueryKeys.ruleSetFormTemplate(ruleSet.id), result);
      notification.success('Đã lưu mẫu đơn xét tuyển của bộ tiêu chí.');
    },
    readOnlyHint:
      'Bộ tiêu chí đang ở chế độ chỉ xem. Bạn không có quyền chỉnh sửa mẫu đơn xét tuyển.',
  };

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
            <PenTool className="size-5" />
          </div>
          <div>
            <h1 className="text-accent text-[22px] leading-[1.3] font-semibold tracking-normal sm:text-2xl">
              Thiết kế Mẫu đơn xét tuyển
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {ruleSet.name} · Mẫu đơn dùng chung cho các đợt áp dụng bộ tiêu chí này
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <BackButton onClick={onExit} title="Quay lại chi tiết" />
        </div>
      </div>

      {templateQuery.isPending ? (
        <DetailSkeleton label="Đang tải mẫu đơn xét tuyển" />
      ) : templateQuery.error ? (
        <div
          role="alert"
          className="border-danger/30 bg-danger-soft text-danger rounded-xl border p-4 text-sm"
        >
          Không thể tải mẫu đơn của bộ tiêu chí. Vui lòng thử lại sau.
        </div>
      ) : (
        <ApplicationFormCanvas key={ruleSet.id} host={host} />
      )}
    </Page>
  );
}
