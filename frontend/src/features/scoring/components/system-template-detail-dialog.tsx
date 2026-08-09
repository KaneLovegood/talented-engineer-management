"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, BookOpenCheck, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DetailSkeleton } from "@/components/ui/skeleton";
import { CriterionConfigurationDetails } from "@/features/scoring/components/evaluation-criterion-details";
import { systemTemplateCriteriaQueryOptions } from "@/features/scoring/hooks/scoring.queries";
import type { EvaluationCriterion, ScoringRule, SystemScoringTemplate } from "@/features/scoring/types/scoring.types";
import { getApiErrorMessage } from "@/lib/api-error";

function ruleCondition(rule: ScoringRule): string {
  if (rule.categoryValue) {
    try {
      const values = JSON.parse(rule.categoryValue) as unknown;
      if (Array.isArray(values)) return values.filter(Boolean).join(" · ");
    } catch {
      // Plain category values are displayed as-is.
    }
    return rule.categoryValue;
  }

  if (rule.ruleType === "EXACT_VALUE") {
    return `Bằng ${rule.minValue ?? rule.maxValue ?? "—"}`;
  }

  const lower = rule.minValue === null
    ? null
    : `${rule.minInclusive ? "≥" : ">"} ${rule.minValue}`;
  const upper = rule.maxValue === null
    ? null
    : `${rule.maxInclusive ? "≤" : "<"} ${rule.maxValue}`;
  return [lower, upper].filter(Boolean).join(" và ") || rule.metricCode;
}

function hasDedicatedConfiguration(criterion: EvaluationCriterion): boolean {
  return Boolean(
    criterion.gpaConfig ||
      criterion.creditConfig ||
      criterion.professionalTrainingConfig,
  );
}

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
              Phiên bản {template.latestVersion?.versionNumber ?? 1}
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
        {criteriaQuery.isPending ? (
          <DetailSkeleton className="min-h-72" label="Đang tải cấu hình mẫu hệ thống" />
        ) : error ? (
          <div className="flex min-h-72 flex-col items-center justify-center text-center">
            <AlertTriangle aria-hidden="true" className="size-8 text-[#ba1a1a]" />
            <p role="alert" className="mt-3 text-sm text-[#93000a]">{error}</p>
            <Button type="button" variant="outline" onClick={() => void criteriaQuery.refetch()} className="mt-4">
              <RefreshCw aria-hidden="true" /> Thử lại
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="rounded-lg bg-[#f4f7ff] p-4 text-sm leading-5 text-[#273142]">
              {template.description}
            </p>
            {criteria.map((criterion) => (
              <article key={criterion.id} className="rounded-xl border border-[#d5d8df] bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
                      {criterion.categoryCode === "ACADEMIC" ? "Học lực" : "Thành tích cá nhân"}
                    </p>
                    <h3 className="mt-1 text-base font-bold">{criterion.name}</h3>
                    <p className="mt-1 text-[13px] text-[#5d5f68]">{criterion.description}</p>
                  </div>
                  <span className="rounded-full bg-[#eef3ff] px-2.5 py-1 text-[11px] font-semibold text-[#002b6b]">
                    {hasDedicatedConfiguration(criterion)
                      ? `Cấu hình quy đổi · tối đa ${criterion.maxScore} điểm`
                      : `${criterion.rules.length} quy tắc · tối đa ${criterion.maxScore} điểm`}
                  </span>
                </div>
                {hasDedicatedConfiguration(criterion) ? (
                  <div className="mt-4">
                    <CriterionConfigurationDetails
                      criterion={criterion}
                      competitionAwardDraft={null}
                      conductDraft={null}
                      creditDraft={null}
                      extracurricularActivityDraft={null}
                      foreignLanguageDraft={null}
                      gpaDraft={null}
                      inlineError={null}
                      professionalTrainingDraft={null}
                      scientificPublicationDraft={null}
                      standardDraft={null}
                      onCompetitionAwardChange={() => undefined}
                      onConductChange={() => undefined}
                      onCreditChange={() => undefined}
                      onExtracurricularActivityChange={() => undefined}
                      onForeignLanguageChange={() => undefined}
                      onGpaChange={() => undefined}
                      onProfessionalTrainingChange={() => undefined}
                      onScientificPublicationChange={() => undefined}
                      onStandardChange={() => undefined}
                    />
                  </div>
                ) : (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {criterion.rules.map((rule) => (
                      <div key={rule.id} className="flex items-start justify-between gap-3 rounded-lg bg-[#f7f9fc] px-3 py-2.5 text-[12px]">
                        <span className="min-w-0 text-[#434651]">{ruleCondition(rule)}</span>
                        <strong className="shrink-0 text-[#002b6b]">{rule.convertedScore} điểm</strong>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
