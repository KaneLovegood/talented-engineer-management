'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, BookOpenCheck, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { CriteriaSummaryStickyBar } from '@/features/scoring/components/criteria-summary-sticky-bar';
import { CriterionConfigurationCard } from '@/features/scoring/components/evaluation-criterion-card';
import { CriterionScoreExampleDialog } from '@/features/scoring/components/evaluation-criterion-score-example';
import {
  criterionCatalogQueryOptions,
  systemTemplateCriteriaQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  EvaluationCriterion,
  SystemScoringTemplate,
} from '@/features/scoring/types/scoring.types';
import { getApiErrorMessage } from '@/lib/api-error';

export function SystemTemplateCriteriaDetail({
  onBack,
  template,
}: {
  onBack: () => void;
  template: SystemScoringTemplate;
}) {
  const criteriaQuery = useQuery(systemTemplateCriteriaQueryOptions(template.id));
  const criteria = criteriaQuery.data ?? [];
  const error = criteriaQuery.error ? getApiErrorMessage(criteriaQuery.error) : null;

  const criterionCatalogQuery = useQuery(criterionCatalogQueryOptions());
  const criterionCatalog = criterionCatalogQuery.data ?? [];

  const [previewing, setPreviewing] = useState<EvaluationCriterion | null>(null);

  const criterionLabels = useMemo(() => {
    const labels = new Map<string, string>();
    criterionCatalog.forEach((category) => {
      labels.set(category.code, category.label);
      category.criterionTypes.forEach((criterionType) => {
        labels.set(criterionType.code, criterionType.label);
      });
    });
    return labels;
  }, [criterionCatalog]);

  return (
    <section
      aria-labelledby="system-template-detail-title"
      className="mt-6 overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
    >
      <header className="flex flex-col gap-4 border-b border-[#e0e3e6] px-5 py-6 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
            <BookOpenCheck aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
              Mẫu hệ thống · Xét tuyển đầu vào
            </p>
            <h2 id="system-template-detail-title" className="text-xl font-bold text-[#191c1e]">
              {template.name}
            </h2>
            <p className="mt-1 text-[12px] text-[#747782]">
              Phiên bản {template.latestVersion?.versionNumber ?? 1} · {criteria.length} tiêu chí
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="h-10 shrink-0 border-[#395ca5] text-[#002b6b] hover:bg-[#e9efff]"
        >
          <ArrowLeft aria-hidden="true" />
          Quay lại thư viện mẫu
        </Button>
      </header>

      <div className="p-4 sm:p-5">
        {criteriaQuery.isPending || criterionCatalogQuery.isPending ? (
          <DetailSkeleton className="min-h-72" label="Đang tải cấu hình mẫu hệ thống" />
        ) : error ? (
          <div className="flex min-h-72 flex-col items-center justify-center text-center">
            <AlertTriangle aria-hidden="true" className="size-8 text-[#ba1a1a]" />
            <p role="alert" className="mt-3 text-sm text-[#93000a]">
              {error}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void criteriaQuery.refetch()}
              className="mt-4"
            >
              <RefreshCw aria-hidden="true" /> Thử lại
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="rounded-lg bg-[#f4f7ff] p-4 text-sm leading-5 text-[#273142]">
              {template.description}
            </p>
            <CriteriaSummaryStickyBar criteria={criteria} />
            <div className="grid gap-4">
              {criteria.map((criterion) => (
                <CriterionConfigurationCard
                  key={criterion.id}
                  criterion={criterion}
                  categoryLabel={
                    criterion.categoryCode ? criterionLabels.get(criterion.categoryCode) : undefined
                  }
                  criterionTypeLabel={
                    criterion.criterionTypeCode
                      ? criterionLabels.get(criterion.criterionTypeCode)
                      : undefined
                  }
                  existingCriteria={criteria}
                  isBusy={false}
                  isDraft={false}
                  isEditing={false}
                  onCancelEdit={() => undefined}
                  onEdit={() => undefined}
                  onPreview={() => setPreviewing(criterion)}
                  onRemove={() => undefined}
                  onSave={async () => undefined}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {previewing ? (
        <CriterionScoreExampleDialog criterion={previewing} onClose={() => setPreviewing(null)} />
      ) : null}
    </section>
  );
}
