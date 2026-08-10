"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookOpenCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  LoaderCircle,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { DetailSkeleton } from "@/components/ui/skeleton";
import {
  copyCriteria,
  scoringErrorMessage,
} from "@/features/scoring/api/scoring.api";
import { CriterionConfigurationDetails } from "@/features/scoring/components/evaluation-criterion-details";
import {
  criteriaQueryOptions,
  criterionCatalogQueryOptions,
  ruleSetsQueryOptions,
  systemTemplateCriteriaQueryOptions,
  systemTemplatesQueryOptions,
  versionsQueryOptions,
} from "@/features/scoring/hooks/scoring.queries";
import type {
  EvaluationCriterion,
  ScoringRule,
} from "@/features/scoring/types/scoring.types";
import { getApiErrorMessage } from "@/lib/api-error";

const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

function formatRuleCondition(rule: ScoringRule): string {
  if (rule.categoryValue) {
    try {
      const values = JSON.parse(rule.categoryValue) as unknown;
      if (Array.isArray(values)) return values.filter(Boolean).join(" · ");
    } catch {
      // Plain text
    }
    return rule.categoryValue;
  }

  if (rule.ruleType === "EXACT_VALUE") {
    return `Bằng ${rule.minValue ?? rule.maxValue ?? "—"}`;
  }

  const lower =
    rule.minValue === null
      ? null
      : `${rule.minInclusive ? "≥" : ">"} ${rule.minValue}`;
  const upper =
    rule.maxValue === null
      ? null
      : `${rule.maxInclusive ? "≤" : "<"} ${rule.maxValue}`;
  return [lower, upper].filter(Boolean).join(" và ") || rule.metricCode;
}

function formatCriterionConfigSummary(criterion: EvaluationCriterion): {
  badgeLabel: string;
  summaryText: string;
  rulePills: Array<{ label: string; score: number }>;
  totalRulesCount: number;
} {
  if (criterion.gpaConfig) {
    const scale =
      criterion.gpaConfig.scale ?? (criterion.gpaConfig.maximumGpa > 4 ? 10 : 4);
    return {
      badgeLabel: "Cấu hình quy đổi GPA",
      summaryText: `GPA tối thiểu ${criterion.gpaConfig.minimumGpa}/${scale} (${criterion.gpaConfig.baseScore} điểm). Tăng mỗi +${criterion.gpaConfig.gpaIncrement} GPA được +${criterion.gpaConfig.pointsPerIncrement} điểm.`,
      rulePills: [],
      totalRulesCount: 0,
    };
  }

  if (criterion.creditConfig) {
    const {
      minimumPassedCredits,
      baseBonusScore,
      bonusCreditThreshold,
      additionalBonusScore,
      allowFailedCredits,
      allowedFailedCredits,
      penaltyPerFailedCredit,
    } = criterion.creditConfig;
    const parts = [
      `Đạt tối thiểu ${minimumPassedCredits} tín chỉ (+${baseBonusScore} điểm)`,
    ];
    if (bonusCreditThreshold && additionalBonusScore) {
      parts.push(
        `trên ${bonusCreditThreshold} tín chỉ thưởng +${additionalBonusScore} điểm`,
      );
    }
    if (allowFailedCredits && allowedFailedCredits && penaltyPerFailedCredit) {
      parts.push(
        `nợ tối đa ${allowedFailedCredits} tín chỉ (-${penaltyPerFailedCredit} điểm/tín chỉ)`,
      );
    }
    return {
      badgeLabel: "Cấu hình quy định tín chỉ",
      summaryText: parts.join(" · "),
      rulePills: [],
      totalRulesCount: 0,
    };
  }

  if (criterion.professionalTrainingConfig) {
    const {
      minimumDurationHours,
      baseBonusScore,
      additionalBonusDurationHours,
      additionalBonusScore,
    } = criterion.professionalTrainingConfig;
    const parts = [
      `Tối thiểu ${minimumDurationHours} giờ (+${baseBonusScore} điểm)`,
    ];
    if (additionalBonusDurationHours && additionalBonusScore) {
      parts.push(
        `từ ${additionalBonusDurationHours} giờ thưởng +${additionalBonusScore} điểm`,
      );
    }
    return {
      badgeLabel: "Cấu hình bồi dưỡng",
      summaryText: parts.join(" · "),
      rulePills: [],
      totalRulesCount: 0,
    };
  }

  if (criterion.rules && criterion.rules.length > 0) {
    const pills = criterion.rules.map((rule) => ({
      label: formatRuleCondition(rule),
      score: rule.convertedScore,
    }));
    return {
      badgeLabel: `${criterion.rules.length} quy tắc quy đổi`,
      summaryText: "",
      rulePills: pills,
      totalRulesCount: criterion.rules.length,
    };
  }

  return {
    badgeLabel: "Chưa có quy tắc",
    summaryText: "Tiêu chí này chưa thiết lập quy tắc quy đổi.",
    rulePills: [],
    totalRulesCount: 0,
  };
}

function CriterionCopyItemCard({
  criterion,
  checked,
  categoryLabel,
  criterionTypeLabel,
  onToggleSelect,
}: {
  criterion: EvaluationCriterion;
  checked: boolean;
  categoryLabel?: string;
  criterionTypeLabel?: string;
  onToggleSelect: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const configSummary = formatCriterionConfigSummary(criterion);

  return (
    <article
      className={`overflow-hidden rounded-xl border transition-all ${
        checked
          ? "border-[#395ca5] bg-[#f4f7ff] shadow-[0_2px_12px_rgba(57,92,165,0.1)]"
          : "border-[#c4c6d2] bg-white hover:border-[#8c909b]"
      }`}
    >
      <div className="flex items-start gap-3.5 p-4">
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggleSelect}
          aria-label={`Chọn tiêu chí ${criterion.name}`}
          className="mt-1 size-4.5 shrink-0 accent-[#002b6b] cursor-pointer"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {categoryLabel ? (
              <span className="rounded-full bg-[#e8eefc] px-2.5 py-0.5 font-semibold text-[#002b6b]">
                {categoryLabel}
              </span>
            ) : null}
            {criterionTypeLabel ? (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-0.5 font-medium text-[#434651]">
                {criterionTypeLabel}
              </span>
            ) : null}
            
          </div>

          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
            <h4
              onClick={onToggleSelect}
              className="cursor-pointer text-base font-bold text-[#191c1e] hover:text-[#002b6b]"
            >
              {criterion.name}
            </h4>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#002b6b]">
                Điểm tối đa: {criterion.maxScore} điểm
              </span>
              <span className="text-[#747782]">· Trọng số {criterion.weight}</span>
            </div>
          </div>

          {criterion.description ? (
            <p className="mt-1 text-[13px] leading-4 text-[#5d5f68]">
              {criterion.description}
            </p>
          ) : null}

          <div className="mt-3 rounded-lg bg-white/80 p-3 border border-[#e0e3e6]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#395ca5]">
                <BookOpenCheck aria-hidden="true" className="size-4" />
                {configSummary.badgeLabel}
              </span>
              <Button
                type="button"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((prev) => !prev);
                }}
                className="h-7 px-2 text-xs text-[#002b6b] hover:bg-[#e9efff]"
              >
                {expanded ? (
                  <>
                    Thu gọn <ChevronUp className="ml-1 size-3.5" />
                  </>
                ) : (
                  <>
                    Chi tiết quy tắc <ChevronDown className="ml-1 size-3.5" />
                  </>
                )}
              </Button>
            </div>

            {configSummary.summaryText ? (
              <p className="mt-1.5 text-[12px] leading-5 text-[#273142]">
                {configSummary.summaryText}
              </p>
            ) : null}

            {configSummary.rulePills.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(expanded
                  ? configSummary.rulePills
                  : configSummary.rulePills.slice(0, 4)
                ).map((pill, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#f7f9fc] px-2.5 py-1 text-[11px] border border-[#d5d8df]"
                  >
                    <span className="text-[#434651]">{pill.label}</span>
                    <strong className="text-[#002b6b]">{pill.score}đ</strong>
                  </span>
                ))}
                {!expanded && configSummary.rulePills.length > 4 ? (
                  <span className="inline-flex items-center rounded-md bg-[#eef3ff] px-2 py-1 text-[11px] font-medium text-[#002b6b]">
                    +{configSummary.rulePills.length - 4} quy tắc khác...
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {expanded ? (
            <div className="mt-3 border-t border-[#e0e3e6] pt-3">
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
          ) : null}
        </div>
      </div>
    </article>
  );
}

export function CopyCriteriaDialog({
  targetVersionId,
  onClose,
  onCopied,
}: {
  targetVersionId: string;
  onClose: () => void;
  onCopied: (copiedCount: number) => Promise<void>;
}) {
  const [sourceRuleSetId, setSourceRuleSetId] = useState("");
  const [sourceKind, setSourceKind] = useState<"RULE_SET" | "SYSTEM">("SYSTEM");
  const [sourceVersionId, setSourceVersionId] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const ruleSetsQuery = useQuery(ruleSetsQueryOptions());
  const systemTemplatesQuery = useQuery(systemTemplatesQueryOptions());
  const criterionCatalogQuery = useQuery(criterionCatalogQueryOptions());
  const criterionCatalog = criterionCatalogQuery.data ?? [];
  const ruleSets = ruleSetsQuery.data ?? [];
  const systemTemplates = systemTemplatesQuery.data ?? [];
  const systemTemplate = systemTemplates.find((item) => item.id === sourceRuleSetId);
  const sourceRuleSet = ruleSets.find((ruleSet) => ruleSet.id === sourceRuleSetId);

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

  const versionsQuery = useQuery({
    ...versionsQueryOptions(sourceRuleSetId),
    enabled: sourceKind === "RULE_SET" && Boolean(sourceRuleSetId),
  });
  const versions = useMemo(
    () =>
      (versionsQuery.data ?? []).filter(
        (version) => version.id !== targetVersionId,
      ),
    [targetVersionId, versionsQuery.data],
  );
  const sourceCriteriaQuery = useQuery({
    ...criteriaQueryOptions(sourceVersionId),
    enabled: sourceKind === "RULE_SET" && Boolean(sourceVersionId),
  });
  const templateCriteriaQuery = useQuery(
    systemTemplateCriteriaQueryOptions(
      sourceRuleSetId,
      sourceKind === "SYSTEM",
    ),
  );
  const sourceCriteria = sourceKind === "SYSTEM"
    ? (templateCriteriaQuery.data ?? [])
    : (sourceCriteriaQuery.data ?? []);
  const copyMutation = useMutation({
    mutationFn: (criterionIds: string[]) =>
      copyCriteria(targetVersionId, criterionIds),
  });
  const isCopying = copyMutation.isPending;
  const isLoading =
    ruleSetsQuery.isPending ||
    systemTemplatesQuery.isPending ||
    criterionCatalogQuery.isPending ||
    (sourceKind === "SYSTEM"
      ? templateCriteriaQuery.isPending
      : versionsQuery.isPending || sourceCriteriaQuery.isPending);
  const queryError =
    ruleSetsQuery.error ?? systemTemplatesQuery.error ?? criterionCatalogQuery.error ??
    (sourceKind === "SYSTEM"
      ? templateCriteriaQuery.error
      : versionsQuery.error ?? sourceCriteriaQuery.error);
  const visibleError =
    error ?? (queryError ? scoringErrorMessage(queryError) : null);

  useEffect(() => {
    if (sourceRuleSetId) return;
    if (systemTemplates[0]) {
      setSourceKind("SYSTEM");
      setSourceRuleSetId(systemTemplates[0].id);
      setSourceVersionId(systemTemplates[0].latestVersion?.id ?? "");
      return;
    }
    if (ruleSets[0]) {
      setSourceKind("RULE_SET");
      setSourceRuleSetId(ruleSets[0].id);
    }
  }, [ruleSets, sourceRuleSetId, systemTemplates]);

  useEffect(() => {
    if (sourceKind === "SYSTEM") return;
    setSelectedIds([]);
    setSourceVersionId((current) =>
      versions.some((item) => item.id === current)
        ? current
        : (versions[0]?.id ?? ""),
    );
  }, [sourceKind, versions]);

  useEffect(() => {
    setSelectedIds([]);
  }, [sourceVersionId]);

  async function submit() {
    setError(null);
    try {
      const copied = await copyMutation.mutateAsync(selectedIds);
      await onCopied(copied.length);
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    }
  }

  const allSelected =
    sourceCriteria.length > 0 &&
    sourceCriteria.every((criterion) => selectedIds.includes(criterion.id));

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#001b3d]/45 p-4"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-criteria-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#c4c6d2] bg-white shadow-[0_20px_60px_rgba(0,27,61,0.25)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-[#e0e3e6] p-5">
          <div>
            <h2 id="copy-criteria-title" className="text-xl font-bold">
              Dùng lại tiêu chí cũ
            </h2>
            <p className="mt-1 text-sm text-[#434651]">
              Chọn các tiêu chí cần sao chép. Bản sao có thể sửa hoặc xóa độc
              lập trong phiên bản nháp.
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng thư viện tiêu chí"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div className="overflow-y-auto p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="mb-1.5 block text-[12px] font-semibold text-[#434651]">
                BỘ TIÊU CHÍ NGUỒN
              </span>
              <select
                value={sourceRuleSetId ? `${sourceKind}:${sourceRuleSetId}` : ""}
                onChange={(event) => {
                  const [kind, id] = event.target.value.split(":", 2);
                  const nextKind = kind === "SYSTEM" ? "SYSTEM" : "RULE_SET";
                  setSourceKind(nextKind);
                  setSourceRuleSetId(id ?? "");
                  setSourceVersionId(
                    nextKind === "SYSTEM"
                      ? systemTemplates.find((item) => item.id === id)?.latestVersion?.id ?? ""
                      : "",
                  );
                  setSelectedIds([]);
                }}
                className={fieldClass}
              >
                {systemTemplates.length ? (
                  <optgroup label="Gợi ý từ hệ thống">
                    {systemTemplates.map((template) => (
                      <option key={template.id} value={`SYSTEM:${template.id}`}>
                        {template.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {ruleSets.length ? (
                  <optgroup label="Bộ tiêu chí của bạn">
                    {ruleSets.map((ruleSet) => (
                      <option key={ruleSet.id} value={`RULE_SET:${ruleSet.id}`}>
                        {ruleSet.name} · {ruleSet.programId}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
            </label>
            <label>
              <span className="mb-1.5 block text-[12px] font-semibold text-[#434651]">
                PHIÊN BẢN NGUỒN
              </span>
              <select
                value={sourceVersionId}
                disabled={sourceKind === "SYSTEM"}
                onChange={(event) => setSourceVersionId(event.target.value)}
                className={fieldClass}
              >
                {sourceKind === "SYSTEM" ? (
                  <option value={sourceVersionId}>
                    Phiên bản {systemTemplate?.latestVersion?.versionNumber ?? 1} · Mẫu hệ thống
                  </option>
                ) : versions.map((version) => (
                  <option key={version.id} value={version.id}>
                    Phiên bản {version.versionNumber} ·{" "}
                    {version.status === "DRAFT"
                      ? "Bản nháp"
                      : sourceRuleSet?.isActive === false
                        ? "Dừng hoạt động"
                        : "Hoạt động"}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {visibleError ? (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-[#ffdad6] p-3 text-sm text-[#93000a]"
            >
              {visibleError}
            </p>
          ) : null}

          <div className="mt-5 flex items-center justify-between gap-3">
            <h3 className="font-semibold">
              Chọn tiêu chí ({selectedIds.length}/{sourceCriteria.length})
            </h3>
            {sourceCriteria.length ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  setSelectedIds(
                    allSelected
                      ? []
                      : sourceCriteria.map((criterion) => criterion.id),
                  )
                }
                className="h-9 text-[#002b6b]"
              >
                {allSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
              </Button>
            ) : null}
          </div>

          {isLoading ? (
            <DetailSkeleton className="mt-3 bg-[#f7f9fc]" label="Đang tải tiêu chí nguồn" />
          ) : sourceCriteria.length ? (
            <div className="mt-3 grid gap-3">
              {sourceCriteria.map((criterion) => {
                const checked = selectedIds.includes(criterion.id);
                return (
                  <CriterionCopyItemCard
                    key={criterion.id}
                    criterion={criterion}
                    checked={checked}
                    categoryLabel={
                      criterion.categoryCode
                        ? criterionLabels.get(criterion.categoryCode)
                        : undefined
                    }
                    criterionTypeLabel={
                      criterion.criterionTypeCode
                        ? criterionLabels.get(criterion.criterionTypeCode)
                        : undefined
                    }
                    onToggleSelect={() =>
                      setSelectedIds((current) =>
                        checked
                          ? current.filter((id) => id !== criterion.id)
                          : [...current, criterion.id],
                      )
                    }
                  />
                );
              })}
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-[#c4c6d2] p-5 text-center text-sm text-[#434651]">
              Bộ hoặc phiên bản này chưa có tiêu chí cũ để sao chép.
            </p>
          )}
        </div>

        <footer className="flex flex-col-reverse gap-3 border-t border-[#e0e3e6] bg-[#f7f9fc] p-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={isCopying}
            onClick={onClose}
            className="h-10"
          >
            Hủy
          </Button>
          <Button
            type="button"
            disabled={isCopying || selectedIds.length === 0}
            onClick={() => void submit()}
            className="h-10 bg-[#002b6b] text-white hover:bg-[#1a428a]"
          >
            {isCopying ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            Sao chép {selectedIds.length || ""} tiêu chí
          </Button>
        </footer>
      </section>
    </div>
  );
}
