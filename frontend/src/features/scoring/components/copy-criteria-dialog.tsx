"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Copy,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
  X,
  AlertTriangle,
  BookOpenCheck,
  CircleCheck,
  Eye,
  FileQuestion,
  RefreshCw,
  Award,
  Medal,
  Trophy,
  CheckSquare,
  Square,
  HeartHandshake,
  Users,
  BookOpen,
  Dumbbell,
  Activity,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  CardGridSkeleton,
  DetailSkeleton,
  Skeleton,
  TableSkeleton,
} from "@/components/ui/skeleton";
import { getApiErrorMessage } from "@/lib/api-error";
import { useAuthSession } from "@/features/auth/components/auth-session-provider";
import {
  getCriteriaProfile,
  getCriteriaProfiles,
} from "@/features/programs/api/programs.api";
import { CriteriaProfileDetailDialog } from "@/features/programs/components/criteria-profile-detail-dialog";
import { criteriaProfilesQueryOptions } from "@/features/programs/hooks/programs.queries";
import type {
  CriteriaProfileDetail,
  CriteriaProfileOption,
} from "@/features/programs/types/programs.types";
import {
  cloneVersion,
  copyCriteria,
  createRuleSet,
  deleteCriterion,
  listCriteria,
  listRuleSets,
  listVersions,
  publishVersion,
  saveCriterion,
  scoringErrorMessage,
} from "@/features/scoring/api/scoring.api";
import { CriterionErrorBoundary } from "@/features/scoring/components/criterion-error-boundary";
import { CriterionForm } from "@/features/scoring/components/criterion-form";
import {
  AWARD_LEVELS,
  AWARD_RANKS,
  getAwardRankIndex,
  validateCompetitionAwardConfig,
  getCompetitionAwardScores,
  withCompetitionAwardConfig,
} from "@/features/scoring/components/criterion-form/competition-award-configuration";
import {
  validateExtracurricularConfig,
  getExtracurricularScores,
  withExtracurricularConfig,
  EXTRACURRICULAR_ACTIVITIES,
} from "@/features/scoring/components/criterion-form/extracurricular-activity-configuration";
import {
  ScientificPublicationConfiguration,
  getPublicationAuthorRoleRows,
  getPublicationBaseRows,
  validateScientificPublicationConfig,
} from "@/features/scoring/components/criterion-form/scientific-publication-configuration";
import {
  criterionCatalogQueryOptions,
  criteriaQueryOptions,
  ruleSetsQueryOptions,
  scoringQueryKeys,
  systemTemplateCriteriaQueryOptions,
  systemTemplatesQueryOptions,
  versionsQueryOptions,
} from "@/features/scoring/hooks/scoring.queries";
import type {
  CriterionInput,
  CreditRegulationConfig,
  EvaluationCriterion,
  GpaIncrementConfig,
  ProfessionalTrainingConfig,
  RuleSetVersion,
  ScoringRuleInput,
  ScoringRuleSet,
} from "@/features/scoring/types/scoring.types";
import { useViewportActivation } from "@/hooks/use-viewport-activation";

const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

const metricLabels: Record<string, string> = {
  CONDUCT_SCORE: "Điểm rèn luyện",
  GPA: "Điểm trung bình",
};

function metricLabel(metricCode: string): string {
  return metricLabels[metricCode] ?? metricCode;
}

function toSystemTemplateCriterion(
  item: CriteriaProfileDetail["items"][number],
): EvaluationCriterion {
  return {
    id: item.code,
    versionId: "SYSTEM",
    code: item.code,
    categoryCode: null,
    criterionTypeCode: null,
    name: item.name,
    description: `Điều kiện: ${item.condition}. Điểm: ${item.pointsDescription}.`,
    maxScore: 0,
    weight: 1,
    fallbackScore: 0,
    gpaConfig: null,
    creditConfig: null,
    professionalTrainingConfig: null,
    rules: [],
    createdAt: "",
    updatedAt: "",
  };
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
  const ruleSets = ruleSetsQuery.data ?? [];
  const systemTemplates = systemTemplatesQuery.data ?? [];
  const systemTemplate = systemTemplates.find((item) => item.id === sourceRuleSetId);
  const sourceRuleSet = ruleSets.find((ruleSet) => ruleSet.id === sourceRuleSetId);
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
    (sourceKind === "SYSTEM"
      ? templateCriteriaQuery.isPending
      : versionsQuery.isPending || sourceCriteriaQuery.isPending);
  const queryError =
    ruleSetsQuery.error ?? systemTemplatesQuery.error ??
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
                  <label
                    key={criterion.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${checked ? "border-[#395ca5] bg-[#f4f7ff]" : "border-[#c4c6d2] bg-white"}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedIds((current) =>
                          checked
                            ? current.filter((id) => id !== criterion.id)
                            : [...current, criterion.id],
                        )
                      }
                      className="mt-1 size-4 accent-[#002b6b]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">
                        {criterion.code} · {criterion.name}
                      </span>
                      <span className="mt-1 block text-[13px] text-[#434651]">
                        {criterion.description || "Không có mô tả."}
                      </span>
                      <span className="mt-2 block text-[12px] text-[#747782]">
                        {criterion.rules.length} quy tắc · Điểm tối đa{" "}
                        {criterion.maxScore} · Trọng số {criterion.weight}
                      </span>
                    </span>
                  </label>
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
