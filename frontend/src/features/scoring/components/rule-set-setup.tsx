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
import { getApiErrorMessage } from "@/features/auth/api/auth.api";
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

export function RuleSetSetup({
  onCreated,
  onCancel,
}: {
  onCreated: (ruleSet: ScoringRuleSet) => Promise<void>;
  onCancel?: () => void;
}) {
  const [applicableCohort, setApplicableCohort] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reuseEnabled, setReuseEnabled] = useState(false);
  const [sourceRuleSets, setSourceRuleSets] = useState<ScoringRuleSet[]>([]);
  const [systemProfiles, setSystemProfiles] = useState<CriteriaProfileOption[]>(
    [],
  );
  const [sourceKind, setSourceKind] = useState<"RULE_SET" | "SYSTEM">("SYSTEM");
  const [systemProfile, setSystemProfile] =
    useState<CriteriaProfileDetail | null>(null);
  const [sourceVersions, setSourceVersions] = useState<RuleSetVersion[]>([]);
  const [sourceCriteria, setSourceCriteria] = useState<EvaluationCriterion[]>(
    [],
  );
  const [sourceRuleSetId, setSourceRuleSetId] = useState("");
  const [sourceVersionId, setSourceVersionId] = useState("");
  const [selectedCriterionIds, setSelectedCriterionIds] = useState<string[]>(
    [],
  );
  const [loadingSources, setLoadingSources] = useState(false);
  const [sourcesLoaded, setSourcesLoaded] = useState(false);

  useEffect(() => {
    if (!reuseEnabled || sourcesLoaded) return;
    setLoadingSources(true);
    Promise.all([listRuleSets(), getCriteriaProfiles()])
      .then(([ruleSets, profiles]) => {
        const validProfiles = profiles.filter(
          (profile) => profile.validationStatus === "VALID",
        );
        setSourceRuleSets(ruleSets.filter((ruleSet) => ruleSet.isActive));
        setSystemProfiles(validProfiles);
        if (validProfiles[0]) {
          setSourceKind("SYSTEM");
          setSourceRuleSetId(validProfiles[0].id);
        } else {
          setSourceKind("RULE_SET");
          setSourceRuleSetId(ruleSets.find((ruleSet) => ruleSet.isActive)?.id ?? "");
        }
      })
      .catch((cause) => setError(scoringErrorMessage(cause)))
      .finally(() => {
        setSourcesLoaded(true);
        setLoadingSources(false);
      });
  }, [reuseEnabled, sourcesLoaded]);

  useEffect(() => {
    setSourceVersions([]);
    setSourceVersionId("");
    setSourceCriteria([]);
    setSelectedCriterionIds([]);
    setSystemProfile(null);
    if (!reuseEnabled || !sourceRuleSetId) return;
    setLoadingSources(true);
    if (sourceKind === "SYSTEM") {
      getCriteriaProfile(sourceRuleSetId)
        .then((profile) => {
          setSystemProfile(profile);
          setSourceCriteria(profile.items.map(toSystemTemplateCriterion));
        })
        .catch((cause) => setError(getApiErrorMessage(cause)))
        .finally(() => setLoadingSources(false));
      return;
    }
    listVersions(sourceRuleSetId)
      .then((items) => {
        setSourceVersions(items);
        setSourceVersionId(items[0]?.id ?? "");
      })
      .catch((cause) => setError(scoringErrorMessage(cause)))
      .finally(() => setLoadingSources(false));
  }, [reuseEnabled, sourceKind, sourceRuleSetId]);

  useEffect(() => {
    setSourceCriteria([]);
    setSelectedCriterionIds([]);
    if (!reuseEnabled || sourceKind === "SYSTEM" || !sourceVersionId) return;
    setLoadingSources(true);
    listCriteria(sourceVersionId)
      .then(setSourceCriteria)
      .catch((cause) => setError(scoringErrorMessage(cause)))
      .finally(() => setLoadingSources(false));
  }, [reuseEnabled, sourceKind, sourceVersionId]);

  const allSourceCriteriaSelected =
    sourceCriteria.length > 0 &&
    sourceCriteria.every((criterion) =>
      selectedCriterionIds.includes(criterion.id),
    );

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        try {
          const ruleSet = await createRuleSet({
            programId: `K${applicableCohort}`,
            name,
            description,
            reuseCriterionIds:
              reuseEnabled && sourceKind === "RULE_SET"
                ? selectedCriterionIds
                : [],
            systemCriteriaProfileId:
              reuseEnabled && sourceKind === "SYSTEM"
                ? sourceRuleSetId
                : undefined,
            systemCriterionCodes:
              reuseEnabled && sourceKind === "SYSTEM"
                ? selectedCriterionIds
                : undefined,
          });
          await onCreated(ruleSet);
        } catch (cause) {
          setError(scoringErrorMessage(cause));
        } finally {
          setSaving(false);
        }
      }}
      className="mx-auto mt-8 max-w-4xl rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
    >
      <h2 className="text-lg font-semibold">Khởi tạo bộ tiêu chí</h2>
      <p className="mt-1 text-sm text-[#434651]">
        Tạo bộ quy tắc đầu tiên cho chương trình thuộc phạm vi của bạn.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label>
          <span className="mb-1.5 block text-[12px] font-semibold">
            TÊN DỰ KIẾN <span className="text-[#ba1a1a]">*</span>
          </span>
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Bộ tiêu chí cho KSTN K18"
            className={fieldClass}
          />
        </label>
        <label>
          <span className="mb-1.5 block text-[12px] font-semibold">
            KHÓA ÁP DỤNG <span className="text-[#ba1a1a]">*</span>
          </span>
          <span className="flex h-10 overflow-hidden rounded-lg border border-[#c4c6d2] bg-white focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20">
            <span
              aria-hidden="true"
              className="flex items-center border-r border-[#c4c6d2] bg-[#f7f9fc] px-3 text-sm font-semibold text-[#002b6b]"
            >
              K
            </span>
            <input
              required
              value={applicableCohort}
              onChange={(event) =>
                setApplicableCohort(event.target.value.replace(/\D/g, ""))
              }
              inputMode="numeric"
              pattern="[0-9]+"
              placeholder="18"
              aria-label="Số khóa áp dụng"
              className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
            />
          </span>
          <span className="mt-1 block text-xs text-[#747782]">
            Nhập số khóa, ví dụ 18 tương ứng K18.
          </span>
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1.5 block text-[12px] font-semibold">MÔ TẢ</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            className={`${fieldClass} h-auto py-2`}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#ba1a1a]">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={onCancel}
            className="h-10"
          >
            Hủy
          </Button>
        ) : null}
        <Button
          type="submit"
          disabled={saving}
          className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
        >
          {saving ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <Plus aria-hidden="true" />
          )}
          Tạo bộ tiêu chí
        </Button>
      </div>

      <section className="mt-6 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={reuseEnabled}
            onChange={(event) => {
              setReuseEnabled(event.target.checked);
              if (!event.target.checked) setSelectedCriterionIds([]);
            }}
            className="mt-1 size-4 accent-[#002b6b]"
          />
          <span>
            <span className="block text-sm font-semibold text-[#002b6b]">
              Dùng lại các tiêu chí cũ
            </span>
            <span className="mt-1 block text-[13px] text-[#434651]">
              Tùy chọn. Chọn tiêu chí của bạn hoặc mẫu hệ thống để sao chép vào
              bộ mới trước khi tiếp tục chỉnh sửa.
            </span>
          </span>
        </label>

        {reuseEnabled ? (
          <div className="mt-4 border-t border-[#d9e2ff] pt-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-[12px] font-semibold">
                  BỘ TIÊU CHÍ NGUỒN
                </span>
                <select
                  value={
                    sourceRuleSetId ? `${sourceKind}:${sourceRuleSetId}` : ""
                  }
                  onChange={(event) => {
                    const [kind, id] = event.target.value.split(":", 2);
                    setSourceKind(kind === "SYSTEM" ? "SYSTEM" : "RULE_SET");
                    setSourceRuleSetId(id ?? "");
                  }}
                  className={fieldClass}
                >
                  <option value="">Chọn bộ tiêu chí nguồn</option>
                  {systemProfiles.length ? (
                    <optgroup label="Mẫu hệ thống">
                      {systemProfiles.map((profile) => (
                        <option key={profile.id} value={`SYSTEM:${profile.id}`}>
                          {profile.title} · Năm {profile.universityYear}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  {sourceRuleSets.length ? (
                    <optgroup label="Bộ tiêu chí của bạn">
                      {sourceRuleSets.map((ruleSet) => (
                        <option
                          key={ruleSet.id}
                          value={`RULE_SET:${ruleSet.id}`}
                        >
                          {ruleSet.name} · {ruleSet.programId}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
              </label>
              <label>
                <span className="mb-1.5 block text-[12px] font-semibold">
                  PHIÊN BẢN NGUỒN
                </span>
                {sourceKind === "SYSTEM" ? (
                  <select
                    value={systemProfile?.versionCode ?? ""}
                    disabled
                    className={fieldClass}
                  >
                    <option value={systemProfile?.versionCode ?? ""}>
                      {systemProfile
                        ? `Phiên bản ${systemProfile.versionCode} · Hệ thống`
                        : "Chọn bộ tiêu chí nguồn"}
                    </option>
                  </select>
                ) : (
                  <select
                    value={sourceVersionId}
                    onChange={(event) => setSourceVersionId(event.target.value)}
                    className={fieldClass}
                  >
                    {sourceVersions.map((version) => (
                      <option key={version.id} value={version.id}>
                        Phiên bản {version.versionNumber} ·{" "}
                        {version.status === "PUBLISHED"
                          ? "Hoạt động"
                          : "Bản nháp"}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">
                Chọn tiêu chí ({selectedCriterionIds.length}/
                {sourceCriteria.length})
              </p>
              {sourceCriteria.length ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    setSelectedCriterionIds(
                      allSourceCriteriaSelected
                        ? []
                        : sourceCriteria.map((criterion) => criterion.id),
                    )
                  }
                  className="h-9 text-[#002b6b]"
                >
                  {allSourceCriteriaSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                </Button>
              ) : null}
            </div>

            {loadingSources ? (
              <DetailSkeleton className="mt-3 bg-white" label="Đang tải tiêu chí nguồn" />
            ) : sourceCriteria.length ? (
              <div className="mt-3 grid max-h-72 gap-2 overflow-y-auto pr-1">
                {sourceCriteria.map((criterion) => {
                  const checked = selectedCriterionIds.includes(criterion.id);
                  return (
                    <label
                      key={criterion.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${checked ? "border-[#395ca5] bg-white" : "border-[#c4c6d2] bg-[#f7f9fc]"}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedCriterionIds((current) =>
                            checked
                              ? current.filter((id) => id !== criterion.id)
                              : [...current, criterion.id],
                          )
                        }
                        className="mt-1 size-4 accent-[#002b6b]"
                      />
                      <span>
                        <span className="block text-sm font-semibold">
                          {criterion.code} · {criterion.name}
                        </span>
                        {sourceKind === "SYSTEM" ? (
                          <span className="mt-1 block text-[12px] text-[#434651]">
                            {
                              systemProfile?.items.find(
                                (item) => item.code === criterion.code,
                              )?.condition
                            }
                          </span>
                        ) : (
                          <span className="mt-1 block text-[12px] text-[#434651]">
                            {criterion.rules.length} quy tắc · Điểm tối đa{" "}
                            {criterion.maxScore}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 rounded-lg border border-dashed border-[#c4c6d2] bg-white p-4 text-center text-sm text-[#434651]">
                Phiên bản được chọn chưa có tiêu chí để dùng lại.
              </p>
            )}
          </div>
        ) : null}
      </section>
    </form>
  );
}
