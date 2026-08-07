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

function EvaluationCriteriaManageView({
  initialRuleSetId,
  onExit,
  openReuseLibrary = false,
}: {
  initialRuleSetId?: string;
  onExit?: () => void;
  openReuseLibrary?: boolean;
}) {
  const { user } = useAuthSession();
  const queryClient = useQueryClient();
  const [selectedRuleSetId, setSelectedRuleSetId] = useState(
    initialRuleSetId ?? "",
  );
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const [editing, setEditing] = useState<EvaluationCriterion | null>(null);
  const [previewing, setPreviewing] = useState<EvaluationCriterion | null>(null);
  const [showReuseLibrary, setShowReuseLibrary] = useState(openReuseLibrary);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState<{
    error: boolean;
    text: string;
  } | null>(null);

  const [isScrollable, setIsScrollable] = useState(false);
  useEffect(() => {
    const checkScrollable = () => {
      setIsScrollable(
        document.documentElement.scrollHeight >
          document.documentElement.clientHeight + 100,
      );
    };
    checkScrollable();
    window.addEventListener("resize", checkScrollable);
    const observer = new MutationObserver(checkScrollable);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener("resize", checkScrollable);
      observer.disconnect();
    };
  }, []);

  const canManage = user.roleCodes.some((roleCode) =>
    ["MAJOR_HEAD", "FACULTY_ADMINISTRATOR"].includes(roleCode),
  );
  const ruleSetsQuery = useQuery(ruleSetsQueryOptions(canManage));
  const ruleSets = ruleSetsQuery.data ?? [];
  const criterionCatalogQuery = useQuery(criterionCatalogQueryOptions());
  const criterionCatalog = criterionCatalogQuery.data ?? [];
  const versionsQuery = useQuery(versionsQueryOptions(selectedRuleSetId));
  const versions = versionsQuery.data ?? [];
  const criteriaQuery = useQuery(criteriaQueryOptions(selectedVersionId));
  const criteria = criteriaQuery.data ?? [];
  const criterionLabels = useMemo(
    () => {
      const labels = new Map<string, string>();
      criterionCatalog.forEach((category) => {
        labels.set(category.code, category.label);
        category.criterionTypes.forEach((criterionType) => {
          labels.set(criterionType.code, criterionType.label);
        });
      });
      return labels;
    },
    [criterionCatalog],
  );

  useEffect(() => {
    if (!ruleSetsQuery.data) return;

    setSelectedRuleSetId((current) =>
      ruleSets.some((item) => item.id === current)
        ? current
        : ruleSets.some((item) => item.id === initialRuleSetId)
          ? (initialRuleSetId ?? "")
          : (ruleSets[0]?.id ?? ""),
    );
  }, [initialRuleSetId, ruleSets, ruleSetsQuery.data]);

  useEffect(() => {
    if (!versionsQuery.data) return;

    setSelectedVersionId((current) =>
      versions.some((item) => item.id === current)
        ? current
        : (versions[0]?.id ?? ""),
    );
  }, [versions, versionsQuery.data]);

  const selectedVersion =
    versions.find((item) => item.id === selectedVersionId) ?? null;
  const selectedRuleSet =
    ruleSets.find((item) => item.id === selectedRuleSetId) ?? null;
  const isDraft = selectedVersion?.status === "DRAFT";
  const saveMutation = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: CriterionInput }) =>
      saveCriterion(selectedVersionId, input, id),
    onSuccess: (saved) => {
      queryClient.setQueryData<EvaluationCriterion[]>(
        scoringQueryKeys.criteria(selectedVersionId),
        (current = []) => [
          saved,
          ...current.filter((item) => item.id !== saved.id),
        ],
      );
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteCriterion,
    onSuccess: (_, id) => {
      queryClient.setQueryData<EvaluationCriterion[]>(
        scoringQueryKeys.criteria(selectedVersionId),
        (current = []) => current.filter((item) => item.id !== id),
      );
    },
  });
  const cloneMutation = useMutation({ mutationFn: cloneVersion });
  const publishMutation = useMutation({ mutationFn: publishVersion });
  const isBusy =
    saveMutation.isPending ||
    deleteMutation.isPending ||
    cloneMutation.isPending ||
    publishMutation.isPending;
  const isLoading = canManage && ruleSetsQuery.isPending;
  const queryError =
    ruleSetsQuery.error ?? versionsQuery.error ?? criteriaQuery.error;
  const visibleMessage =
    message ??
    (queryError
      ? { error: true, text: scoringErrorMessage(queryError) }
      : null);

  async function refreshSelection() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      }),
      queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.criteria(selectedVersionId),
      }),
    ]);
  }

  async function save(input: CriterionInput, id?: string) {
    try {
      await saveMutation.mutateAsync({ id, input });
      setEditing(null);
      setShowForm(false);
      setMessage({
        error: false,
        text: id ? "Đã cập nhật tiêu chí." : "Đã thêm tiêu chí.",
      });
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      });
    } catch (error) {
      throw new Error(scoringErrorMessage(error));
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Xóa tiêu chí và toàn bộ quy tắc đi kèm?")) return;
    try {
      await deleteMutation.mutateAsync(id);
      setMessage({ error: false, text: "Đã xóa tiêu chí." });
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      });
    } catch (error) {
      setMessage({ error: true, text: scoringErrorMessage(error) });
    }
  }

  async function clone() {
    try {
      const version = await cloneMutation.mutateAsync(selectedRuleSetId);
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      });
      setSelectedVersionId(version.id);
      setMessage({
        error: false,
        text: `Đã tạo bản nháp phiên bản ${version.versionNumber}.`,
      });
    } catch (error) {
      setMessage({ error: true, text: scoringErrorMessage(error) });
    }
  }

  async function publish() {
    if (
      !selectedVersion ||
      !window.confirm(
        "Sau khi công bố, phiên bản sẽ bị khóa chỉnh sửa. Tiếp tục?",
      )
    )
      return;
    try {
      const published = await publishMutation.mutateAsync(selectedVersion);
      queryClient.setQueryData<RuleSetVersion[]>(
        scoringQueryKeys.versions(selectedRuleSetId),
        (current = []) =>
          current.map((item) => (item.id === published.id ? published : item)),
      );
      setMessage({
        error: false,
        text: `Đã công bố phiên bản ${published.versionNumber}.`,
      });
    } catch (error) {
      setMessage({ error: true, text: scoringErrorMessage(error) });
      await refreshSelection();
    }
  }

  if (!canManage) {
    return (
      <Page>
        <div
          role="alert"
          className="rounded-xl border border-[#ffb4ab] bg-white p-6"
        >
          <LockKeyhole aria-hidden="true" className="size-7 text-[#ba1a1a]" />
          <h1 className="mt-3 text-xl font-semibold">
            Không có quyền cấu hình tiêu chí
          </h1>
          <p className="mt-1 text-sm text-[#434651]">
            Theo phân quyền hệ thống, chỉ Chủ nhiệm ngành hoặc Quản trị khoa
            được cấu hình tiêu chí.
          </p>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">
            CẤU HÌNH CHẤM ĐIỂM
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] font-bold leading-8 sm:text-[32px] sm:leading-10">
            Tiêu chí đánh giá động
          </h1>
          <p className="mt-1 text-sm text-[#434651]">
            Quản lý bộ quy tắc có phiên bản, kiểm tra biên và công bố an toàn.
          </p>
        </div>
        {onExit ? (
          <Button
            type="button"
            variant="outline"
            onClick={onExit}
            className="h-10 border-[#002b6b]/35 text-[#002b6b] bg-white hover:bg-[#002b6b]/5 hover:border-[#002b6b]/60 hover:text-[#002b6b] transition-all shadow-xs"
          >
            <ArrowLeft aria-hidden="true" className="mr-2 transition-transform duration-200 group-hover/button:-translate-x-1" /> Quay lại danh sách
          </Button>
        ) : selectedRuleSet ? (
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={() => void clone()}
            className="h-10"
          >
            <Copy aria-hidden="true" /> Nhân bản phiên bản
          </Button>
        ) : null}
      </div>

      {visibleMessage && (
        <div
          role={visibleMessage.error ? "alert" : "status"}
          className={`mt-5 flex items-start gap-2 rounded-lg border p-3 text-sm ${visibleMessage.error ? "border-[#ffb4ab] bg-[#ffdad6] text-[#93000a]" : "border-[#a8d5ba] bg-[#d7f5e5] text-[#0b6b3e]"}`}
        >
          {visibleMessage.error ? (
            <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden="true" className="size-5 shrink-0" />
          )}
          {visibleMessage.text}
        </div>
      )}

      {isLoading ? (
        <TableSkeleton className="mt-6" label="Đang tải tiêu chí đánh giá" rows={4} />
      ) : ruleSets.length === 0 ? (
        <RuleSetSetup
          onCreated={async () => {
            await queryClient.invalidateQueries({
              queryKey: scoringQueryKeys.ruleSets(),
            });
          }}
        />
      ) : (
        <>
          <section
            aria-label="Chọn bộ tiêu chí và phiên bản"
            className="mt-6 grid gap-4 rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] md:grid-cols-2"
          >
            <label>
              <span className="mb-1.5 block text-[12px] font-semibold text-[#434651]">
                BỘ TIÊU CHÍ
              </span>
              <select
                value={selectedRuleSetId}
                onChange={(event) => setSelectedRuleSetId(event.target.value)}
                className={fieldClass}
              >
                {ruleSets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.programId}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-[#747782]">
                {selectedRuleSet?.description}
              </span>
            </label>
            <label>
              <span className="mb-1.5 block text-[12px] font-semibold text-[#434651]">
                PHIÊN BẢN
              </span>
              {versionsQuery.isPending ? (
                <div role="status">
                  <span className="sr-only">Đang tải phiên bản tiêu chí</span>
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (
                <select
                  value={selectedVersionId}
                  onChange={(event) => setSelectedVersionId(event.target.value)}
                  className={fieldClass}
                >
                  {versions.map((item) => (
                    <option key={item.id} value={item.id}>
                      Phiên bản {item.versionNumber} ·{" "}
                      {item.status === "DRAFT" ? "Bản nháp" : "Đã công bố"}
                    </option>
                  ))}
                </select>
              )}
            </label>
          </section>

          <section
            className="mt-6 overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
            aria-labelledby="criteria-title"
          >
            <header className="flex flex-col gap-4 border-b border-[#e0e3e6] px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2
                  id="criteria-title"
                  className="font-[family-name:var(--font-hanken)] text-[24px] font-semibold leading-8 text-[#191c1e]"
                >
                  Danh sách tiêu chí
                </h2>
                <p className="mt-1 text-sm text-[#747782]">
                  {criteria.length} tiêu chí ·{" "}
                  {selectedVersion?.status === "PUBLISHED"
                    ? "Phiên bản bất biến"
                    : "Đang chỉnh sửa"}
                </p>
              </div>
              {isDraft && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowReuseLibrary(true)}
                    className="h-12 border-[#395ca5] bg-white px-4 text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    <Copy aria-hidden="true" /> Dùng lại tiêu chí cũ
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setShowForm(true);
                    }}
                    className="h-12 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
                  >
                    <Plus aria-hidden="true" /> Thêm tiêu chí
                  </Button>
                </div>
              )}
            </header>
            {versionsQuery.isPending || criteriaQuery.isPending ? (
              <DetailSkeleton label="Đang tải danh sách tiêu chí" />
            ) : criteria.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-[#434651]">
                Phiên bản chưa có tiêu chí. Hãy thêm tiêu chí đầu tiên.
              </div>
            ) : (
              <div className="grid gap-4 bg-[#f7f9fc] p-4 sm:p-5">
                {criteria.map((criterion) => (
                  <CriterionConfigurationCard
                    key={criterion.id}
                    criterion={criterion}
                    categoryLabel={criterion.categoryCode
                      ? criterionLabels.get(criterion.categoryCode)
                      : undefined}
                    criterionTypeLabel={criterion.criterionTypeCode
                      ? criterionLabels.get(criterion.criterionTypeCode)
                      : undefined}
                    existingCriteria={criteria}
                    isBusy={isBusy}
                    isDraft={isDraft}
                    isEditing={editing?.id === criterion.id}
                    onCancelEdit={() => setEditing(null)}
                    onEdit={() => setEditing(criterion)}
                    onPreview={() => setPreviewing(criterion)}
                    onRemove={() => void remove(criterion.id)}
                    onSave={save}
                  />
                ))}
              </div>
            )}
            {isDraft && (
              <footer className="flex flex-col gap-4 border-t border-[#e0e3e6] bg-[#f7f9fc] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-[13px] text-[#434651]">
                  Công bố sẽ kiểm tra lại toàn bộ overlap, gap và giá trị trùng
                  trên server.
                </p>
                <Button
                  type="button"
                  disabled={isBusy || criteria.length === 0}
                  onClick={() => void publish()}
                  className="h-12 bg-[#0b6b3e] px-4 text-white hover:bg-[#07522f]"
                >
                  {isBusy ? (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  ) : (
                    <Send aria-hidden="true" />
                  )}{" "}
                  Công bố phiên bản
                </Button>
              </footer>
            )}
          </section>
        </>
      )}
      {previewing ? (
        <CriterionScoreExampleDialog
          criterion={previewing}
          onClose={() => setPreviewing(null)}
        />
      ) : null}
      {showForm && isDraft && !editing ? (
        <CriterionFormDialog
          criterion={editing}
          existingCriteria={criteria}
          onClose={() => {
            setEditing(null);
            setShowForm(false);
          }}
          onSave={save}
        />
      ) : null}
      {showReuseLibrary && selectedVersionId ? (
        <CopyCriteriaDialog
          targetVersionId={selectedVersionId}
          onClose={() => setShowReuseLibrary(false)}
          onCopied={async (copiedCount) => {
            await refreshSelection();
            setShowReuseLibrary(false);
            setMessage({
              error: false,
              text: `Đã sao chép ${copiedCount} tiêu chí vào phiên bản nháp.`,
            });
          }}
        />
      ) : null}
      {isScrollable && onExit ? (
        <div className="mt-8 flex justify-end border-t border-[#e0e3e6]/60 pt-6">
          <Button
            type="button"
            variant="outline"
            onClick={onExit}
            className="h-10 border-[#002b6b]/35 text-[#002b6b] bg-white hover:bg-[#002b6b]/5 hover:border-[#002b6b]/60 hover:text-[#002b6b] transition-all shadow-xs"
          >
            <ArrowLeft aria-hidden="true" className="mr-2 transition-transform duration-200 group-hover/button:-translate-x-1" />
            Quay lại danh sách
          </Button>
        </div>
      ) : null}
    </Page>
  );
}

function CriterionFormDialog({
  criterion,
  existingCriteria,
  onClose,
  onSave,
}: {
  criterion: EvaluationCriterion | null;
  existingCriteria: EvaluationCriterion[];
  onClose: () => void;
  onSave: (input: CriterionInput, id?: string) => Promise<void>;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#001b3d]/45 p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={criterion ? "Chỉnh sửa tiêu chí" : "Thêm tiêu chí đánh giá"}
        onMouseDown={(event) => event.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-6xl overflow-y-auto rounded-xl"
      >
        <CriterionErrorBoundary>
          <CriterionForm
            key={criterion?.id ?? "new"}
            criterion={criterion}
            existingCriteria={existingCriteria}
            onCancel={onClose}
            onSave={onSave}
          />
        </CriterionErrorBoundary>
      </div>
    </div>
  );
}

type InlineGpaDraft = {
  config: GpaIncrementConfig;
  weight: number;
};

type InlineConductScoreDraft = {
  config: {
    additionalBonus: number;
    bonusScore: number;
    bonusThreshold: number;
    minimumScore: number;
  };
  weight: number;
};

type InlineCreditDraft = {
  config: CreditRegulationConfig;
  weight: number;
};

type InlineProfessionalTrainingDraft = {
  config: ProfessionalTrainingConfig;
  weight: number;
};

type InlineCompetitionAwardDraft = {
  value: CriterionInput;
};

type InlineExtracurricularActivityDraft = {
  value: CriterionInput;
};

type InlineScientificPublicationDraft = {
  value: CriterionInput;
};


type ConductScoreDisplayConfig = {
  additionalBonus: number | null;
  bonusScore: number;
  bonusThreshold: number | null;
  minimumScore: number | null;
};

function getInlineGpaDraft(criterion: EvaluationCriterion): InlineGpaDraft | null {
  if (!criterion.gpaConfig) return null;

  return {
    config: {
      ...criterion.gpaConfig,
      scale: criterion.gpaConfig.scale ?? (criterion.gpaConfig.maximumGpa > 4 ? 10 : 4),
    },
    weight: criterion.weight,
  };
}

function getInlineConductScoreDraft(
  criterion: EvaluationCriterion,
): InlineConductScoreDraft | null {
  const config = getConductScoreDisplayConfig(criterion);
  if (!config) return null;

  return {
    config: {
      minimumScore: config.minimumScore ?? Number.NaN,
      bonusScore: config.bonusScore,
      bonusThreshold: config.bonusThreshold ?? Number.NaN,
      additionalBonus: config.additionalBonus ?? Number.NaN,
    },
    weight: criterion.weight,
  };
}

function getInlineCreditDraft(criterion: EvaluationCriterion): InlineCreditDraft | null {
  if (!criterion.creditConfig) return null;
  return { config: { ...criterion.creditConfig }, weight: criterion.weight };
}

function getInlineProfessionalTrainingDraft(
  criterion: EvaluationCriterion,
): InlineProfessionalTrainingDraft | null {
  const config = getProfessionalTrainingDisplayConfig(criterion);
  if (!config) return null;

  return {
    config: {
      allowOnline: config.allowOnline,
      allowOffline: config.allowOffline,
      minimumDurationHours: config.minimumDurationHours ?? Number.NaN,
      baseBonusScore: config.baseBonusScore,
      additionalBonusDurationHours: config.additionalBonusDurationHours ?? Number.NaN,
      additionalBonusScore: config.additionalBonusScore ?? Number.NaN,
    },
    weight: criterion.weight,
  };
}

function getInlineCompetitionAwardDraft(
  criterion: EvaluationCriterion,
): InlineCompetitionAwardDraft | null {
  const isCompetitionAward =
    criterion.criterionTypeCode === "COMPETITION_AWARD" ||
    criterion.code === "COMPETITION_AWARD";
  if (!isCompetitionAward) return null;

  return {
    value: {
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
      code: criterion.code,
      name: criterion.name,
      description: criterion.description,
      maxScore: criterion.maxScore,
      weight: criterion.weight,
      fallbackScore: criterion.fallbackScore,
      rules: criterion.rules.map((rule) => ({
        ruleType: rule.ruleType,
        metricCode: rule.metricCode,
        minValue: rule.minValue ?? undefined,
        minInclusive: rule.minInclusive ?? undefined,
        maxValue: rule.maxValue ?? undefined,
        maxInclusive: rule.maxInclusive ?? undefined,
        categoryValue: rule.categoryValue ?? undefined,
        convertedScore: rule.convertedScore,
      })),
    },
  };
}

function getInlineExtracurricularActivityDraft(
  criterion: EvaluationCriterion,
): InlineExtracurricularActivityDraft | null {
  const isExtracurricularActivity =
    criterion.criterionTypeCode === "EXTRACURRICULAR_ACTIVITY" ||
    criterion.code === "EXTRACURRICULAR_ACTIVITY";
  if (!isExtracurricularActivity) return null;

  return {
    value: {
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
      code: criterion.code,
      name: criterion.name,
      description: criterion.description,
      maxScore: criterion.maxScore,
      weight: criterion.weight,
      fallbackScore: criterion.fallbackScore,
      rules: criterion.rules.map((rule) => ({
        ruleType: rule.ruleType,
        metricCode: rule.metricCode,
        minValue: rule.minValue ?? undefined,
        minInclusive: rule.minInclusive ?? undefined,
        maxValue: rule.maxValue ?? undefined,
        maxInclusive: rule.maxInclusive ?? undefined,
        categoryValue: rule.categoryValue ?? undefined,
        convertedScore: rule.convertedScore,
      })),
    },
  };
}

function getInlineScientificPublicationDraft(
  criterion: EvaluationCriterion,
): InlineScientificPublicationDraft | null {
  const isScientificPub =
    criterion.criterionTypeCode === "SCIENTIFIC_PUBLICATION" ||
    criterion.code === "SCIENTIFIC_PUBLICATION" ||
    criterion.rules.some(
      (r) => r.metricCode === "PUBLICATION_TYPE_STATUS" || r.metricCode === "AUTHOR_ROLE",
    );
  if (!isScientificPub) return null;

  return {
    value: {
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
      code: criterion.code,
      name: criterion.name,
      description: criterion.description,
      maxScore: criterion.maxScore,
      weight: criterion.weight,
      fallbackScore: criterion.fallbackScore,
      rules: criterion.rules.map((rule) => ({
        ruleType: rule.ruleType,
        metricCode: rule.metricCode,
        minValue: rule.minValue ?? undefined,
        minInclusive: rule.minInclusive ?? undefined,
        maxValue: rule.maxValue ?? undefined,
        maxInclusive: rule.maxInclusive ?? undefined,
        categoryValue: rule.categoryValue ?? undefined,
        convertedScore: rule.convertedScore,
      })),
    },
  };
}

function getConductScoreDisplayConfig(
  criterion: EvaluationCriterion,
): ConductScoreDisplayConfig | null {
  const conductRules = criterion.rules.filter(
    (rule) => rule.metricCode === "CONDUCT_SCORE",
  );
  if (conductRules.length === 0) return null;

  // A bonus configuration makes the base rule exclusive at its upper bound.
  // This identifies each role without depending on the order returned by the API.
  const baseRule =
    conductRules.find((rule) => rule.maxInclusive === false) ?? conductRules[0];
  const bonusRule = conductRules.find((rule) => rule !== baseRule);

  return {
    minimumScore: baseRule.minValue,
    bonusScore: baseRule.convertedScore,
    bonusThreshold: bonusRule?.minValue ?? null,
    additionalBonus: bonusRule
      ? bonusRule.convertedScore - baseRule.convertedScore
      : null,
  };
}

function getProfessionalTrainingDisplayConfig(
  criterion: EvaluationCriterion,
): {
  allowOnline: boolean;
  allowOffline: boolean;
  minimumDurationHours: number | null;
  baseBonusScore: number;
  additionalBonusDurationHours: number | null;
  additionalBonusScore: number | null;
} | null {
  if (criterion.professionalTrainingConfig) {
    const config = criterion.professionalTrainingConfig;
    return {
      allowOnline: config.allowOnline ?? true,
      allowOffline: config.allowOffline ?? true,
      minimumDurationHours: Number.isFinite(config.minimumDurationHours) ? config.minimumDurationHours : null,
      baseBonusScore: Number.isFinite(config.baseBonusScore) ? config.baseBonusScore : criterion.maxScore || 0,
      additionalBonusDurationHours: Number.isFinite(config.additionalBonusDurationHours) ? config.additionalBonusDurationHours! : null,
      additionalBonusScore: Number.isFinite(config.additionalBonusScore) ? config.additionalBonusScore! : null,
    };
  }

  const isProfessionalType =
    criterion.criterionTypeCode === "PROFESSIONAL_TRAINING" ||
    criterion.code === "PROFESSIONAL_TRAINING" ||
    criterion.name.toLowerCase().includes("bồi dưỡng");

  if (!isProfessionalType) return null;

  const trainingRules = criterion.rules;
  if (trainingRules.length > 0) {
    const baseRule =
      trainingRules.find((rule) => rule.maxInclusive === false) ?? trainingRules[0];
    const bonusRule = trainingRules.find((rule) => rule !== baseRule);

    return {
      allowOnline: true,
      allowOffline: true,
      minimumDurationHours: baseRule?.minValue ?? 0,
      baseBonusScore: baseRule?.convertedScore ?? (criterion.maxScore || 0),
      additionalBonusDurationHours: bonusRule?.minValue ?? null,
      additionalBonusScore: bonusRule
        ? bonusRule.convertedScore - (baseRule?.convertedScore ?? 0)
        : null,
    };
  }

  return {
    allowOnline: true,
    allowOffline: true,
    minimumDurationHours: 0,
    baseBonusScore: criterion.maxScore || 0,
    additionalBonusDurationHours: null,
    additionalBonusScore: null,
  };
}

function CriterionConfigurationCard({
  categoryLabel,
  criterion,
  criterionTypeLabel,
  existingCriteria,
  isBusy,
  isDraft,
  isEditing,
  onCancelEdit,
  onEdit,
  onPreview,
  onRemove,
  onSave,
}: {
  categoryLabel?: string;
  criterion: EvaluationCriterion;
  criterionTypeLabel?: string;
  existingCriteria: EvaluationCriterion[];
  isBusy: boolean;
  isDraft: boolean;
  isEditing: boolean;
  onCancelEdit: () => void;
  onEdit: () => void;
  onPreview: () => void;
  onRemove: () => void;
  onSave: (input: CriterionInput, id?: string) => Promise<void>;
}) {
  const [gpaDraft, setGpaDraft] = useState<InlineGpaDraft | null>(() =>
    getInlineGpaDraft(criterion),
  );
  const [conductDraft, setConductDraft] = useState<InlineConductScoreDraft | null>(() =>
    getInlineConductScoreDraft(criterion),
  );
  const [creditDraft, setCreditDraft] = useState<InlineCreditDraft | null>(() =>
    getInlineCreditDraft(criterion),
  );
  const [professionalTrainingDraft, setProfessionalTrainingDraft] = useState<InlineProfessionalTrainingDraft | null>(() =>
    getInlineProfessionalTrainingDraft(criterion),
  );
  const [competitionAwardDraft, setCompetitionAwardDraft] = useState<InlineCompetitionAwardDraft | null>(() =>
    getInlineCompetitionAwardDraft(criterion),
  );
  const [extracurricularActivityDraft, setExtracurricularActivityDraft] = useState<InlineExtracurricularActivityDraft | null>(() =>
    getInlineExtracurricularActivityDraft(criterion),
  );
  const [scientificPublicationDraft, setScientificPublicationDraft] = useState<InlineScientificPublicationDraft | null>(() =>
    getInlineScientificPublicationDraft(criterion),
  );
  const [inlineError, setInlineError] = useState<string | null>(null);
  const normalizedName = criterion.name.trim().toLocaleLowerCase();
  const normalizedTypeLabel = criterionTypeLabel?.trim().toLocaleLowerCase();
  const description = criterion.description?.trim();
  const showTypeLabel = Boolean(
    normalizedTypeLabel && normalizedTypeLabel !== normalizedName,
  );
  const conductScoreConfig = getConductScoreDisplayConfig(criterion);
  const professionalTrainingConfig = getProfessionalTrainingDisplayConfig(criterion);
  const isCompetitionAward =
    criterion.criterionTypeCode === "COMPETITION_AWARD" ||
    criterion.code === "COMPETITION_AWARD";
  const isExtracurricularActivity =
    criterion.criterionTypeCode === "EXTRACURRICULAR_ACTIVITY" ||
    criterion.code === "EXTRACURRICULAR_ACTIVITY";
  const isScientificPublication =
    criterion.criterionTypeCode === "SCIENTIFIC_PUBLICATION" ||
    criterion.code === "SCIENTIFIC_PUBLICATION" ||
    criterion.rules.some((r) => r.metricCode === "PUBLICATION_TYPE_STATUS" || r.metricCode === "AUTHOR_ROLE");
  const isInlineGpaEditing = isEditing && Boolean(criterion.gpaConfig);
  const isInlineConductEditing = isEditing && Boolean(conductScoreConfig);
  const isInlineCreditEditing = isEditing && Boolean(criterion.creditConfig);
  const isInlineProfessionalTrainingEditing = isEditing && Boolean(professionalTrainingConfig);
  const isInlineCompetitionAwardEditing = isEditing && isCompetitionAward;
  const isInlineExtracurricularActivityEditing = isEditing && isExtracurricularActivity;
  const isInlineScientificPublicationEditing = isEditing && isScientificPublication;
  const isInlineEditing =
    isInlineGpaEditing ||
    isInlineConductEditing ||
    isInlineCreditEditing ||
    isInlineProfessionalTrainingEditing ||
    isInlineCompetitionAwardEditing ||
    isInlineExtracurricularActivityEditing ||
    isInlineScientificPublicationEditing;

  useEffect(() => {
    if (isInlineEditing) {
      if (isInlineGpaEditing) setGpaDraft(getInlineGpaDraft(criterion));
      if (isInlineConductEditing) setConductDraft(getInlineConductScoreDraft(criterion));
      if (isInlineCreditEditing) setCreditDraft(getInlineCreditDraft(criterion));
      if (isInlineProfessionalTrainingEditing) setProfessionalTrainingDraft(getInlineProfessionalTrainingDraft(criterion));
      if (isInlineCompetitionAwardEditing) setCompetitionAwardDraft(getInlineCompetitionAwardDraft(criterion));
      if (isInlineExtracurricularActivityEditing) setExtracurricularActivityDraft(getInlineExtracurricularActivityDraft(criterion));
      if (isInlineScientificPublicationEditing) setScientificPublicationDraft(getInlineScientificPublicationDraft(criterion));
      setInlineError(null);
    }
  }, [criterion, isInlineConductEditing, isInlineCreditEditing, isInlineEditing, isInlineGpaEditing, isInlineProfessionalTrainingEditing, isInlineCompetitionAwardEditing, isInlineExtracurricularActivityEditing, isInlineScientificPublicationEditing]);

  function updateGpaDraft(patch: Partial<InlineGpaDraft["config"]>) {
    setGpaDraft((current) =>
      current ? { ...current, config: { ...current.config, ...patch } } : current,
    );
  }

  function updateConductDraft(
    patch: Partial<InlineConductScoreDraft["config"]>,
  ) {
    setConductDraft((current) =>
      current ? { ...current, config: { ...current.config, ...patch } } : current,
    );
  }

  function updateCreditDraft(patch: Partial<CreditRegulationConfig>) {
    setCreditDraft((current) =>
      current ? { ...current, config: { ...current.config, ...patch } } : current,
    );
  }

  function updateProfessionalTrainingDraft(patch: Partial<ProfessionalTrainingConfig>) {
    setProfessionalTrainingDraft((current) =>
      current ? { ...current, config: { ...current.config, ...patch } } : current,
    );
  }


  async function saveInlineGpa() {
    if (!gpaDraft) return;
    const { config } = gpaDraft;
    const scale = config.scale;

    if (!scale || !Number.isFinite(config.minimumGpa) || !Number.isFinite(config.baseScore) || !Number.isFinite(config.gpaIncrement) || !Number.isFinite(config.pointsPerIncrement)) {
      setInlineError("Vui lòng nhập đủ cấu hình GPA.");
      return;
    }
    if (config.minimumGpa >= scale) {
      setInlineError("GPA tối thiểu phải nhỏ hơn thang điểm đã chọn.");
      return;
    }
    if (config.gpaIncrement <= 0) {
      setInlineError("Đơn vị tăng GPA phải lớn hơn 0.");
      return;
    }
    if (config.baseScore < 0 || config.pointsPerIncrement < 0) {
      setInlineError("Điểm quy đổi phải là số không âm.");
      return;
    }

    const exactSteps = (scale - config.minimumGpa) / config.gpaIncrement;
    const steps = Math.round(exactSteps);
    if (Math.abs(exactSteps - steps) > 0.0000001) {
      setInlineError("Khoảng GPA phải chia hết cho đơn vị tăng GPA.");
      return;
    }

    const normalizedConfig = { ...config, scale, maximumGpa: scale };
    const maxScore = Number(
      (config.baseScore + steps * config.pointsPerIncrement).toFixed(4),
    );
    setInlineError(null);
    try {
      await onSave(
        {
          categoryCode: criterion.categoryCode ?? undefined,
          criterionTypeCode: criterion.criterionTypeCode ?? undefined,
          code: criterion.code,
          name: criterion.name,
          description: criterion.description,
          maxScore,
          weight: Number.isFinite(gpaDraft.weight) ? gpaDraft.weight : 1,
          fallbackScore: 0,
          gpaConfig: normalizedConfig,
          rules: [],
        },
        criterion.id,
      );
    } catch (error) {
      setInlineError(error instanceof Error ? error.message : "Không thể lưu tiêu chí.");
    }
  }

  async function saveInlineConduct() {
    if (!conductDraft) return;
    const { config } = conductDraft;
    const hasBonusThreshold = Number.isFinite(config.bonusThreshold);
    const hasAdditionalBonus = Number.isFinite(config.additionalBonus);

    if (!Number.isFinite(config.minimumScore) || !Number.isFinite(config.bonusScore)) {
      setInlineError("Vui lòng nhập điểm rèn luyện tối thiểu và điểm thưởng.");
      return;
    }
    if (config.minimumScore < 0 || config.minimumScore >= 100) {
      setInlineError("Điểm rèn luyện tối thiểu phải từ 0 đến dưới 100.");
      return;
    }
    if (config.bonusScore < 0) {
      setInlineError("Điểm thưởng không được là số âm.");
      return;
    }
    if (hasBonusThreshold !== hasAdditionalBonus) {
      setInlineError("Mốc đạt thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.");
      return;
    }
    if (hasBonusThreshold && (config.bonusThreshold <= config.minimumScore || config.bonusThreshold >= 100)) {
      setInlineError("Mốc đạt thưởng thêm phải lớn hơn điểm tối thiểu và nhỏ hơn 100.");
      return;
    }
    if (hasAdditionalBonus && config.additionalBonus < 0) {
      setInlineError("Điểm thưởng thêm không được là số âm.");
      return;
    }

    const hasBonusMilestone = hasBonusThreshold && hasAdditionalBonus;
    const maximumScore = hasBonusMilestone
      ? config.bonusScore + config.additionalBonus
      : config.bonusScore;
    const baseRule: ScoringRuleInput = {
      ruleType: "NUMERIC_RANGE",
      metricCode: "CONDUCT_SCORE",
      minValue: config.minimumScore,
      minInclusive: true,
      maxValue: hasBonusMilestone ? config.bonusThreshold : 100,
      maxInclusive: !hasBonusMilestone,
      convertedScore: config.bonusScore,
    };

    setInlineError(null);
    try {
      await onSave(
        {
          categoryCode: criterion.categoryCode ?? undefined,
          criterionTypeCode: criterion.criterionTypeCode ?? undefined,
          code: criterion.code,
          name: criterion.name,
          description: criterion.description,
          maxScore: maximumScore,
          weight: Number.isFinite(conductDraft.weight) ? conductDraft.weight : 1,
          fallbackScore: 0,
          gpaConfig: undefined,
          rules: hasBonusMilestone
            ? [
                baseRule,
                {
                  ruleType: "NUMERIC_RANGE",
                  metricCode: "CONDUCT_SCORE",
                  minValue: config.bonusThreshold,
                  minInclusive: true,
                  maxValue: 100,
                  maxInclusive: true,
                  convertedScore: maximumScore,
                },
              ]
            : [baseRule],
        },
        criterion.id,
      );
    } catch (error) {
      setInlineError(error instanceof Error ? error.message : "Không thể lưu tiêu chí.");
    }
  }

  async function saveInlineCredit() {
    if (!creditDraft) return;
    const { config } = creditDraft;
    const hasBonusThreshold = Number.isFinite(config.bonusCreditThreshold);
    const hasAdditionalBonus = Number.isFinite(config.additionalBonusScore);

    if (!Number.isFinite(config.minimumPassedCredits) || config.minimumPassedCredits < 0 || !Number.isFinite(config.baseBonusScore) || config.baseBonusScore < 0) {
      setInlineError("Vui lòng nhập số tín chỉ tối thiểu và điểm thưởng hợp lệ.");
      return;
    }
    if (hasBonusThreshold !== hasAdditionalBonus) {
      setInlineError("Tín chỉ thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.");
      return;
    }
    if (hasBonusThreshold && config.bonusCreditThreshold! <= config.minimumPassedCredits) {
      setInlineError("Mốc tín chỉ thưởng thêm phải lớn hơn số tín chỉ tối thiểu.");
      return;
    }
    if (hasAdditionalBonus && config.additionalBonusScore! < 0) {
      setInlineError("Điểm thưởng thêm không được là số âm.");
      return;
    }
    if (config.allowFailedCredits && (
      !Number.isFinite(config.allowedFailedCredits) || config.allowedFailedCredits! < 0 ||
      !Number.isFinite(config.penaltyPerFailedCredit) || config.penaltyPerFailedCredit! < 0
    )) {
      setInlineError("Vui lòng nhập giới hạn tín chỉ rớt và điểm trừ theo mỗi tín chỉ.");
      return;
    }

    const maximumScore = config.baseBonusScore + (hasAdditionalBonus ? config.additionalBonusScore! : 0);
    setInlineError(null);
    try {
      await onSave(
        {
          categoryCode: criterion.categoryCode ?? undefined,
          criterionTypeCode: criterion.criterionTypeCode ?? undefined,
          code: criterion.code,
          name: criterion.name,
          description: criterion.description,
          maxScore: maximumScore,
          weight: Number.isFinite(creditDraft.weight) ? creditDraft.weight : 1,
          fallbackScore: 0,
          creditConfig: config,
          rules: [],
        },
        criterion.id,
      );
    } catch (error) {
      setInlineError(error instanceof Error ? error.message : "Không thể lưu tiêu chí.");
    }
  }

  async function saveInlineProfessionalTraining() {
    if (!professionalTrainingDraft) return;
    const { config } = professionalTrainingDraft;
    const hasAdditionalHours = Number.isFinite(config.additionalBonusDurationHours);
    const hasAdditionalBonus = Number.isFinite(config.additionalBonusScore);
    if (!config.allowOnline && !config.allowOffline) {
      setInlineError("Chọn ít nhất một hình thức khóa học được chấp nhận.");
      return;
    }
    if (!Number.isFinite(config.minimumDurationHours) || config.minimumDurationHours < 0 || !Number.isFinite(config.baseBonusScore) || config.baseBonusScore < 0) {
      setInlineError("Vui lòng nhập số giờ tối thiểu và điểm thưởng hợp lệ.");
      return;
    }
    if (hasAdditionalHours !== hasAdditionalBonus) {
      setInlineError("Số giờ thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.");
      return;
    }
    if (hasAdditionalHours && config.additionalBonusDurationHours! <= config.minimumDurationHours) {
      setInlineError("Số giờ thưởng thêm phải lớn hơn số giờ tối thiểu.");
      return;
    }
    if (hasAdditionalBonus && config.additionalBonusScore! < 0) {
      setInlineError("Điểm thưởng thêm không được là số âm.");
      return;
    }
    const maxScore = config.baseBonusScore + (hasAdditionalBonus ? config.additionalBonusScore! : 0);
    setInlineError(null);
    try {
      await onSave({
        categoryCode: criterion.categoryCode ?? undefined,
        criterionTypeCode: criterion.criterionTypeCode ?? undefined,
        code: criterion.code,
        name: criterion.name,
        description: criterion.description,
        maxScore,
        weight: Number.isFinite(professionalTrainingDraft.weight) ? professionalTrainingDraft.weight : 1,
        fallbackScore: 0,
        professionalTrainingConfig: config,
        rules: [],
      }, criterion.id);
    } catch (error) {
      setInlineError(error instanceof Error ? error.message : "Không thể lưu tiêu chí.");
    }
  }

  async function saveInlineCompetitionAward() {
    if (!competitionAwardDraft) return;
    const { value: draftValue } = competitionAwardDraft;

    const validationIssues = validateCompetitionAwardConfig(draftValue);
    if (validationIssues.length > 0) {
      setInlineError(validationIssues[0]);
      return;
    }

    setInlineError(null);
    try {
      await onSave(
        draftValue,
        criterion.id,
      );
    } catch (error) {
      setInlineError(error instanceof Error ? error.message : "Không thể lưu tiêu chí.");
    }
  }

  async function saveInlineExtracurricularActivity() {
    if (!extracurricularActivityDraft) return;
    const { value: draftValue } = extracurricularActivityDraft;

    const validationIssues = validateExtracurricularConfig(draftValue);
    if (validationIssues.length > 0) {
      setInlineError(validationIssues[0]);
      return;
    }

    setInlineError(null);
    try {
      await onSave(
        draftValue,
        criterion.id,
      );
    } catch (error) {
      setInlineError(error instanceof Error ? error.message : "Không thể lưu tiêu chí.");
    }
  }

  async function saveInlineScientificPublication() {
    if (!scientificPublicationDraft) return;
    const { value: draftValue } = scientificPublicationDraft;

    const validationIssues = validateScientificPublicationConfig(draftValue);
    if (validationIssues.length > 0) {
      setInlineError(validationIssues[0]);
      return;
    }

    setInlineError(null);
    try {
      await onSave(
        draftValue,
        criterion.id,
      );
    } catch (error) {
      setInlineError(error instanceof Error ? error.message : "Không thể lưu tiêu chí.");
    }
  }

  if (
    isEditing &&
    !criterion.gpaConfig && !conductScoreConfig && !criterion.creditConfig && !professionalTrainingConfig && !isCompetitionAward && !isExtracurricularActivity && !isScientificPublication
  ) {
    return (
      <article aria-label={`Đang chỉnh sửa ${criterion.name}`}>
        <CriterionErrorBoundary>
          <CriterionForm
            key={criterion.id}
            embedded
            criterion={criterion}
            existingCriteria={existingCriteria}
            onCancel={onCancelEdit}
            onSave={onSave}
          />
        </CriterionErrorBoundary>
      </article>
    );
  }

  const inlineWeight = isInlineGpaEditing
    ? gpaDraft?.weight
    : isInlineConductEditing
      ? conductDraft?.weight
      : isInlineCreditEditing
        ? creditDraft?.weight
        : isInlineProfessionalTrainingEditing
          ? professionalTrainingDraft?.weight
          : isInlineCompetitionAwardEditing
            ? competitionAwardDraft?.value.weight
            : isInlineExtracurricularActivityEditing
              ? extracurricularActivityDraft?.value.weight
              : isInlineScientificPublicationEditing
                ? scientificPublicationDraft?.value.weight
                : undefined;

  return (
    <article className="overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
      <header className="flex flex-col gap-4 border-b border-[#e0e3e6] px-5 py-4 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {categoryLabel ? (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium text-[#434651]">
                Nhóm {categoryLabel}
              </span>
            ) : null}
            {showTypeLabel ? (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium text-[#434651]">
                Loại {criterionTypeLabel}
              </span>
            ) : null}
            {isInlineEditing && inlineWeight !== undefined ? (
              <label className="flex h-7 items-center gap-1 rounded-full bg-[#f2f4f7] px-2.5 text-[11px] font-medium text-[#434651]">
                <span>Trọng số</span>
                <input
                  aria-label="Trọng số"
                  type="number"
                  step="0.1"
                  min="0"
                  value={Number.isFinite(inlineWeight) ? inlineWeight : ""}
                  onChange={(event) => {
                    const weight = event.target.value === "" ? Number.NaN : Number(event.target.value);
                    if (isInlineGpaEditing) {
                      setGpaDraft((current) => current ? { ...current, weight } : current);
                    } else if (isInlineConductEditing) {
                      setConductDraft((current) => current ? { ...current, weight } : current);
                    } else if (isInlineCreditEditing) {
                      setCreditDraft((current) => current ? { ...current, weight } : current);
                    } else if (isInlineProfessionalTrainingEditing) {
                      setProfessionalTrainingDraft((current) => current ? { ...current, weight } : current);
                    } else if (isInlineCompetitionAwardEditing) {
                      setCompetitionAwardDraft((current) => current ? { ...current, value: { ...current.value, weight } } : current);
                    } else if (isInlineExtracurricularActivityEditing) {
                      setExtracurricularActivityDraft((current) => current ? { ...current, value: { ...current.value, weight } } : current);
                    } else if (isInlineScientificPublicationEditing) {
                      setScientificPublicationDraft((current) => current ? { ...current, value: { ...current.value, weight } } : current);
                    }
                  }}
                  className="h-5 w-10 border-0 bg-transparent p-0 text-center text-[11px] font-semibold outline-none focus:ring-0"
                />
              </label>
            ) : (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium text-[#434651]">
                Trọng số {criterion.weight}
              </span>
            )}
          </div>
          <h3 className="mt-3 font-[family-name:var(--font-hanken)] text-xl font-semibold leading-6 text-[#191c1e]">
            {criterion.name}
          </h3>
          {description ? (
            <p className="mt-1 max-w-4xl text-[13px] leading-[18px] text-[#62656f]">
              {description}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onPreview}
            className="h-9 border-[#395ca5] bg-white px-3 text-[#002b6b] hover:bg-[#e9efff]"
          >
            <Calculator aria-hidden="true" className="size-4" />
            Thử tính điểm
          </Button>
          {isDraft ? (
            isInlineEditing ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={onCancelEdit}
                  className="h-9 bg-white px-3"
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    void (isInlineGpaEditing
                      ? saveInlineGpa()
                      : isInlineConductEditing
                        ? saveInlineConduct()
                        : isInlineCreditEditing
                          ? saveInlineCredit()
                          : isInlineProfessionalTrainingEditing
                            ? saveInlineProfessionalTraining()
                            : isInlineCompetitionAwardEditing
                              ? saveInlineCompetitionAward()
                              : isInlineExtracurricularActivityEditing
                                ? saveInlineExtracurricularActivity()
                                : saveInlineScientificPublication())
                  }
                  className="h-9 bg-[#002b6b] px-3 text-white hover:bg-[#1a428a]"
                >
                  {isBusy ? (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  ) : (
                    <Save aria-hidden="true" className="size-4" />
                  )}
                  {isBusy ? "Đang lưu..." : "Lưu"}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onEdit}
                  className="h-9 bg-white px-3"
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  Chỉnh sửa
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isBusy}
                  onClick={onRemove}
                  className="h-9 px-3"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  Xóa
                </Button>
              </>
            )
          ) : (
            <span className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#f2f4f7] px-3 text-[12px] font-semibold text-[#62656f]">
              <LockKeyhole aria-hidden="true" className="size-4" />
              Phiên bản đã khóa
            </span>
          )}
        </div>
      </header>

      <div className="p-5 sm:p-6">
        <CriterionConfigurationDetails
          criterion={criterion}
          conductDraft={isInlineConductEditing ? conductDraft : null}
          creditDraft={isInlineCreditEditing ? creditDraft : null}
          gpaDraft={isInlineGpaEditing ? gpaDraft : null}
          professionalTrainingDraft={
            isInlineProfessionalTrainingEditing ? professionalTrainingDraft : null
          }
          competitionAwardDraft={
            isInlineCompetitionAwardEditing ? competitionAwardDraft : null
          }
          extracurricularActivityDraft={
            isInlineExtracurricularActivityEditing ? extracurricularActivityDraft : null
          }
          scientificPublicationDraft={
            isInlineScientificPublicationEditing ? scientificPublicationDraft : null
          }
          inlineError={inlineError}
          onConductChange={updateConductDraft}
          onCreditChange={updateCreditDraft}
          onGpaChange={updateGpaDraft}
          onProfessionalTrainingChange={updateProfessionalTrainingDraft}
          onCompetitionAwardChange={(val) => setCompetitionAwardDraft({ value: val })}
          onExtracurricularActivityChange={(val) => setExtracurricularActivityDraft({ value: val })}
          onScientificPublicationChange={(val) => setScientificPublicationDraft({ value: val })}
        />
      </div>
    </article>
  );
}

function CriterionConfigurationDetails({
  competitionAwardDraft,
  conductDraft,
  creditDraft,
  criterion,
  extracurricularActivityDraft,
  gpaDraft,
  inlineError,
  onCompetitionAwardChange,
  onConductChange,
  onCreditChange,
  onExtracurricularActivityChange,
  onGpaChange,
  onProfessionalTrainingChange,
  onScientificPublicationChange,
  professionalTrainingDraft,
  scientificPublicationDraft,
}: {
  competitionAwardDraft: InlineCompetitionAwardDraft | null;
  conductDraft: InlineConductScoreDraft | null;
  creditDraft: InlineCreditDraft | null;
  criterion: EvaluationCriterion;
  extracurricularActivityDraft: InlineExtracurricularActivityDraft | null;
  gpaDraft: InlineGpaDraft | null;
  inlineError: string | null;
  onCompetitionAwardChange: (val: CriterionInput) => void;
  onConductChange: (patch: Partial<InlineConductScoreDraft["config"]>) => void;
  onCreditChange: (patch: Partial<CreditRegulationConfig>) => void;
  onExtracurricularActivityChange: (val: CriterionInput) => void;
  onGpaChange: (patch: Partial<GpaIncrementConfig>) => void;
  onProfessionalTrainingChange: (patch: Partial<ProfessionalTrainingConfig>) => void;
  onScientificPublicationChange: (val: CriterionInput) => void;
  professionalTrainingDraft: InlineProfessionalTrainingDraft | null;
  scientificPublicationDraft: InlineScientificPublicationDraft | null;
}) {
  const conductScoreConfig = getConductScoreDisplayConfig(criterion);
  const professionalTrainingConfig = getProfessionalTrainingDisplayConfig(criterion);

  const isCompetitionAward =
    criterion.criterionTypeCode === "COMPETITION_AWARD" ||
    criterion.code === "COMPETITION_AWARD";

  const isExtracurricularActivity =
    criterion.criterionTypeCode === "EXTRACURRICULAR_ACTIVITY" ||
    criterion.code === "EXTRACURRICULAR_ACTIVITY";

  const isScientificPublication =
    criterion.criterionTypeCode === "SCIENTIFIC_PUBLICATION" ||
    criterion.code === "SCIENTIFIC_PUBLICATION" ||
    criterion.rules.some((r) => r.metricCode === "PUBLICATION_TYPE_STATUS" || r.metricCode === "AUTHOR_ROLE");

  if (isScientificPublication) {
    return (
      <ScientificPublicationDetails
        criterion={criterion}
        draftValue={scientificPublicationDraft?.value ?? null}
        onChange={onScientificPublicationChange}
        inlineError={inlineError}
      />
    );
  }

  if (isExtracurricularActivity) {
    return (
      <ExtracurricularActivityDetails
        criterion={criterion}
        draftValue={extracurricularActivityDraft?.value ?? null}
        onChange={onExtracurricularActivityChange}
        inlineError={inlineError}
      />
    );
  }

  if (isCompetitionAward) {
    return (
      <CompetitionAwardDetails
        criterion={criterion}
        draftValue={competitionAwardDraft?.value ?? null}
        onChange={onCompetitionAwardChange}
        inlineError={inlineError}
      />
    );
  }

  if (criterion.gpaConfig) {
    const config = gpaDraft?.config ?? criterion.gpaConfig;
    const { baseScore, gpaIncrement, maximumGpa, minimumGpa, pointsPerIncrement } = config;
    const scale =
      config.scale ?? (maximumGpa > 4 ? 10 : 4);

    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {gpaDraft ? (
            <>
              <EditableGpaMinimumField
                minimumGpa={minimumGpa}
                scale={scale}
                onChange={onGpaChange}
              />
              <EditableConfigurationField
                label="ĐIỂM TẠI GPA TỐI THIỂU"
                value={baseScore}
                onChange={(value) => onGpaChange({ baseScore: value })}
              />
              <EditableConfigurationField
                label="ĐƠN VỊ TĂNG GPA"
                value={gpaIncrement}
                step="0.01"
                onChange={(value) => onGpaChange({ gpaIncrement: value })}
              />
              <EditableConfigurationField
                label="ĐIỂM QUY ĐỔI MỖI ĐƠN VỊ"
                value={pointsPerIncrement}
                onChange={(value) => onGpaChange({ pointsPerIncrement: value })}
              />
            </>
          ) : (
            <>
              <ConfigurationField label="GPA TỐI THIỂU" value={`${minimumGpa} /${scale}`} />
              <ConfigurationField
                label="ĐIỂM TẠI GPA TỐI THIỂU"
                value={`${baseScore} điểm`}
              />
              <ConfigurationField label="ĐƠN VỊ TĂNG GPA" value={gpaIncrement} />
              <ConfigurationField
                label="ĐIỂM QUY ĐỔI MỖI ĐƠN VỊ"
                value={`${pointsPerIncrement} điểm`}
              />
            </>
          )}
        </dl>
        <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
          Sinh viên đạt GPA {minimumGpa} nhận {baseScore} điểm quy đổi. Sau đó,
          cứ mỗi {gpaIncrement} GPA tăng thêm sẽ được cộng {pointsPerIncrement} điểm,
          áp dụng đến GPA {maximumGpa}.
        </p>
        {inlineError ? (
          <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">
            {inlineError}
          </p>
        ) : null}
      </section>
    );
  }

  if (conductDraft) {
    const { config } = conductDraft;
    const hasBonusMilestone =
      Number.isFinite(config.bonusThreshold) && Number.isFinite(config.additionalBonus);

    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <EditableConfigurationField
            label="ĐIỂM RÈN LUYỆN TỐI THIỂU"
            value={config.minimumScore}
            onChange={(minimumScore) => onConductChange({ minimumScore })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG"
            value={config.bonusScore}
            onChange={(bonusScore) => onConductChange({ bonusScore })}
          />
          <EditableConfigurationField
            label="MỐC ĐẠT THƯỞNG THÊM"
            value={config.bonusThreshold}
            onChange={(bonusThreshold) => onConductChange({ bonusThreshold })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG THÊM"
            value={config.additionalBonus}
            onChange={(additionalBonus) => onConductChange({ additionalBonus })}
          />
        </dl>
        <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
          {hasBonusMilestone ? (
            <>
              Sinh viên đạt từ {config.minimumScore} đến dưới {config.bonusThreshold} điểm rèn luyện nhận {config.bonusScore} điểm quy đổi.
              Từ {config.bonusThreshold} điểm trở lên nhận thêm {config.additionalBonus} điểm, tổng cộng {config.bonusScore + config.additionalBonus} điểm quy đổi.
            </>
          ) : (
            <>Nhập cả mốc đạt thưởng thêm và điểm thưởng thêm để áp dụng mức thưởng này.</>
          )}
        </p>
        {inlineError ? (
          <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">
            {inlineError}
          </p>
        ) : null}
      </section>
    );
  }

  if (conductScoreConfig) {
    const {
      additionalBonus,
      bonusScore,
      bonusThreshold,
      minimumScore,
    } = conductScoreConfig;
    const hasBonusMilestone = bonusThreshold !== null && additionalBonus !== null;
    const minimumRange = minimumScore === null ? "chưa cấu hình" : `${minimumScore} /100`;

    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <ConfigurationField label="ĐIỂM RÈN LUYỆN TỐI THIỂU" value={minimumRange} />
          <ConfigurationField label="ĐIỂM THƯỞNG" value={`${bonusScore} điểm`} />
          {hasBonusMilestone ? (
            <>
              <ConfigurationField
                label="MỐC ĐẠT THƯỞNG THÊM"
                value={`${bonusThreshold} /100`}
              />
              <ConfigurationField
                label="ĐIỂM THƯỞNG THÊM"
                value={`${additionalBonus} điểm`}
              />
            </>
          ) : null}
        </dl>
        <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
          {hasBonusMilestone ? (
            <>
              Sinh viên đạt từ {minimumScore} đến dưới {bonusThreshold} điểm rèn luyện nhận {bonusScore} điểm quy đổi.
              Từ {bonusThreshold} điểm trở lên nhận thêm {additionalBonus} điểm, tổng cộng {bonusScore + additionalBonus} điểm quy đổi.
            </>
          ) : (
            <>Sinh viên đạt từ {minimumScore} điểm rèn luyện nhận {bonusScore} điểm quy đổi.</>
          )}
        </p>
      </section>
    );
  }

  if (criterion.creditConfig) {
    return (
      <CreditRegulationDetails
        config={creditDraft?.config ?? criterion.creditConfig}
        criterion={criterion}
        inlineError={creditDraft ? inlineError : null}
        isEditing={Boolean(creditDraft)}
        onChange={onCreditChange}
      />
    );
  }

  if (professionalTrainingConfig || professionalTrainingDraft) {
    const config = professionalTrainingDraft?.config ?? professionalTrainingConfig!;
    return (
      <ProfessionalTrainingDetails
        config={config}
        criterion={criterion}
        inlineError={professionalTrainingDraft ? inlineError : null}
        isEditing={Boolean(professionalTrainingDraft)}
        onChange={onProfessionalTrainingChange}
      />
    );
  }

  if (criterion.rules.length) {
    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <div>
          <h4 className="text-sm font-semibold text-[#191c1e]">
            Giới hạn và cách tổng hợp điểm
          </h4>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <ConfigurationField
              label="Điểm quy đổi tối đa"
              value={`${criterion.maxScore} điểm`}
            />
            <ConfigurationField label="Hệ số trọng số" value={criterion.weight} />
            <ConfigurationField
              label="Điểm khi không khớp quy tắc"
              value={`${criterion.fallbackScore} điểm`}
            />
          </dl>
        </div>

        <div className="mt-5 border-t border-[#e0e3e6] pt-5">
          <h4 className="text-sm font-semibold text-[#191c1e]">
            Điều kiện quy đổi ({criterion.rules.length} quy tắc)
          </h4>
        </div>
        <ol className="mt-3 grid gap-3">
          {criterion.rules.map((rule, index) => (
            <li
              key={rule.id}
              className="rounded-lg border border-[#e0e3e6] bg-white p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[#002b6b]">
                  Quy tắc {index + 1}
                </p>
                <span className="rounded-full bg-[#d9e2ff] px-2.5 py-1 text-[12px] font-semibold text-[#1c448c]">
                  {rule.convertedScore} điểm
                </span>
              </div>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
                <ConfigurationField
                  label="Loại quy tắc"
                  value={ruleTypeLabel(rule.ruleType)}
                />
                <ConfigurationField label="Dữ liệu đầu vào" value={metricLabel(rule.metricCode)} />
                {rule.ruleType === "NUMERIC_RANGE" ? (
                  <>
                    <ConfigurationField label="Cận dưới" value={rule.minValue ?? "Không giới hạn"} />
                    <ConfigurationField
                      label="Tính cận dưới"
                      value={rule.minInclusive ? "Có" : "Không"}
                    />
                    <ConfigurationField label="Cận trên" value={rule.maxValue ?? "Không giới hạn"} />
                    <ConfigurationField
                      label="Tính cận trên"
                      value={rule.maxInclusive ? "Có" : "Không"}
                    />
                  </>
                ) : (
                  <ConfigurationField
                    label="Giá trị so khớp"
                    value={rule.categoryValue || "Chưa cấu hình"}
                  />
                )}
              </dl>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
      <h4 className="text-sm font-semibold text-[#191c1e]">
        Cấu hình tính điểm
      </h4>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        <ConfigurationField
          label="Điểm quy đổi tối đa"
          value={`${criterion.maxScore} điểm`}
        />
        <ConfigurationField label="Hệ số trọng số" value={criterion.weight} />
        <ConfigurationField
          label="Điểm khi không có quy tắc phù hợp"
          value={`${criterion.fallbackScore} điểm`}
        />
      </dl>
      <p className="mt-3 rounded-lg border border-[#e7c76b] bg-[#fff9e8] px-3 py-2.5 text-[13px] leading-[18px] text-[#66572d]">
        Tiêu chí này chưa có công thức hoặc quy tắc quy đổi cụ thể. Mọi dữ liệu đầu vào
        hiện áp dụng điểm khi không có quy tắc phù hợp.
      </p>
    </section>
  );
}

function CreditRegulationDetails({
  config,
  criterion,
  inlineError,
  isEditing,
  onChange,
}: {
  config: CreditRegulationConfig;
  criterion: EvaluationCriterion;
  inlineError: string | null;
  isEditing: boolean;
  onChange: (patch: Partial<CreditRegulationConfig>) => void;
}) {
  const hasBonusMilestone =
    Number.isFinite(config.bonusCreditThreshold) &&
    Number.isFinite(config.additionalBonusScore);
  const hasFailedCreditConfig =
    config.allowFailedCredits &&
    Number.isFinite(config.allowedFailedCredits) &&
    Number.isFinite(config.penaltyPerFailedCredit);
  const additionalBonusScore = config.additionalBonusScore ?? 0;

  if (isEditing) {
    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <EditableConfigurationField
            label="TÍN CHỈ TỐI THIỂU"
            value={config.minimumPassedCredits}
            onChange={(minimumPassedCredits) => onChange({ minimumPassedCredits })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG"
            value={config.baseBonusScore}
            onChange={(baseBonusScore) => onChange({ baseBonusScore })}
          />
          <EditableConfigurationField
            label="MỐC TÍN CHỈ THƯỞNG THÊM"
            value={config.bonusCreditThreshold ?? Number.NaN}
            onChange={(bonusCreditThreshold) => onChange({ bonusCreditThreshold })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG THÊM"
            value={config.additionalBonusScore ?? Number.NaN}
            onChange={(additionalBonusScore) => onChange({ additionalBonusScore })}
          />
        </dl>
        <div className="mt-3 rounded-lg border border-[#e0e3e6] bg-white p-3 text-[13px] text-[#273142]">
          <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#191c1e]">
            <input
              type="checkbox"
              checked={config.allowFailedCredits}
              onChange={(event) => onChange({ allowFailedCredits: event.target.checked })}
              className="size-4 accent-[#002b6b]"
            />
            Cho phép rớt môn
          </label>
          {config.allowFailedCredits ? (
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <EditableConfigurationField
                label="SỐ TÍN CHỈ CHO PHÉP RỚT"
                value={config.allowedFailedCredits ?? Number.NaN}
                onChange={(allowedFailedCredits) => onChange({ allowedFailedCredits })}
              />
              <EditableConfigurationField
                label="ĐIỂM TRỪ MỖI TÍN CHỈ RỚT"
                value={config.penaltyPerFailedCredit ?? Number.NaN}
                onChange={(penaltyPerFailedCredit) => onChange({ penaltyPerFailedCredit })}
              />
            </dl>
          ) : null}
        </div>
        {inlineError ? (
          <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">{inlineError}</p>
        ) : null}
      </section>
    );
  }

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
      <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ConfigurationField
          label="TÍN CHỈ TỐI THIỂU"
          value={`${config.minimumPassedCredits} tín chỉ`}
        />
        <ConfigurationField label="ĐIỂM THƯỞNG" value={`${config.baseBonusScore} điểm`} />
        {hasBonusMilestone ? (
          <>
            <ConfigurationField
              label="MỐC TÍN CHỈ THƯỞNG THÊM"
              value={`${config.bonusCreditThreshold} tín chỉ`}
            />
            <ConfigurationField
              label="ĐIỂM THƯỞNG THÊM"
              value={`${additionalBonusScore} điểm`}
            />
          </>
        ) : null}
      </dl>
      <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
        Sinh viên đạt từ {config.minimumPassedCredits} tín chỉ nhận {config.baseBonusScore} điểm quy đổi.
        {hasBonusMilestone ? (
          <> Từ {config.bonusCreditThreshold} tín chỉ nhận thêm {additionalBonusScore} điểm, tổng cộng {config.baseBonusScore + additionalBonusScore} điểm.</>
        ) : null}
      </p>
      <div className="mt-3 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
        <p className="font-semibold text-[#191c1e]">Điều kiện rớt môn</p>
        {hasFailedCreditConfig ? (
          <p className="mt-1">
            Được rớt tối đa {config.allowedFailedCredits} tín chỉ; mỗi tín chỉ rớt trừ {config.penaltyPerFailedCredit} điểm.
            Vượt giới hạn này, hồ sơ không đủ điều kiện xét.
          </p>
        ) : (
          <p className="mt-1">Không cho phép rớt môn.</p>
        )}
      </div>
    </section>
  );
}

function ProfessionalTrainingDetails({
  config,
  criterion,
  inlineError,
  isEditing,
  onChange,
}: {
  config: ProfessionalTrainingConfig | {
    allowOnline: boolean;
    allowOffline: boolean;
    minimumDurationHours: number | null;
    baseBonusScore: number;
    additionalBonusDurationHours: number | null;
    additionalBonusScore: number | null;
  };
  criterion: EvaluationCriterion;
  inlineError: string | null;
  isEditing: boolean;
  onChange: (patch: Partial<ProfessionalTrainingConfig>) => void;
}) {
  const courseFormats = [
    config.allowOnline ? "online" : null,
    config.allowOffline ? "offline" : null,
  ].filter((format): format is string => Boolean(format));

  const hasBonusMilestone =
    Number.isFinite(config.additionalBonusDurationHours) &&
    Number.isFinite(config.additionalBonusScore) &&
    config.additionalBonusDurationHours !== null &&
    config.additionalBonusScore !== null;
  const additionalBonusScore = config.additionalBonusScore ?? 0;
  const minimumDurationHours = Number.isFinite(config.minimumDurationHours) && config.minimumDurationHours !== null
    ? config.minimumDurationHours
    : 0;
  const baseBonusScore = Number.isFinite(config.baseBonusScore) ? config.baseBonusScore : criterion.maxScore || 0;

  if (isEditing) {
    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <EditableConfigurationField
            label="SỐ GIỜ TỐI THIỂU"
            value={config.minimumDurationHours ?? Number.NaN}
            onChange={(minimumDurationHours) => onChange({ minimumDurationHours })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG"
            value={config.baseBonusScore}
            onChange={(baseBonusScore) => onChange({ baseBonusScore })}
          />
          <EditableConfigurationField
            label="SỐ GIỜ THƯỞNG THÊM"
            value={config.additionalBonusDurationHours ?? Number.NaN}
            onChange={(additionalBonusDurationHours) => onChange({ additionalBonusDurationHours })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG THÊM"
            value={config.additionalBonusScore ?? Number.NaN}
            onChange={(additionalBonusScore) => onChange({ additionalBonusScore })}
          />
        </dl>
        <fieldset className="mt-3 rounded-lg border border-[#e0e3e6] bg-white p-3.5 text-[13px] text-[#273142]">
          <legend className="text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
            HÌNH THỨC KHÓA HỌC ĐƯỢC CHẤP NHẬN
          </legend>
          <div className="mt-2 flex flex-wrap gap-4">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[#191c1e]">
              <input
                type="checkbox"
                checked={config.allowOnline}
                onChange={(event) => onChange({ allowOnline: event.target.checked })}
                className="size-4 accent-[#002b6b]"
              />
              Khóa học online
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[#191c1e]">
              <input
                type="checkbox"
                checked={config.allowOffline}
                onChange={(event) => onChange({ allowOffline: event.target.checked })}
                className="size-4 accent-[#002b6b]"
              />
              Khóa học offline
            </label>
          </div>
        </fieldset>
        {inlineError ? (
          <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">
            {inlineError}
          </p>
        ) : null}
      </section>
    );
  }

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
      <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ConfigurationField
          label="SỐ GIỜ TỐI THIỂU"
          value={`${minimumDurationHours} giờ`}
        />
        <ConfigurationField
          label="ĐIỂM THƯỞNG"
          value={`${baseBonusScore} điểm`}
        />
        {hasBonusMilestone ? (
          <>
            <ConfigurationField
              label="SỐ GIỜ THƯỞNG THÊM"
              value={`${config.additionalBonusDurationHours} giờ`}
            />
            <ConfigurationField
              label="ĐIỂM THƯỞNG THÊM"
              value={`${additionalBonusScore} điểm`}
            />
          </>
        ) : (
          <>
            <ConfigurationField
              label="SỐ GIỜ THƯỞNG THÊM"
              value="chưa cấu hình"
            />
            <ConfigurationField
              label="ĐIỂM THƯỞNG THÊM"
              value="0 điểm"
            />
          </>
        )}
      </dl>
      <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
        {hasBonusMilestone ? (
          <>
            Sinh viên hoàn thành khóa học {courseFormats.length ? courseFormats.join(" hoặc ") : "được chấp nhận"} từ {minimumDurationHours} đến dưới {config.additionalBonusDurationHours} giờ nhận {baseBonusScore} điểm quy đổi.
            Từ {config.additionalBonusDurationHours} giờ trở lên nhận thêm {additionalBonusScore} điểm, tổng cộng {baseBonusScore + additionalBonusScore} điểm quy đổi.
          </>
        ) : (
          <>Sinh viên hoàn thành khóa học {courseFormats.length ? courseFormats.join(" hoặc ") : "được chấp nhận"} từ {minimumDurationHours} giờ nhận {baseBonusScore} điểm quy đổi.</>
        )}
      </p>
    </section>
  );
}

function ConfigurationField({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5">
      <dt className="text-[11px] font-medium leading-4 text-[#747782]">{label}</dt>
      <dd className="mt-1 break-words text-[13px] font-semibold leading-4 text-[#191c1e]">
        {value}
      </dd>
    </div>
  );
}

function EditableGpaMinimumField({
  minimumGpa,
  scale,
  onChange,
}: {
  minimumGpa: number;
  scale: 4 | 10;
  onChange: (patch: Partial<GpaIncrementConfig>) => void;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5">
      <dt className="text-[11px] font-medium leading-4 text-[#747782]">GPA TỐI THIỂU</dt>
      <dd className="mt-1 flex h-8 overflow-hidden rounded-md border border-[#c4c6d2] bg-white focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20">
        <input
          aria-label="GPA tối thiểu"
          type="number"
          step="0.01"
          min="0"
          value={Number.isFinite(minimumGpa) ? minimumGpa : ""}
          onChange={(event) =>
            onChange({
              minimumGpa:
                event.target.value === "" ? Number.NaN : Number(event.target.value),
            })
          }
          className="min-w-0 flex-1 border-0 bg-transparent px-2 text-[13px] font-semibold outline-none"
        />
        <span className="flex items-center px-1 text-[13px] font-semibold text-[#434651]">/</span>
        <select
          aria-label="Thang điểm GPA"
          value={scale}
          onChange={(event) => {
            const nextScale = Number(event.target.value) as 4 | 10;
            onChange({ scale: nextScale, maximumGpa: nextScale });
          }}
          className="w-10 border-0 border-l border-[#c4c6d2] bg-[#f2f4f7] px-1 text-center text-[13px] font-semibold text-[#434651] outline-none"
        >
          <option value={4}>4</option>
          <option value={10}>10</option>
        </select>
      </dd>
    </div>
  );
}

function EditableConfigurationField({
  label,
  onChange,
  step = "any",
  value,
}: {
  label: string;
  onChange: (value: number) => void;
  step?: string;
  value: number;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5">
      <dt className="text-[11px] font-medium leading-4 text-[#747782]">{label}</dt>
      <dd className="mt-1">
        <input
          aria-label={label}
          type="number"
          min="0"
          step={step}
          value={Number.isFinite(value) ? value : ""}
          onChange={(event) =>
            onChange(event.target.value === "" ? Number.NaN : Number(event.target.value))
          }
          className="h-8 w-full rounded-md border border-[#c4c6d2] bg-white px-2 text-[13px] font-semibold outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
        />
      </dd>
    </div>
  );
}

function CriterionScoreExampleDialog({
  criterion,
  onClose,
}: {
  criterion: EvaluationCriterion;
  onClose: () => void;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#001b3d]/45 p-4"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="criterion-example-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#c4c6d2] bg-white shadow-[0_20px_60px_rgba(0,27,61,0.25)]"
      >
        <header className="sticky top-0 flex items-start justify-between gap-4 border-b border-[#e0e3e6] bg-white p-5">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.06em] text-[#395ca5] uppercase">
              {criterion.name}
            </p>
            <h2 id="criterion-example-title" className="mt-1 text-xl font-bold">
              Ví dụ tính điểm: {criterion.name}
            </h2>
            <p className="mt-1 text-sm text-[#434651]">
              Nhập một giá trị thực tế để kiểm tra điểm quy đổi của cấu hình hiện tại.
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng ví dụ tính điểm"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <CriterionScoreExample criterion={criterion} />
      </section>
    </div>
  );
}

function CriterionScoreExample({
  criterion,
}: {
  criterion: EvaluationCriterion;
}) {
  const isGpa = Boolean(criterion.gpaConfig);
  const isCompetitionAward =
    criterion.criterionTypeCode === "COMPETITION_AWARD" ||
    criterion.code === "COMPETITION_AWARD";

  const metricCodes = [...new Set(criterion.rules.map((rule) => rule.metricCode))];
  const [metricCode, setMetricCode] = useState(metricCodes[0] ?? "");
  const [value, setValue] = useState(() => initialExampleValue(criterion));

  const [awardLevelCode, setAwardLevelCode] = useState(() => {
    const firstRule = criterion.rules[0];
    if (firstRule?.categoryValue) {
      const foundLevel = AWARD_LEVELS.find((l) =>
        firstRule.categoryValue?.toLowerCase().includes(l.label.toLowerCase()),
      );
      if (foundLevel) return foundLevel.code;
    }
    return AWARD_LEVELS[0].code;
  });

  const [awardRankId, setAwardRankId] = useState(() => {
    const firstRule = criterion.rules[0];
    if (firstRule?.categoryValue) {
      const foundRank = AWARD_RANKS.find((r) =>
        firstRule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
      );
      if (foundRank) return foundRank.id;
    }
    return AWARD_RANKS[0].id;
  });

  const activeLevel = AWARD_LEVELS.find((l) => l.code === awardLevelCode) ?? AWARD_LEVELS[0];
  const activeRank = AWARD_RANKS.find((r) => r.id === awardRankId) ?? AWARD_RANKS[0];
  const competitionAwardValue = `${activeLevel.label} - ${activeRank.label}`;

  const valueToCalculate = isCompetitionAward ? competitionAwardValue : value;

  const result = isGpa
    ? calculateGpaExample(criterion, valueToCalculate)
    : calculateRuleExample(criterion, metricCode, valueToCalculate);

  const categoryOptions = useMemo(() => {
    const options: string[] = [];
    criterion.rules.forEach((rule) => {
      if (rule.categoryValue && rule.categoryValue.trim() !== "") {
        const trimmed = rule.categoryValue.trim();
        if (!options.includes(trimmed)) {
          options.push(trimmed);
        }
      }
    });
    return options;
  }, [criterion.rules]);

  const isNumericInput = isGpa || criterion.rules.some((rule) => rule.ruleType === "NUMERIC_RANGE");

  return (
    <div className="p-5">
      <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
        {isCompetitionAward ? (
          <>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
                CẤP CUỘC THI
              </span>
              <select
                value={awardLevelCode}
                onChange={(event) => setAwardLevelCode(event.target.value)}
                className={fieldClass}
              >
                {AWARD_LEVELS.map((level) => (
                  <option key={level.code} value={level.code}>
                    {level.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
                HẠNG GIẢI / HUY CHƯƠNG
              </span>
              <select
                value={awardRankId}
                onChange={(event) => setAwardRankId(event.target.value)}
                className={fieldClass}
              >
                <optgroup label="Hạng giải">
                  {AWARD_RANKS.filter((r) => r.group === "PRIZE").map((rank) => (
                    <option key={rank.id} value={rank.id}>
                      {rank.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Huy chương">
                  {AWARD_RANKS.filter((r) => r.group === "MEDAL").map((rank) => (
                    <option key={rank.id} value={rank.id}>
                      {rank.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
          </>
        ) : (
          <>
            {metricCodes.length > 1 ? (
              <label className="block">
                <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
                  DỮ LIỆU ĐẦU VÀO
                </span>
                <select
                  value={metricCode}
                  onChange={(event) => setMetricCode(event.target.value)}
                  className={fieldClass}
                >
                  {metricCodes.map((code) => (
                    <option key={code} value={code}>{metricLabel(code)}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className={`block ${metricCodes.length > 1 ? "" : "sm:col-span-2"}`}>
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
                {isGpa ? "GPA THỰC TẾ" : "GIÁ TRỊ CẦN KIỂM TRA"}
              </span>
              {isNumericInput ? (
                <input
                  type="number"
                  step={isGpa ? "0.01" : "any"}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  className={fieldClass}
                />
              ) : categoryOptions.length > 0 ? (
                <select
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  className={fieldClass}
                >
                  {categoryOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  className={fieldClass}
                />
              )}
            </label>
          </>
        )}
      </div>

      <aside aria-live="polite" className="mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4">
        <h3 className="text-sm font-semibold text-[#002b6b]">
          {isGpa ? "Minh họa theo cấu hình hiện tại" : "Kết quả minh họa"}
        </h3>
        {isGpa && criterion.gpaConfig ? (
          <GpaScoreExplanation
            config={criterion.gpaConfig}
            gpa={Number(value)}
            result={result}
            weight={criterion.weight}
          />
        ) : (
          <>
            <p className="mt-2 text-sm leading-5 text-[#273142]">{result.explanation}</p>
            <p className="mt-3 text-lg font-semibold text-[#002b6b]">
              Điểm cuối: {result.finalScore} điểm
            </p>
          </>
        )}
      </aside>

      <p className="mt-4 text-[12px] leading-4 text-[#62656f]">
        Đây là minh họa phía giao diện dựa trên cấu hình đang lưu; khi công bố, server vẫn kiểm tra lại toàn bộ quy tắc.
      </p>
    </div>
  );
}

function GpaScoreExplanation({
  config,
  gpa,
  result,
  weight,
}: {
  config: GpaIncrementConfig;
  gpa: number;
  result: ReturnType<typeof calculateGpaExample>;
  weight: number;
}) {
  const canShowExample = Number.isFinite(gpa) && result.convertedScore !== undefined;

  return (
    <div className="mt-2 grid gap-1 text-sm leading-5 text-[#273142]">
      <p>GPA {config.minimumGpa} nhận {config.baseScore} điểm quy đổi.</p>
      <p>Mỗi tăng {config.gpaIncrement} GPA cộng thêm {config.pointsPerIncrement} điểm.</p>
      <p>
        Trọng số: (Điểm quy đổi) × (Trọng số) = <strong>Điểm cuối cùng</strong>.
      </p>
      {canShowExample ? (
        <p>
          Ví dụ GPA {gpa}: <strong>{result.convertedScore} × {weight} = {result.finalScore} điểm.</strong>
        </p>
      ) : (
        <p>{result.explanation}</p>
      )}
    </div>
  );
}

function initialExampleValue(criterion: EvaluationCriterion): string {
  if (criterion.gpaConfig) return String(criterion.gpaConfig.minimumGpa);
  const firstRule = criterion.rules[0];
  if (!firstRule) return "";
  return firstRule.ruleType === "NUMERIC_RANGE"
    ? String(firstRule.minValue ?? "")
    : (firstRule.categoryValue ?? "");
}

function calculateGpaExample(criterion: EvaluationCriterion, value: string) {
  const config = criterion.gpaConfig;
  const gpa = Number(value);
  if (!config || !Number.isFinite(gpa)) {
    return {
      explanation: "Nhập GPA hợp lệ để xem kết quả.",
      finalScore: 0,
      convertedScore: undefined,
    };
  }
  if (gpa < config.minimumGpa || gpa > config.maximumGpa) {
    const finalScore = Number((criterion.fallbackScore * criterion.weight).toFixed(4));
    return {
      explanation: `GPA phải nằm trong khoảng ${config.minimumGpa} đến ${config.maximumGpa}. Điểm cuối = ${criterion.fallbackScore} × ${criterion.weight} = ${finalScore} điểm.`,
      finalScore,
      convertedScore: undefined,
    };
  }
  const increments = Math.floor((gpa - config.minimumGpa) / config.gpaIncrement + 1e-9);
  const convertedScore = Number((config.baseScore + increments * config.pointsPerIncrement).toFixed(4));
  const finalScore = Number((convertedScore * criterion.weight).toFixed(4));
  return {
    explanation: `Điểm cuối = [${config.baseScore} + ⌊(${gpa} − ${config.minimumGpa}) / ${config.gpaIncrement}⌋ × ${config.pointsPerIncrement}] × ${criterion.weight} = [${config.baseScore} + ${increments} × ${config.pointsPerIncrement}] × ${criterion.weight} = ${finalScore} điểm.`,
    finalScore,
    convertedScore,
  };
}

function calculateRuleExample(
  criterion: EvaluationCriterion,
  metricCode: string,
  value: string,
) {
  const matchedRule = criterion.rules.find((rule) => {
    if (rule.metricCode !== metricCode) return false;
    if (rule.ruleType === "NUMERIC_RANGE") {
      const numericValue = Number(value);
      if (!Number.isFinite(numericValue) || rule.minValue === null || rule.maxValue === null) return false;
      const meetsLower = rule.minInclusive ? numericValue >= rule.minValue : numericValue > rule.minValue;
      const meetsUpper = rule.maxInclusive ? numericValue <= rule.maxValue : numericValue < rule.maxValue;
      return meetsLower && meetsUpper;
    }
    return value.trim() === (rule.categoryValue ?? "").trim();
  });
  const convertedScore = matchedRule?.convertedScore ?? criterion.fallbackScore;
  const finalScore = Number((convertedScore * criterion.weight).toFixed(4));
  return {
    explanation: matchedRule
      ? `Giá trị “${value}” khớp quy tắc ${ruleCondition(matchedRule)} và nhận ${convertedScore} điểm quy đổi; nhân trọng số ${criterion.weight}.`
      : `Không có quy tắc phù hợp cho giá trị “${value}”; áp dụng điểm mặc định ${criterion.fallbackScore}, rồi nhân trọng số ${criterion.weight}.`,
    finalScore,
    convertedScore: undefined,
  };
}

function ruleTypeLabel(
  ruleType: EvaluationCriterion["rules"][number]["ruleType"],
): string {
  if (ruleType === "NUMERIC_RANGE") return "Khoảng số";
  if (ruleType === "CATEGORY_MATCH") return "Khớp danh mục";
  return "Giá trị chính xác";
}

function ruleCondition(rule: EvaluationCriterion["rules"][number]): string {
  if (rule.ruleType !== "NUMERIC_RANGE") {
    return rule.categoryValue || "Chưa cấu hình giá trị";
  }
  const lowerOperator = rule.minInclusive ? "≤" : "<";
  const upperOperator = rule.maxInclusive ? "≤" : "<";
  return `${rule.minValue ?? "−∞"} ${lowerOperator} ${metricLabel(rule.metricCode)} ${upperOperator} ${rule.maxValue ?? "+∞"}`;
}

function CopyCriteriaDialog({
  targetVersionId,
  onClose,
  onCopied,
}: {
  targetVersionId: string;
  onClose: () => void;
  onCopied: (copiedCount: number) => Promise<void>;
}) {
  const [sourceRuleSetId, setSourceRuleSetId] = useState("");
  const [sourceVersionId, setSourceVersionId] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const ruleSetsQuery = useQuery(ruleSetsQueryOptions());
  const ruleSets = ruleSetsQuery.data ?? [];
  const versionsQuery = useQuery(versionsQueryOptions(sourceRuleSetId));
  const versions = useMemo(
    () =>
      (versionsQuery.data ?? []).filter(
        (version) => version.id !== targetVersionId,
      ),
    [targetVersionId, versionsQuery.data],
  );
  const sourceCriteriaQuery = useQuery(criteriaQueryOptions(sourceVersionId));
  const sourceCriteria = sourceCriteriaQuery.data ?? [];
  const copyMutation = useMutation({
    mutationFn: (criterionIds: string[]) =>
      copyCriteria(targetVersionId, criterionIds),
  });
  const isCopying = copyMutation.isPending;
  const isLoading =
    ruleSetsQuery.isPending ||
    versionsQuery.isPending ||
    sourceCriteriaQuery.isPending;
  const queryError =
    ruleSetsQuery.error ?? versionsQuery.error ?? sourceCriteriaQuery.error;
  const visibleError =
    error ?? (queryError ? scoringErrorMessage(queryError) : null);

  useEffect(() => {
    setSourceRuleSetId((current) =>
      ruleSets.some((item) => item.id === current)
        ? current
        : (ruleSets[0]?.id ?? ""),
    );
  }, [ruleSets]);

  useEffect(() => {
    setSelectedIds([]);
    setSourceVersionId((current) =>
      versions.some((item) => item.id === current)
        ? current
        : (versions[0]?.id ?? ""),
    );
  }, [versions]);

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
                value={sourceRuleSetId}
                onChange={(event) => setSourceRuleSetId(event.target.value)}
                className={fieldClass}
              >
                {ruleSets.map((ruleSet) => (
                  <option key={ruleSet.id} value={ruleSet.id}>
                    {ruleSet.name} · {ruleSet.programId}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-1.5 block text-[12px] font-semibold text-[#434651]">
                PHIÊN BẢN NGUỒN
              </span>
              <select
                value={sourceVersionId}
                onChange={(event) => setSourceVersionId(event.target.value)}
                className={fieldClass}
              >
                {versions.map((version) => (
                  <option key={version.id} value={version.id}>
                    Phiên bản {version.versionNumber} ·{" "}
                    {version.status === "PUBLISHED" ? "Đã công bố" : "Bản nháp"}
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

function RuleSetSetup({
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
        setSourceRuleSets(ruleSets);
        setSystemProfiles(validProfiles);
        if (validProfiles[0]) {
          setSourceKind("SYSTEM");
          setSourceRuleSetId(validProfiles[0].id);
        } else {
          setSourceKind("RULE_SET");
          setSourceRuleSetId(ruleSets[0]?.id ?? "");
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
                          ? "Đã công bố"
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

function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 pt-24 text-[#191c1e] lg:pl-16 lg:pb-10">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {children}
      </div>
    </main>
  );
}

function EvaluationCriteriaCreateView({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (ruleSet: ScoringRuleSet) => Promise<void>;
}) {
  const [isScrollable, setIsScrollable] = useState(false);
  useEffect(() => {
    const checkScrollable = () => {
      setIsScrollable(
        document.documentElement.scrollHeight >
          document.documentElement.clientHeight + 100,
      );
    };
    checkScrollable();
    window.addEventListener("resize", checkScrollable);
    const observer = new MutationObserver(checkScrollable);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener("resize", checkScrollable);
      observer.disconnect();
    };
  }, []);

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
            Cấu hình xét chọn KSTN
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] font-bold leading-9 tracking-[-0.02em] sm:text-[32px] sm:leading-10">
            Tạo bộ tiêu chí mới
          </h1>
          <p className="mt-2 text-sm leading-5 text-[#434651]">
            Sau khi khởi tạo, hệ thống sẽ mở phiên bản nháp để bạn thêm các tiêu
            chí và quy tắc.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="h-10 border-[#002b6b]/35 text-[#002b6b] bg-white hover:bg-[#002b6b]/5 hover:border-[#002b6b]/60 hover:text-[#002b6b] transition-all shadow-xs"
        >
          <ArrowLeft aria-hidden="true" className="mr-2 transition-transform duration-200 group-hover/button:-translate-x-1" />
          Quay lại danh sách
        </Button>
      </div>
      <RuleSetSetup onCancel={onCancel} onCreated={onCreated} />
      {isScrollable ? (
        <div className="mt-8 flex justify-end border-t border-[#e0e3e6]/60 pt-6">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-10 border-[#002b6b]/35 text-[#002b6b] bg-white hover:bg-[#002b6b]/5 hover:border-[#002b6b]/60 hover:text-[#002b6b] transition-all shadow-xs"
          >
            <ArrowLeft aria-hidden="true" className="mr-2 transition-transform duration-200 group-hover/button:-translate-x-1" />
            Quay lại danh sách
          </Button>
        </div>
      ) : null}
    </Page>
  );
}

function EvaluationCriteriaManagerList({
  onCreate,
  onManage,
  onReuse,
}: {
  onCreate: () => void;
  onManage: (ruleSetId: string) => void;
  onReuse: (ruleSetId: string) => void;
}) {
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const sampleSection = useViewportActivation<HTMLElement>();
  const ruleSetsQuery = useQuery(ruleSetsQueryOptions());
  const sampleProfilesQuery = useQuery(
    criteriaProfilesQueryOptions(sampleSection.isActivated),
  );
  const ruleSets = ruleSetsQuery.data ?? [];
  const sampleProfiles = sampleProfilesQuery.data ?? [];
  const isLoading = ruleSetsQuery.isPending;
  const queryError = ruleSetsQuery.error ?? sampleProfilesQuery.error;
  const error = queryError ? scoringErrorMessage(queryError) : null;

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
            Cấu hình xét chọn KSTN
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] font-bold leading-9 tracking-[-0.02em] sm:text-[32px] sm:leading-10">
            Bộ tiêu chí đánh giá
          </h1>
          <p className="mt-2 text-sm leading-5 text-[#434651]">
            Tạo bộ mới, chỉnh sửa phiên bản nháp hoặc dùng lại tiêu chí từ phiên
            bản gần nhất.
          </p>
        </div>
        <Button
          type="button"
          onClick={onCreate}
          className="h-10 shrink-0 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
        >
          <Plus aria-hidden="true" />
          Tạo bộ tiêu chí mới
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-[#ba1a1a]/30 bg-[#ffdad6] p-4 text-sm text-[#93000a]"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
            {error}
          </span>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void Promise.all([
                ruleSetsQuery.refetch(),
                sampleProfilesQuery.refetch(),
              ])
            }
            className="h-9 bg-white"
          >
            <RefreshCw aria-hidden="true" />
            Thử lại
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <CardGridSkeleton className="mt-6" label="Đang tải bộ tiêu chí" />
      ) : ruleSets.length ? (
        <section
          aria-label="Danh sách bộ tiêu chí có thể quản lý"
          className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3"
        >
          {ruleSets.map((ruleSet) => {
            const latestVersion = ruleSet.latestVersion;
            return (
              <article
                key={ruleSet.id}
                className="flex min-h-64 flex-col rounded-xl border border-[#c4c6d2]/50 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid size-11 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
                    <BookOpenCheck aria-hidden="true" className="size-5" />
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${latestVersion?.status === "PUBLISHED" ? "bg-[#e4f4e8] text-[#0b6b3e]" : "bg-[#fff3e0] text-[#735a00]"}`}
                  >
                    {latestVersion?.status === "PUBLISHED"
                      ? "Đã công bố"
                      : "Bản nháp"}
                  </span>
                </div>
                <p className="mt-4 text-[11px] font-semibold tracking-[0.06em] text-[#747782] uppercase">
                  {ruleSet.programId} · Phiên bản{" "}
                  {latestVersion?.versionNumber ?? 1}
                </p>
                <h2 className="mt-1 text-xl font-bold leading-6">
                  {ruleSet.name}
                </h2>
                <p className="mt-2 text-[13px] leading-[18px] text-[#434651]">
                  {ruleSet.description || "Chưa có mô tả cho bộ tiêu chí này."}
                </p>
                <div className="mt-auto grid gap-2 pt-5">
                  <Button
                    type="button"
                    onClick={() => onManage(ruleSet.id)}
                    className="h-10 bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    <Pencil aria-hidden="true" />
                    Quản lý và thêm tiêu chí
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onReuse(ruleSet.id)}
                    className="h-10 border-[#395ca5] text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    <Copy aria-hidden="true" />
                    Bổ sung từ tiêu chí cũ
                  </Button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white p-6 text-center">
          <BookOpenCheck aria-hidden="true" className="size-8 text-[#395ca5]" />
          <h2 className="mt-4 text-lg font-semibold">Chưa có bộ tiêu chí</h2>
          <p className="mt-2 text-sm text-[#434651]">
            Hãy tạo bộ đầu tiên để bắt đầu thêm tiêu chí và quy tắc quy đổi.
          </p>
          <Button
            type="button"
            onClick={onCreate}
            className="mt-5 h-10 bg-[#002b6b] text-white hover:bg-[#1a428a]"
          >
            <Plus aria-hidden="true" />
            Tạo bộ tiêu chí mới
          </Button>
        </section>
      )}

      <section
        ref={sampleSection.targetRef}
        className="mt-10"
        aria-labelledby="sample-criteria-title"
      >
        <div className="max-w-3xl">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
            Thư viện tham khảo
          </p>
          <h2 id="sample-criteria-title" className="mt-1 text-2xl font-bold">
            Bộ tiêu chí mẫu
          </h2>
          <p className="mt-2 text-sm text-[#434651]">
            Hai bộ tiêu chí mẫu của hệ thống được giữ nguyên để xem điều kiện,
            minh chứng và cách tính điểm.
          </p>
        </div>

        {!sampleSection.isActivated || sampleProfilesQuery.isPending ? (
          <CardGridSkeleton
            className="mt-5"
            count={2}
            label="Đang tải bộ tiêu chí mẫu"
          />
        ) : sampleProfiles.length ? (
          <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {sampleProfiles.map((profile) => (
              <article
                key={profile.id}
                className="flex min-h-64 flex-col rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid size-11 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
                    <BookOpenCheck aria-hidden="true" className="size-5" />
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1a428a]">
                    Mẫu hệ thống
                  </span>
                </div>
                <p className="mt-4 text-[11px] font-semibold tracking-[0.06em] text-[#747782] uppercase">
                  {profile.code} · Phiên bản {profile.versionCode}
                </p>
                <h3 className="mt-1 text-xl font-bold leading-6">
                  {profile.title}
                </h3>
                <p className="mt-2 text-[13px] leading-[18px] text-[#434651]">
                  {profile.summary}
                </p>
                <p className="mt-3 text-[12px] text-[#434651]">
                  {profile.criterionCount} tiêu chí · Năm đại học{" "}
                  {profile.universityYear}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedSampleId(profile.id)}
                  className="mt-auto h-10 border-[#395ca5] bg-white text-[#002b6b] hover:bg-[#e9efff]"
                >
                  <Eye aria-hidden="true" />
                  Xem bộ tiêu chí mẫu
                </Button>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-dashed border-[#c4c6d2] bg-white p-5 text-sm text-[#434651]">
            Hiện chưa tải được bộ tiêu chí mẫu nào.
          </p>
        )}
      </section>

      {selectedSampleId ? (
        <CriteriaProfileDetailDialog
          criteriaProfileId={selectedSampleId}
          onClose={() => setSelectedSampleId(null)}
        />
      ) : null}
    </Page>
  );
}

function EvaluationCriteriaReadOnlyView({
  canCreate,
  onCreate,
}: {
  canCreate: boolean;
  onCreate: () => void;
}) {
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(
    null,
  );
  const profilesQuery = useQuery(criteriaProfilesQueryOptions());
  const profiles = profilesQuery.data ?? [];
  const isLoading = profilesQuery.isPending;
  const error = profilesQuery.error
    ? getApiErrorMessage(profilesQuery.error)
    : null;

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pl-16 lg:pb-8">
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
              Cấu hình xét chọn KSTN
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] font-bold leading-9 tracking-[-0.02em] sm:text-[32px] sm:leading-10">
              Bộ tiêu chí đánh giá
            </h1>
            <p className="mt-2 text-sm leading-5 text-[#434651]">
              Xem các phiên bản tiêu chí đang được sử dụng, gồm điều kiện, cách
              tính điểm, minh chứng và những nội dung nghiệp vụ còn chờ xác
              nhận.
            </p>
          </div>
          {canCreate ? (
            <Button
              type="button"
              onClick={onCreate}
              className="h-10 shrink-0 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
            >
              <Plus aria-hidden="true" />
              Tạo bộ tiêu chí mới
            </Button>
          ) : null}
        </div>

        <aside className="mt-6 flex max-w-4xl gap-3 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4 text-[13px] leading-[18px] text-[#1a428a]">
          <BookOpenCheck
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0"
          />
          <p>
            Đây là dữ liệu chỉ đọc theo từng phiên bản. Nội dung được đánh dấu
            “Còn mở” chưa phải là quy tắc đã được phê duyệt để áp dụng tự động.
          </p>
        </aside>

        {error ? (
          <div
            role="alert"
            className="mt-6 flex flex-col gap-3 rounded-xl border border-[#ba1a1a]/30 bg-[#ffdad6] p-4 text-sm text-[#93000a] sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex gap-2">
              <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
              {error}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void profilesQuery.refetch()}
              className="h-9 border-[#ba1a1a]/40 bg-white"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Thử lại
            </Button>
          </div>
        ) : null}

        {isLoading ? (
          <CardGridSkeleton className="mt-6" label="Đang tải bộ tiêu chí" />
        ) : profiles.length ? (
          <section
            aria-label="Danh sách bộ tiêu chí"
            className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3"
          >
            {profiles.map((profile) => {
              const isValid = profile.validationStatus === "VALID";

              return (
                <article
                  key={profile.id}
                  className="flex min-h-72 flex-col rounded-xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
                      <BookOpenCheck aria-hidden="true" className="size-5" />
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${
                        isValid
                          ? "bg-[#e4f4e8] text-[#0b6b3e]"
                          : "bg-[#fff3e0] text-[#735a00]"
                      }`}
                    >
                      {isValid ? (
                        <CircleCheck aria-hidden="true" className="size-3.5" />
                      ) : (
                        <AlertTriangle
                          aria-hidden="true"
                          className="size-3.5"
                        />
                      )}
                      {isValid ? "Có thể áp dụng" : "Cần xác nhận"}
                    </span>
                  </div>

                  <p className="mt-4 text-[11px] font-semibold tracking-[0.06em] text-[#747782] uppercase">
                    {profile.code} · Phiên bản {profile.versionCode}
                  </p>
                  <h2 className="mt-1 font-[family-name:var(--font-hanken)] text-xl font-bold leading-6 text-[#191c1e]">
                    {profile.title}
                  </h2>
                  <p className="mt-2 text-[13px] leading-[18px] text-[#434651]">
                    {profile.summary}
                  </p>

                  <dl className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-[#f2f4f7] p-3">
                      <dt className="text-[11px] text-[#747782]">
                        Năm đại học
                      </dt>
                      <dd className="mt-1 text-sm font-semibold">
                        {profile.universityYear}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#f2f4f7] p-3">
                      <dt className="text-[11px] text-[#747782]">
                        Số tiêu chí
                      </dt>
                      <dd className="mt-1 text-sm font-semibold">
                        {profile.criterionCount}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex items-start gap-2 text-[12px] leading-4 text-[#735a00]">
                    <FileQuestion
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0"
                    />
                    <span>
                      {profile.unresolvedQuestionCount
                        ? `${profile.unresolvedQuestionCount} nội dung nghiệp vụ còn mở`
                        : "Không còn nội dung nghiệp vụ mở"}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedProfileId(profile.id)}
                    className="mt-auto h-10 w-full border-[#395ca5] text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    <Eye aria-hidden="true" className="size-4" />
                    Xem chi tiết
                  </Button>
                </article>
              );
            })}
          </section>
        ) : (
          <section className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white p-6 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <BookOpenCheck aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 font-[family-name:var(--font-hanken)] text-lg font-semibold">
              Chưa có bộ tiêu chí
            </h2>
            <p className="mt-2 max-w-md text-sm leading-5 text-[#434651]">
              Chưa có phiên bản bộ tiêu chí đang hoạt động để hiển thị.
            </p>
          </section>
        )}
      </div>

      {selectedProfileId ? (
        <CriteriaProfileDetailDialog
          criteriaProfileId={selectedProfileId}
          onClose={() => setSelectedProfileId(null)}
        />
      ) : null}
    </main>
  );
}

export function EvaluationCriteriaView() {
  const { user } = useAuthSession();
  const [route, setRoute] = useState<
    | { mode: "list" }
    | { mode: "create" }
    | { mode: "manage"; ruleSetId: string; openReuseLibrary: boolean }
  >({ mode: "list" });
  const canCreate = user.roleCodes.some((roleCode) =>
    ["MAJOR_HEAD", "FACULTY_ADMINISTRATOR"].includes(roleCode),
  );

  if (!canCreate) {
    return (
      <EvaluationCriteriaReadOnlyView
        canCreate={false}
        onCreate={() => undefined}
      />
    );
  }

  if (route.mode === "create") {
    return (
      <EvaluationCriteriaCreateView
        onCancel={() => setRoute({ mode: "list" })}
        onCreated={async (ruleSet) => {
          setRoute({
            mode: "manage",
            ruleSetId: ruleSet.id,
            openReuseLibrary: false,
          });
        }}
      />
    );
  }

  if (route.mode === "manage") {
    return (
      <EvaluationCriteriaManageView
        initialRuleSetId={route.ruleSetId}
        openReuseLibrary={route.openReuseLibrary}
        onExit={() => setRoute({ mode: "list" })}
      />
    );
  }

  return (
    <EvaluationCriteriaManagerList
      onCreate={() => setRoute({ mode: "create" })}
      onManage={(ruleSetId) =>
        setRoute({ mode: "manage", ruleSetId, openReuseLibrary: false })
      }
      onReuse={(ruleSetId) =>
        setRoute({ mode: "manage", ruleSetId, openReuseLibrary: true })
      }
    />
  );
}

function CompetitionAwardDetails({
  criterion,
  draftValue = null,
  onChange,
  inlineError,
}: {
  criterion: EvaluationCriterion;
  draftValue?: CriterionInput | null;
  onChange?: (val: CriterionInput) => void;
  inlineError?: string | null;
}) {
  const [selectedLevel, setSelectedLevel] = useState("school");

  const levels = [
    { code: "school", label: "Cấp trường" },
    { code: "provincial", label: "Cấp tỉnh/TP" },
    { code: "national", label: "Cấp quốc gia" },
    { code: "international", label: "Cấp quốc tế" },
  ];

  const currentLevel = levels.find((lvl) => lvl.code === selectedLevel) ?? levels[0];

  const currentRules: (ScoringRuleInput & { id?: string })[] = (
    draftValue ? draftValue.rules : criterion.rules
  ).map((rule, idx) => ({
    id: "id" in rule ? (rule.id as string) : `draft-${idx}`,
    ruleType: rule.ruleType,
    metricCode: rule.metricCode,
    minValue: rule.minValue ?? undefined,
    minInclusive: rule.minInclusive ?? undefined,
    maxValue: rule.maxValue ?? undefined,
    maxInclusive: rule.maxInclusive ?? undefined,
    categoryValue: rule.categoryValue ?? undefined,
    convertedScore: rule.convertedScore,
  }));
  const weight = draftValue ? (Number.isFinite(draftValue.weight) ? draftValue.weight : 1) : (Number.isFinite(criterion.weight) ? criterion.weight : 1);

  const isEditing = Boolean(draftValue);

  const scores = getCompetitionAwardScores(currentRules);

  const handleScoreChange = (levelCode: string, rankId: string, score: number) => {
    if (!onChange || !draftValue) return;
    const nextScores = {
      ...scores,
      [levelCode]: {
        ...scores[levelCode],
        [rankId]: score,
      },
    };
    onChange(withCompetitionAwardConfig(draftValue, nextScores));
  };

  const filteredRules = currentRules.filter((rule) => {
    if (!rule.categoryValue) return false;
    const prefix = `${currentLevel.label} -`;
    const suffix = `(${currentLevel.label})`;
    const val = rule.categoryValue.trim().toLowerCase();
    return val.startsWith(prefix.toLowerCase()) || val.endsWith(suffix.toLowerCase());
  });

  const prizeRules = filteredRules
    .filter((rule) => {
      const matchingRank = AWARD_RANKS.find(
        (r) => r.group === "PRIZE" && rule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
      );
      return !!matchingRank;
    })
    .sort((a, b) => {
      const rankDiff = getAwardRankIndex(a.categoryValue) - getAwardRankIndex(b.categoryValue);
      if (rankDiff !== 0) return rankDiff;
      return b.convertedScore - a.convertedScore;
    });

  const medalRules = filteredRules
    .filter((rule) => {
      const matchingRank = AWARD_RANKS.find(
        (r) => r.group === "MEDAL" && rule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
      );
      return !!matchingRank;
    })
    .sort((a, b) => {
      const rankDiff = getAwardRankIndex(a.categoryValue) - getAwardRankIndex(b.categoryValue);
      if (rankDiff !== 0) return rankDiff;
      return b.convertedScore - a.convertedScore;
    });

  const prizeRanks = AWARD_RANKS.filter((r) => r.group === "PRIZE");
  const medalRanks = AWARD_RANKS.filter((r) => r.group === "MEDAL");

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#cbd5e1]/40 pb-3">
        <div>
          <h4 className="text-sm font-semibold text-[#191c1e] flex items-center gap-2">
            <Trophy className="size-4 text-amber-500" />
            Quy định điểm giải thưởng — {currentLevel.label}
          </h4>
          <p className="text-xs text-[#747782] mt-0.5">Chọn cấp cuộc thi bên phải để xem hoặc chỉnh sửa chi tiết điểm quy đổi.</p>
        </div>
        <div className="w-full sm:w-60">
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs font-semibold text-[#344054] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
          >
            {levels.map((lvl) => {
              const count = currentRules.filter((rule) => {
                if (!rule.categoryValue) return false;
                const prefix = `${lvl.label} -`;
                const suffix = `(${lvl.label})`;
                const val = rule.categoryValue.trim().toLowerCase();
                return val.startsWith(prefix.toLowerCase()) || val.endsWith(suffix.toLowerCase());
              }).length;
              return (
                <option key={lvl.code} value={lvl.code}>
                  {lvl.label} ({count} giải đã cấu hình)
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 bg-[#f8fafc] border border-[#cbd5e1] rounded-xl p-4 shadow-sm">
        {/* Cột Giải thưởng */}
        <div className="space-y-3">
          <h5 className="text-xs font-bold text-[#2563eb] uppercase tracking-wide border-b border-[#e2e8f0] pb-1.5 flex items-center gap-1.5">
            <Award className="size-4" />
            Giải thưởng {isEditing ? "" : `(${prizeRules.length})`}
          </h5>
          {isEditing ? (
            <div className="grid gap-2">
              {prizeRanks.map((rank) => {
                const scoreVal = scores[currentLevel.code]?.[rank.id] ?? Number.NaN;
                return (
                  <div key={rank.id} className="flex justify-between items-center rounded-lg bg-white px-3 py-2 border border-[#cbd5e1] text-xs shadow-sm min-h-12">
                    <span className="font-medium text-[#334155]">{rank.label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label={rank.label}
                        type="number"
                        min="0"
                        value={Number.isFinite(scoreVal) ? scoreVal : ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? Number.NaN : Number(e.target.value);
                          handleScoreChange(currentLevel.code, rank.id, val);
                        }}
                        className="h-8 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                        placeholder="Trống"
                      />
                      <span className="font-semibold text-[#002b6b]">đ</span>
                      {Number.isFinite(scoreVal) && Number.isFinite(weight) ? (
                        <span className="text-[10px] font-normal text-[#64748b] shrink-0">
                          (×{weight} = {scoreVal * weight}đ)
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : prizeRules.length > 0 ? (
            <div className="grid gap-2">
              {prizeRules.map((rule, idx) => (
                <div key={rule.id ?? idx} className="flex justify-between items-center rounded-lg bg-white px-3 py-2 border border-[#cbd5e1] text-xs shadow-sm">
                  <span className="font-medium text-[#334155]">
                    {rule.categoryValue?.includes(" - ") ? rule.categoryValue.split(" - ")[1] : rule.categoryValue}
                  </span>
                  <span className="font-bold text-[#002b6b] shrink-0 ml-2">
                    {rule.convertedScore}đ <span className="text-[10px] font-normal text-[#64748b]">(×{weight} = {rule.convertedScore * weight}đ)</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#94a3b8] italic pl-1">Chưa có giải thưởng nào được cấu hình cho cấp này.</p>
          )}
        </div>

        {/* Cột Huy chương */}
        <div className="space-y-3">
          <h5 className="text-xs font-bold text-[#d97706] uppercase tracking-wide border-b border-[#e2e8f0] pb-1.5 flex items-center gap-1.5">
            <Medal className="size-4" />
            Huy chương {isEditing ? "" : `(${medalRules.length})`}
          </h5>
          {isEditing ? (
            <div className="grid gap-2">
              {medalRanks.map((rank) => {
                const scoreVal = scores[currentLevel.code]?.[rank.id] ?? Number.NaN;
                return (
                  <div key={rank.id} className="flex justify-between items-center rounded-lg bg-white px-3 py-2 border border-[#cbd5e1] text-xs shadow-sm min-h-12">
                    <span className="font-medium text-[#334155]">{rank.label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label={rank.label}
                        type="number"
                        min="0"
                        value={Number.isFinite(scoreVal) ? scoreVal : ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? Number.NaN : Number(e.target.value);
                          handleScoreChange(currentLevel.code, rank.id, val);
                        }}
                        className="h-8 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                        placeholder="Trống"
                      />
                      <span className="font-semibold text-[#002b6b]">đ</span>
                      {Number.isFinite(scoreVal) && Number.isFinite(weight) ? (
                        <span className="text-[10px] font-normal text-[#64748b] shrink-0">
                          (×{weight} = {scoreVal * weight}đ)
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : medalRules.length > 0 ? (
            <div className="grid gap-2">
              {medalRules.map((rule, idx) => (
                <div key={rule.id ?? idx} className="flex justify-between items-center rounded-lg bg-white px-3 py-2 border border-[#cbd5e1] text-xs shadow-sm">
                  <span className="font-medium text-[#334155]">
                    {rule.categoryValue?.includes(" - ") ? rule.categoryValue.split(" - ")[1] : rule.categoryValue}
                  </span>
                  <span className="font-bold text-[#002b6b] shrink-0 ml-2">
                    {rule.convertedScore}đ <span className="text-[10px] font-normal text-[#64748b]">(×{weight} = {rule.convertedScore * weight}đ)</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#94a3b8] italic pl-1">Chưa có huy chương nào được cấu hình cho cấp này.</p>
          )}
        </div>
      </div>
      {inlineError ? (
        <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">{inlineError}</p>
      ) : null}
    </section>
  );
}

function ExtracurricularActivityDetails({
  criterion,
  draftValue,
  onChange,
  inlineError,
}: {
  criterion: EvaluationCriterion;
  draftValue: CriterionInput | null;
  onChange: (value: CriterionInput) => void;
  inlineError: string | null;
}) {
  const isEditing = !!draftValue;
  const currentRules = draftValue ? draftValue.rules : criterion.rules;
  const weight = draftValue ? draftValue.weight : criterion.weight;

  const scores = getExtracurricularScores(currentRules as any[]);

  const handleToggleActivity = (activityId: string, checked: boolean) => {
    if (!onChange || !draftValue) return;
    const nextScores = { ...scores };
    if (checked) {
      nextScores[activityId] = scores[activityId] ?? 5;
    } else {
      delete nextScores[activityId];
    }

    let newSum = 0;
    Object.values(nextScores).forEach((val) => {
      if (Number.isFinite(val)) newSum += val;
    });

    onChange(withExtracurricularConfig(draftValue, nextScores, draftValue.maxScore));
  };

  const handleScoreChange = (activityId: string, score: number) => {
    if (!onChange || !draftValue) return;
    const nextScores = {
      ...scores,
      [activityId]: score,
    };
    onChange(withExtracurricularConfig(draftValue, nextScores, draftValue.maxScore));
  };

  const handleMaxScoreChange = (val: number) => {
    if (!onChange || !draftValue) return;
    onChange(withExtracurricularConfig(draftValue, scores, val));
  };

  let currentSum = 0;
  Object.values(scores).forEach((val) => {
    if (Number.isFinite(val)) currentSum += val;
  });

  const isAllSelected = EXTRACURRICULAR_ACTIVITIES.every(
    (activity) => scores[activity.id] !== undefined
  );

  const handleSelectAll = () => {
    if (!onChange || !draftValue) return;
    const nextScores: Record<string, number> = {};
    if (!isAllSelected) {
      EXTRACURRICULAR_ACTIVITIES.forEach((activity) => {
        nextScores[activity.id] = scores[activity.id] ?? 5;
      });
    }

    let newSum = 0;
    Object.values(nextScores).forEach((val) => {
      if (Number.isFinite(val)) newSum += val;
    });

    onChange(withExtracurricularConfig(draftValue, nextScores, draftValue.maxScore));
  };

  return (
    <section aria-label="Chi tiết cấu hình ngoại khóa" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#cbd5e1]/40 pb-3">
        <div>
          <h4 className="text-sm font-semibold text-[#191c1e] flex items-center gap-2">
            <Activity className="size-4 text-emerald-500" />
            Quy định hoạt động ngoại khóa
          </h4>
          <p className="text-xs text-[#747782] mt-0.5">
            {isEditing
              ? "Tick chọn các hoạt động ngoại khóa được chấp nhận và nhập điểm."
              : "Danh sách hoạt động ngoại khóa được tính điểm quy đổi."}
          </p>
        </div>
        {isEditing && (
          <button
            type="button"
            onClick={handleSelectAll}
            className="text-[11px] font-semibold text-[#395ca5] hover:text-[#002b6b] px-2.5 py-1.5 rounded-lg bg-[#f0f4fc] hover:bg-[#e1ecfa] transition-colors shrink-0 self-start sm:self-center"
          >
            {isAllSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
          </button>
        )}
      </div>

      <div className="grid gap-3">
        {EXTRACURRICULAR_ACTIVITIES.map((activity) => {
          const isChecked = scores[activity.id] !== undefined;
          const scoreVal = scores[activity.id] ?? Number.NaN;
          const Icon = activity.icon;

          if (!isEditing && !isChecked) return null;

          return (
            <div
              key={activity.id}
              className={`flex justify-between items-center rounded-lg bg-white px-3 py-2.5 border text-xs shadow-xs min-h-12 ${
                isChecked ? "border-[#cbd5e1]" : "border-[#e2e8f0] opacity-60"
              }`}
            >
              <div
                className={`flex items-center gap-2.5 ${isEditing ? "cursor-pointer select-none" : ""}`}
                onClick={() => isEditing && handleToggleActivity(activity.id, !isChecked)}
              >
                {isEditing && (
                  <div className="shrink-0">
                    {isChecked ? (
                      <CheckSquare className="size-4 text-[#395ca5]" />
                    ) : (
                      <Square className="size-4 text-[#94a3b8]" />
                    )}
                  </div>
                )}
                <div className={`p-1.5 rounded-md ${isChecked ? "bg-[#f4f7ff] text-[#395ca5]" : "bg-[#f8fafc] text-[#64748b]"}`}>
                  <Icon className="size-4" />
                </div>
                <div>
                  <span className="font-semibold text-[#334155] block">{activity.label}</span>
                  <span className="text-[10px] text-[#64748b]">{activity.description}</span>
                </div>
              </div>

              {isChecked && (
                <div className="flex items-center gap-2 shrink-0 ml-4">
                  {isEditing ? (
                    <>
                      <input
                        aria-label={activity.label}
                        type="number"
                        min="0"
                        value={Number.isFinite(scoreVal) ? scoreVal : ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? Number.NaN : Number(e.target.value);
                          handleScoreChange(activity.id, val);
                        }}
                        className="h-8 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                        placeholder="Trống"
                      />
                      <span className="font-semibold text-[#002b6b]">đ</span>
                    </>
                  ) : (
                    <span className="font-bold text-[#002b6b] shrink-0">
                      {scoreVal}đ
                    </span>
                  )}
                  {Number.isFinite(scoreVal) && (
                    <span className="text-[10px] font-normal text-[#64748b]">
                      (×{weight} = {scoreVal * weight}đ)
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {!isEditing && currentSum === 0 && (
          <p className="text-xs text-[#94a3b8] italic pl-1">Chưa có hoạt động ngoại khóa nào được cấu hình.</p>
        )}
      </div>

      <div className="bg-[#f8fafc] border border-[#cbd5e1] rounded-xl p-4 mt-2">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wide">Điểm tối đa quy đổi</span>
            {isEditing ? (
              <div className="mt-1 flex items-center gap-2">
                <input
                  aria-label="Điểm tối đa"
                  type="number"
                  min="0"
                  value={Number.isFinite(draftValue.maxScore) ? draftValue.maxScore : ""}
                  onChange={(e) => {
                    const val = e.target.value === "" ? Number.NaN : Number(e.target.value);
                    handleMaxScoreChange(val);
                  }}
                  className="h-8 w-24 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                  placeholder="Điểm tối đa"
                />
                <span className="text-xs font-semibold text-[#002b6b]">đ</span>
              </div>
            ) : (
              <span className="block text-sm font-semibold text-[#002b6b] mt-1">{criterion.maxScore}đ</span>
            )}
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wide">Hệ số trọng số</span>
            <span className="block text-sm font-semibold text-[#334155] mt-1">{weight}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wide">Tổng điểm tối đa sau trọng số</span>
            <span className="block text-sm font-bold text-[#002b6b] mt-1">
              {(isEditing ? draftValue.maxScore : criterion.maxScore) * weight}đ
            </span>
          </div>
        </div>
      </div>

      {inlineError ? (
        <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">{inlineError}</p>
      ) : null}
    </section>
  );
}

function ScientificPublicationDetails({
  criterion,
  draftValue,
  inlineError,
  onChange,
}: {
  criterion: EvaluationCriterion;
  draftValue: CriterionInput | null;
  inlineError: string | null;
  onChange: (value: CriterionInput) => void;
}) {
  const isEditing = Boolean(draftValue);
  const rules = draftValue ? draftValue.rules : criterion.rules;
  const weight = draftValue ? draftValue.weight : criterion.weight;

  const baseRows = getPublicationBaseRows(rules as any[]);
  const authorRoleRows = getPublicationAuthorRoleRows(rules as any[]);

  const maxBase = Math.max(0, ...baseRows.map((r) => (Number.isFinite(r.score) ? r.score : 0)));
  const maxRole = Math.max(0, ...authorRoleRows.map((r) => (Number.isFinite(r.score) ? r.score : 0)));
  const calculatedMax = maxBase + maxRole;

  if (isEditing && draftValue) {
    return (
      <ScientificPublicationConfiguration
        value={draftValue}
        onChange={onChange}
      />
    );
  }

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-4">
      <div>
        <h4 className="text-sm font-semibold text-[#191c1e] flex items-center gap-2 mb-2">
          <BookOpenCheck className="size-4 text-[#002b6b]" />
          Giới hạn và cách tổng hợp điểm bài báo
        </h4>
        <dl className="grid gap-3 sm:grid-cols-3">
          <ConfigurationField
            label="Điểm quy đổi tối đa"
            value={`${criterion.maxScore || calculatedMax} điểm`}
          />
          <ConfigurationField
            label="Hệ số trọng số"
            value={weight || 1}
          />
          <ConfigurationField
            label="Điểm khi không khớp quy tắc"
            value={`${criterion.fallbackScore || 0} điểm`}
          />
        </dl>
      </div>

      {/* A. Điểm cơ bản theo loại & trạng thái công bố */}
      <div className="rounded-xl border border-[#cbd5e1] bg-white p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
          <h5 className="text-xs font-bold text-[#002b6b] uppercase tracking-wide flex items-center gap-1.5">
            <BookOpen className="size-4 text-[#002b6b]" />
            A. Điểm cơ bản theo loại & trạng thái công bố ({baseRows.length} quy tắc)
          </h5>
        </div>

        {baseRows.length === 0 ? (
          <p className="text-xs text-[#94a3b8] italic">Chưa có quy tắc điểm cơ bản nào được cấu hình.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] text-[#475467] font-semibold border-b border-[#e2e8f0]">
                <tr>
                  <th className="py-2.5 px-3">Loại công bố</th>
                  <th className="py-2.5 px-3">Trạng thái công bố</th>
                  <th className="py-2.5 px-3 text-right">Điểm cơ bản</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {baseRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="py-2.5 px-3 font-medium text-[#1e293b]">
                      {row.publicationType || <span className="italic text-gray-400">(Trống)</span>}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center rounded-md bg-[#eef2ff] px-2.5 py-0.5 text-[11px] font-medium text-[#3538cd] border border-[#c7d2fe]">
                        {row.publicationStatus || <span className="italic text-gray-400">(Trống)</span>}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#002b6b]">
                      {row.score ?? 0}đ
                      {Number.isFinite(weight) && weight !== 1 ? (
                        <span className="text-[10px] font-normal text-[#64748b] ml-1">
                          (×{weight} = {(row.score ?? 0) * weight}đ)
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* B. Điểm cộng theo vai trò tác giả */}
      <div className="rounded-xl border border-[#cbd5e1] bg-white p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
          <h5 className="text-xs font-bold text-[#002b6b] uppercase tracking-wide flex items-center gap-1.5">
            <Users className="size-4 text-[#002b6b]" />
            B. Điểm cộng theo vai trò tác giả ({authorRoleRows.length} quy tắc)
          </h5>
        </div>

        {authorRoleRows.length === 0 ? (
          <p className="text-xs text-[#94a3b8] italic">Chưa có quy tắc điểm cộng vai trò tác giả nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] text-[#475467] font-semibold border-b border-[#e2e8f0]">
                <tr>
                  <th className="py-2.5 px-3">Vai trò tác giả</th>
                  <th className="py-2.5 px-3 text-right">Điểm cộng thêm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {authorRoleRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="py-2.5 px-3 font-medium text-[#1e293b]">
                      {row.authorRole || <span className="italic text-gray-400">(Trống)</span>}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#002b6b]">
                      +{row.score ?? 0}đ
                      {Number.isFinite(weight) && weight !== 1 ? (
                        <span className="text-[10px] font-normal text-[#64748b] ml-1">
                          (×{weight} = +{(row.score ?? 0) * weight}đ)
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] p-3 text-xs text-[#173a75] leading-relaxed">
        <strong>Tổng hợp điểm bài báo: </strong>
        Điểm = [Điểm cơ bản theo loại công bố & trạng thái] + [Điểm cộng vai trò tác giả].
        {weight && weight !== 1 ? ` Điểm cuối cùng = Tổng điểm x Trọng số (${weight}).` : ""}
      </div>

      {inlineError ? (
        <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">{inlineError}</p>
      ) : null}
    </section>
  );
}
