"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  CircleCheck,
  Copy,
  Eye,
  EyeOff,
  FileQuestion,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  CardGridSkeleton,
  SearchLoadingSkeleton,
} from "@/components/ui/skeleton";
import { CriteriaProfileDetailDialog } from "@/features/programs/components/criteria-profile-detail-dialog";
import { criteriaProfilesQueryOptions } from "@/features/programs/hooks/programs.queries";
import type { CriteriaProfileDetail } from "@/features/programs/types/programs.types";
import {
  activateRuleSet,
  deactivateRuleSet,
  deleteRuleSet,
  publishVersion,
  scoringErrorMessage,
} from "@/features/scoring/api/scoring.api";
import {
  ruleSetsQueryOptions,
  scoringQueryKeys,
  systemTemplatesManagementQueryOptions,
  systemTemplatesQueryOptions,
} from "@/features/scoring/hooks/scoring.queries";
import type {
  EvaluationCriterion,
  ScoringRuleSet,
  SystemScoringTemplate,
} from "@/features/scoring/types/scoring.types";
import { useDebounce } from "@/hooks/use-debounce";
import { getApiErrorMessage } from "@/lib/api-error";
import { notification, notifyApiError } from "@/lib/notification";

import { RuleSetSetup } from "./rule-set-setup";
import { SystemTemplateCriteriaDetail } from "./system-template-detail-dialog";

const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

const metricLabels: Record<string, string> = {
  CONDUCT_SCORE: "Điểm rèn luyện",
  GPA: "Điểm trung bình",
};

function metricLabel(metricCode: string): string {
  return metricLabels[metricCode] ?? metricCode;
}

type RuleSetCardStatus = "DRAFT" | "PUBLISHED" | "INACTIVE";

function getRuleSetCardStatus(ruleSet: ScoringRuleSet): RuleSetCardStatus {
  if (!ruleSet.isActive) {return "INACTIVE";}
  return ruleSet.latestVersion?.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
}

function ruleSetStatusLabel(status: RuleSetCardStatus): string {
  switch (status) {
    case "PUBLISHED":
      return "Hoạt động";
    case "INACTIVE":
      return "Dừng hoạt động";
    default:
      return "Bản nháp";
  }
}

function ruleSetStatusClassName(status: RuleSetCardStatus): string {
  switch (status) {
    case "PUBLISHED":
      return "bg-[#e4f4e8] text-[#0b6b3e]";
    case "INACTIVE":
      return "bg-[#ffebee] text-[#ba1a1a]";
    default:
      return "bg-[#fff3e0] text-[#735a00]";
  }
}

function ruleSetStatusDotColor(status: RuleSetCardStatus): string {
  switch (status) {
    case "PUBLISHED":
      return "bg-[#16a34a]";
    case "INACTIVE":
      return "bg-[#dc2626]";
    default:
      return "bg-[#f59e0b]";
  }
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
    isMandatory: false,
    gpaConfig: null,
    creditConfig: null,
    professionalTrainingConfig: null,
    rules: [],
    createdAt: "",
    updatedAt: "",
  };
}

function getCohortFromText(value: string): number | null {
  const match = value.match(/(?:^|[^A-Z0-9])K(\d+)(?:$|[^A-Z0-9])/i);
  return match ? Number(match[1]) : null;
}

function getRuleSetCohort(ruleSet: ScoringRuleSet): number | null {
  return getCohortFromText(ruleSet.programId);
}

export function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-16">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {children}
      </div>
    </main>
  );
}

export function EvaluationCriteriaCreateView({
  initialSystemTemplateId,
  onCancel,
  onCreated,
}: {
  initialSystemTemplateId?: string;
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
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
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
          className="h-10 border-[#002b6b]/35 bg-white text-[#002b6b] shadow-xs transition-all hover:border-[#002b6b]/60 hover:bg-[#002b6b]/5 hover:text-[#002b6b]"
        >
          <ArrowLeft
            aria-hidden="true"
            className="mr-2 transition-transform duration-200 group-hover/button:-translate-x-1"
          />
          Quay lại danh sách
        </Button>
      </div>
      <RuleSetSetup
        initialSystemTemplateId={initialSystemTemplateId}
        onCancel={onCancel}
        onCreated={onCreated}
      />
      {isScrollable ? (
        <div className="mt-8 flex justify-end border-t border-[#e0e3e6]/60 pt-6">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-10 border-[#002b6b]/35 bg-white text-[#002b6b] shadow-xs transition-all hover:border-[#002b6b]/60 hover:bg-[#002b6b]/5 hover:text-[#002b6b]"
          >
            <ArrowLeft
              aria-hidden="true"
              className="mr-2 transition-transform duration-200 group-hover/button:-translate-x-1"
            />
            Quay lại danh sách
          </Button>
        </div>
      ) : null}
    </Page>
  );
}

export function EvaluationCriteriaManagerList({
  canCreate,
  canDeactivate,
  canDelete,
  canManage,
  onCreate,
  onManage,
  onReuse,
  canManageSystemTemplates,
  onCreateSystemTemplate,
  onManageSystemTemplate,
}: {
  canCreate: boolean;
  canDeactivate: boolean;
  canDelete: boolean;
  canManage: boolean;
  onCreate: (systemTemplateId?: string) => void;
  onManage: (ruleSetId: string) => void;
  onReuse: (ruleSetId: string) => void;
  canManageSystemTemplates: boolean;
  onCreateSystemTemplate: () => void;
  onManageSystemTemplate: (templateId: string) => void;
}) {
  const [selectedSample, setSelectedSample] =
    useState<SystemScoringTemplate | null>(null);
  const [criteriaCohort, setCriteriaCohort] = useState("");
  const debouncedCriteriaCohort = useDebounce(criteriaCohort, 300);
  const [showSamples, setShowSamples] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    ruleSet: ScoringRuleSet;
    nextStatus: RuleSetCardStatus;
  } | null>(null);
  const queryClient = useQueryClient();
  const ruleSetsQuery = useQuery(
    ruleSetsQueryOptions(Boolean(debouncedCriteriaCohort)),
  );
  const systemTemplatesQuery = useQuery(
    systemTemplatesQueryOptions(showSamples && !canManageSystemTemplates),
  );
  const systemTemplatesManagementQuery = useQuery(
    systemTemplatesManagementQueryOptions(
      showSamples && canManageSystemTemplates,
    ),
  );
  const ruleSets = ruleSetsQuery.data ?? [];
  const matchingRuleSets = useMemo(() => {
    const cohort = Number(debouncedCriteriaCohort);
    if (!Number.isSafeInteger(cohort)) {return [];}

    return ruleSets
      .filter((ruleSet) => getRuleSetCohort(ruleSet) === cohort)
      .sort((left, right) => {
        const cohortOrder =
          (getRuleSetCohort(left) ?? 0) - (getRuleSetCohort(right) ?? 0);
        return (
          cohortOrder ||
          (right.latestVersion?.versionNumber ?? 0) -
            (left.latestVersion?.versionNumber ?? 0)
        );
      });
  }, [debouncedCriteriaCohort, ruleSets]);

  const groupedRuleSets = useMemo(() => {
    const published: ScoringRuleSet[] = [];
    const draft: ScoringRuleSet[] = [];
    const inactive: ScoringRuleSet[] = [];

    matchingRuleSets.forEach((ruleSet) => {
      const status = getRuleSetCardStatus(ruleSet);
      if (status === "PUBLISHED") {
        published.push(ruleSet);
      } else if (status === "DRAFT") {
        draft.push(ruleSet);
      } else {
        inactive.push(ruleSet);
      }
    });

    return [
      {
        key: "PUBLISHED" as const,
        title: "Hoạt động",
        badgeClassName: "bg-[#e4f4e8] text-[#0b6b3e]",
        dotColor: "bg-[#16a34a]",
        items: published,
      },
      {
        key: "DRAFT" as const,
        title: "Bản nháp",
        badgeClassName: "bg-[#fff3e0] text-[#735a00]",
        dotColor: "bg-[#f59e0b]",
        items: draft,
      },
      {
        key: "INACTIVE" as const,
        title: "Dừng hoạt động",
        badgeClassName: "bg-[#ffebee] text-[#ba1a1a]",
        dotColor: "bg-[#dc2626]",
        items: inactive,
      },
    ].filter((group) => group.items.length > 0);
  }, [matchingRuleSets]);
  const systemTemplates = canManageSystemTemplates
    ? (systemTemplatesManagementQuery.data ?? [])
    : (systemTemplatesQuery.data ?? []);
  const hasCriteriaCohort = Boolean(criteriaCohort);
  const isDebouncing = criteriaCohort !== debouncedCriteriaCohort;
  const isSearching =
    (hasCriteriaCohort && isDebouncing) ||
    (Boolean(debouncedCriteriaCohort) && ruleSetsQuery.isFetching);
  const isLoading = ruleSetsQuery.isPending || isSearching;
  const queryError =
    ruleSetsQuery.error ??
    (canManageSystemTemplates
      ? systemTemplatesManagementQuery.error
      : systemTemplatesQuery.error);
  const error = queryError ? scoringErrorMessage(queryError) : null;
  const deactivateMutation = useMutation({
    mutationFn: deactivateRuleSet,
    onSuccess: (ruleSet) => {
      queryClient.setQueryData<ScoringRuleSet[]>(
        scoringQueryKeys.ruleSets(),
        (current = []) =>
          current.map((item) => (item.id === ruleSet.id ? ruleSet : item)),
      );
      queryClient.setQueryData<SystemScoringTemplate[]>(
        scoringQueryKeys.systemTemplatesManagement(),
        (current = []) =>
          current.map((item) =>
            item.id === ruleSet.id ? { ...item, ...ruleSet } : item,
          ),
      );
    },
  });
  const activateMutation = useMutation({
    mutationFn: activateRuleSet,
    onSuccess: (ruleSet) => {
      queryClient.setQueryData<ScoringRuleSet[]>(
        scoringQueryKeys.ruleSets(),
        (current = []) =>
          current.map((item) => (item.id === ruleSet.id ? ruleSet : item)),
      );
      queryClient.setQueryData<SystemScoringTemplate[]>(
        scoringQueryKeys.systemTemplatesManagement(),
        (current = []) =>
          current.map((item) =>
            item.id === ruleSet.id ? { ...item, ...ruleSet } : item,
          ),
      );
    },
  });
  const publishMutation = useMutation({
    mutationFn: publishVersion,
    onSuccess: (publishedVersion) => {
      queryClient.setQueryData<ScoringRuleSet[]>(
        scoringQueryKeys.ruleSets(),
        (current = []) =>
          current.map((item) =>
            item.id === publishedVersion.ruleSetId
              ? { ...item, latestVersion: publishedVersion }
              : item,
          ),
      );
      queryClient.setQueryData<SystemScoringTemplate[]>(
        scoringQueryKeys.systemTemplatesManagement(),
        (current = []) =>
          current.map((item) =>
            item.id === publishedVersion.ruleSetId
              ? { ...item, latestVersion: publishedVersion }
              : item,
          ),
      );
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteRuleSet,
    onSuccess: (_, ruleSetId) => {
      queryClient.setQueryData<ScoringRuleSet[]>(
        scoringQueryKeys.ruleSets(),
        (current = []) => current.filter((item) => item.id !== ruleSetId),
      );
      queryClient.setQueryData<SystemScoringTemplate[]>(
        scoringQueryKeys.systemTemplatesManagement(),
        (current = []) => current.filter((item) => item.id !== ruleSetId),
      );
    },
  });

  function requestStatusChange(
    ruleSet: ScoringRuleSet,
    nextStatus: RuleSetCardStatus,
  ) {
    if (getRuleSetCardStatus(ruleSet) === nextStatus) {return;}
    setPendingStatusChange({ ruleSet, nextStatus });
  }

  async function confirmStatusChange() {
    if (!pendingStatusChange) {return;}
    try {
      if (pendingStatusChange.nextStatus === "INACTIVE") {
        await deactivateMutation.mutateAsync(pendingStatusChange.ruleSet.id);
      } else {
        if (!pendingStatusChange.ruleSet.isActive) {
          await activateMutation.mutateAsync(pendingStatusChange.ruleSet.id);
        }
        if (pendingStatusChange.ruleSet.latestVersion?.status === "DRAFT") {
          await publishMutation.mutateAsync(pendingStatusChange.ruleSet.latestVersion);
        }
      }
      notification.success(
        pendingStatusChange.nextStatus === "INACTIVE"
          ? "Đã dừng hoạt động bộ tiêu chí."
          : "Đã kích hoạt bộ tiêu chí.",
      );
      setPendingStatusChange(null);
    } catch (cause) {
      notifyApiError(cause, {
        fallback: "Không thể cập nhật trạng thái bộ tiêu chí.",
        id: "update-rule-set-status-error",
      });
    }
  }

  async function remove(ruleSetId: string) {
    if (
      !window.confirm(
        "Xóa bộ tiêu chí này cùng các phiên bản nháp và tiêu chí bên trong? Thao tác không thể hoàn tác.",
      )
    )
      {return;}
    try {
      await deleteMutation.mutateAsync(ruleSetId);
      notification.success("Đã xóa bộ tiêu chí.");
    } catch (cause) {
      notifyApiError(cause, {
        fallback: "Không thể xóa bộ tiêu chí. Vui lòng thử lại.",
        id: "delete-rule-set-error",
      });
    }
  }

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-3xl">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
            Cấu hình xét chọn KSTN
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
            Bộ tiêu chí đánh giá
          </h1>
          <p className="mt-2 text-sm leading-5 text-[#434651]">
            Tạo bộ mới, chỉnh sửa phiên bản nháp hoặc dùng lại tiêu chí từ phiên
            bản gần nhất.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="relative flex h-10 w-28 overflow-hidden rounded-lg border border-[#aeb8ca] bg-white shadow-[0_1px_2px_rgba(25,28,30,0.05)] transition focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20">
            <span
              aria-hidden="true"
              className="flex shrink-0 items-center justify-center border-r border-[#aeb8ca] bg-[#f7f9fc] px-3 text-sm font-medium text-[#002b6b]"
            >
              K
            </span>
            <input
              type="number"
              min={0}
              value={criteriaCohort}
              onChange={(event) => setCriteriaCohort(event.target.value)}
              placeholder="0"
              aria-label="Số khóa áp dụng"
              className="min-w-0 flex-1 bg-transparent px-2.5 text-sm text-[#191c1e] outline-none placeholder:text-[#8c909b]"
            />
            {isSearching ? (
              <span
                className="absolute top-1/2 right-2 -translate-y-1/2 text-[#002b6b]"
                aria-hidden="true"
              >
                <LoaderCircle className="size-3.5 animate-spin" />
              </span>
            ) : null}
          </span>
          {canCreate ? (
            <Button
              type="button"
              onClick={() => onCreate()}
              className="h-10 shrink-0 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
            >
              <Plus aria-hidden="true" />
              Tạo bộ tiêu chí mới
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowSamples((prev) => !prev)}
            className="h-10 shrink-0 border-[#395ca5] text-[#002b6b] transition-all hover:bg-[#e9efff]"
          >
            {showSamples ? (
              <>
                <EyeOff aria-hidden="true" className="mr-2" />
                Ẩn thư viện mẫu
              </>
            ) : (
              <>
                <Eye aria-hidden="true" className="mr-2" />
                Xem thư viện mẫu
              </>
            )}
          </Button>
          {canManageSystemTemplates ? (
            <Button
              type="button"
              variant="outline"
              onClick={onCreateSystemTemplate}
              className="h-10 shrink-0 border-[#002b6b] text-[#002b6b] hover:bg-[#e9efff]"
            >
              <Plus aria-hidden="true" className="mr-2" />
              Tạo mẫu hệ thống
            </Button>
          ) : null}
        </div>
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
                systemTemplatesQuery.refetch(),
                systemTemplatesManagementQuery.refetch(),
              ])
            }
            className="h-9 bg-white"
          >
            <RefreshCw aria-hidden="true" />
            Thử lại
          </Button>
        </div>
      ) : null}

      {/* Centered empty state when no cohort is entered and template library is hidden */}
      {!hasCriteriaCohort && !showSamples ? (
        <section className="mt-6 flex min-h-[calc(100vh-320px)] flex-col items-center justify-center px-4 py-12 text-center">
          <div className="relative flex size-20 items-center justify-center rounded-2xl bg-gradient-to-b from-[#e9efff] to-[#d9e2ff] text-[#002b6b] shadow-xs">
            <BookOpenCheck aria-hidden="true" className="size-9" />
          </div>
          <h2 className="mt-5 font-[family-name:var(--font-hanken)] text-xl font-bold tracking-tight text-[#191c1e]">
            Chưa chọn khóa áp dụng
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#5d5f68]">
            Vui lòng nhập số khóa ở trên để xem các bộ tiêu chí tương ứng, hoặc
            bấm nút{" "}
            <strong className="font-semibold text-[#002b6b]">
              "Xem thư viện mẫu"
            </strong>{" "}
            để tham khảo bộ tiêu chí mẫu của hệ thống.
          </p>
        </section>
      ) : null}

      {/* Cohort Rule Sets Section (shown when cohort is entered) */}
      {hasCriteriaCohort ? (
        isLoading ? (
          <SearchLoadingSkeleton
            className="mt-6"
            label={`Đang tìm kiếm bộ tiêu chí cho K${criteriaCohort}...`}
            layout="grid"
          />
        ) : matchingRuleSets.length ? (
          <div className="mt-6 space-y-8">
            {groupedRuleSets.map((group) => (
              <section
                key={group.key}
                aria-label={`Danh sách bộ tiêu chí ${group.title}`}
                className="space-y-4"
              >
                <div className="flex items-center gap-2 border-b border-[#c4c6d2]/50 pb-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${group.badgeClassName}`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${group.dotColor}`}
                      aria-hidden="true"
                    />
                    {group.title}
                  </span>
                  <span className="rounded-md bg-[#e0e3e6]/70 px-2 py-0.5 text-xs font-semibold text-[#434651]">
                    {group.items.length}
                  </span>
                </div>
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {group.items.map((ruleSet) => {
                    const latestVersion = ruleSet.latestVersion;
                    const status = getRuleSetCardStatus(ruleSet);
                    const activeStatus =
                      latestVersion?.status === "PUBLISHED"
                        ? "PUBLISHED"
                        : "DRAFT";
                    const isStatusChangePending =
                      deactivateMutation.isPending ||
                      activateMutation.isPending;
                    return (
                      <article
                        key={ruleSet.id}
                        className="flex min-h-64 flex-col rounded-xl border border-[#c4c6d2]/50 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="grid size-11 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
                            <BookOpenCheck
                              aria-hidden="true"
                              className="size-5"
                            />
                          </span>
                          <div
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${ruleSetStatusClassName(status)}`}
                          >
                            <span
                              className={`size-2 rounded-full ${ruleSetStatusDotColor(status)}`}
                              aria-hidden="true"
                            />
                            {canDeactivate ? (
                              <select
                                aria-label={`Trạng thái bộ tiêu chí ${ruleSet.name}`}
                                value={status}
                                disabled={isStatusChangePending}
                                onChange={(event) =>
                                  requestStatusChange(
                                    ruleSet,
                                    event.target.value as RuleSetCardStatus,
                                  )
                                }
                                className="cursor-pointer bg-transparent font-semibold transition outline-none disabled:cursor-not-allowed disabled:opacity-80"
                              >
                                <option
                                  value="DRAFT"
                                  disabled={activeStatus !== "DRAFT"}
                                  className="bg-white text-[#191c1e]"
                                >
                                  Bản nháp
                                </option>
                                <option
                                  value="PUBLISHED"
                                  disabled={activeStatus !== "PUBLISHED"}
                                  className="bg-white text-[#191c1e]"
                                >
                                  Hoạt động
                                </option>
                                <option
                                  value="INACTIVE"
                                  className="bg-white text-[#191c1e]"
                                >
                                  Dừng hoạt động
                                </option>
                              </select>
                            ) : (
                              <span>{ruleSetStatusLabel(status)}</span>
                            )}
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold tracking-[0.06em] text-[#747782] uppercase">
                            {ruleSet.programId} · Phiên bản{" "}
                            {latestVersion?.versionNumber ?? 1}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                              ruleSet.publicationScope === "SCHOOL_WIDE"
                                ? "bg-[#d9e2ff] text-[#001944]"
                                : ruleSet.publicationScope === "SECTOR"
                                  ? "bg-[#fff3e0] text-[#735a00]"
                                  : "bg-[#e8edf5] text-[#395ca5]"
                            }`}
                          >
                            {ruleSet.publicationScope === "SCHOOL_WIDE"
                              ? "Toàn trường"
                              : "Cấp Khoa"}
                          </span>
                        </div>
                        <h3 className="mt-1 text-xl leading-6 font-bold">
                          {ruleSet.name}
                        </h3>
                        <p className="mt-1 text-xs font-medium text-[#395ca5]">
                          {ruleSet.managingDepartment ||
                            "Khoa Công nghệ thông tin"}
                          {ruleSet.majorName
                            ? ` · Ngành: ${ruleSet.majorName}`
                            : ""}
                        </p>
                        <p className="mt-2 text-[13px] leading-[18px] text-[#434651]">
                          {ruleSet.description ||
                            "Chưa có mô tả cho bộ tiêu chí này."}
                        </p>
                        <div className="mt-auto grid gap-2 pt-5">
                          {canManage ? (
                            <Button
                              type="button"
                              onClick={() => onManage(ruleSet.id)}
                              className="h-10 bg-[#002b6b] text-white hover:bg-[#1a428a]"
                            >
                              <Pencil aria-hidden="true" />
                              Quản lý và thêm tiêu chí
                            </Button>
                          ) : null}
                          {canManage ? (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => onReuse(ruleSet.id)}
                              className="h-10 border-[#395ca5] text-[#002b6b] hover:bg-[#e9efff]"
                            >
                              <Copy aria-hidden="true" />
                              Bổ sung từ tiêu chí cũ
                            </Button>
                          ) : null}
                          {canDelete ? (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={deleteMutation.isPending}
                              onClick={() => void remove(ruleSet.id)}
                              className="h-10 border-[#ba1a1a]/45 text-[#93000a] hover:bg-[#ffdad6]"
                            >
                              <Trash2 aria-hidden="true" />
                              Xóa bộ tiêu chí
                            </Button>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <section className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white p-6 text-center">
            <BookOpenCheck
              aria-hidden="true"
              className="size-8 text-[#395ca5]"
            />
            <h2 className="mt-4 text-lg font-semibold">
              Chưa có bộ tiêu chí cho K{criteriaCohort}
            </h2>
            <p className="mt-2 text-sm text-[#434651]">
              Hãy tạo bộ đầu tiên cho khóa này để bắt đầu thêm tiêu chí và quy
              tắc quy đổi.
            </p>
            {canCreate ? (
              <Button
                type="button"
                onClick={() => onCreate()}
                className="mt-5 h-10 bg-[#002b6b] text-white hover:bg-[#1a428a]"
              >
                <Plus aria-hidden="true" />
                Tạo bộ tiêu chí mới
              </Button>
            ) : null}
          </section>
        )
      ) : null}

      {/* Template Library Section (shown in the main area when showSamples is true) */}
      {showSamples ? (
        <section
          className="mt-8 border-t border-[#c4c6d2]/50 pt-6"
          aria-labelledby="sample-criteria-title"
        >
          <div className="mb-4">
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
              Thư viện tham khảo
            </p>
            <h2 id="sample-criteria-title" className="mt-0.5 text-xl font-bold">
              Bộ tiêu chí mẫu của hệ thống
            </h2>
            <p className="mt-1 text-sm text-[#434651]">
              Các bộ tiêu chí mẫu được giữ nguyên để tham khảo điều kiện, minh
              chứng và cách tính điểm.
            </p>
          </div>

          {selectedSample ? (
            <SystemTemplateCriteriaDetail
              template={selectedSample}
              onBack={() => setSelectedSample(null)}
            />
          ) : (
              canManageSystemTemplates
                ? systemTemplatesManagementQuery.isPending
                : systemTemplatesQuery.isPending
            ) ? (
            <CardGridSkeleton
              className="mt-4"
              count={1}
              label="Đang tải bộ tiêu chí mẫu"
            />
          ) : systemTemplates.length ? (
            <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {systemTemplates.map((template) => {
                const status = getRuleSetCardStatus(template);
                const isPublished = status === "PUBLISHED";
                return (
                  <article
                    key={template.id}
                    className="flex min-h-64 flex-col rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-5 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid size-11 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
                        <BookOpenCheck aria-hidden="true" className="size-5" />
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${ruleSetStatusClassName(status)}`}
                      >
                        <span
                          className={`size-2 rounded-full ${ruleSetStatusDotColor(status)}`}
                          aria-hidden="true"
                        />
                        {canManageSystemTemplates
                          ? ruleSetStatusLabel(status)
                          : "Mẫu hệ thống"}
                      </span>
                    </div>
                    <p className="mt-4 text-[11px] font-semibold tracking-[0.06em] text-[#747782] uppercase">
                      Phiên bản {template.latestVersion?.versionNumber ?? 1}
                    </p>
                    <h3 className="mt-1 text-xl leading-6 font-bold">
                      {template.name}
                    </h3>
                    <p className="mt-2 text-[13px] leading-[18px] text-[#434651]">
                      {template.description}
                    </p>
                    <p className="mt-3 text-[12px] text-[#434651]">
                      {template.criterionCount} tiêu chí · Mẫu xét tuyển đầu vào
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        canManageSystemTemplates
                          ? onManageSystemTemplate(template.id)
                          : setSelectedSample(template)
                      }
                      className="mt-auto h-10 border-[#395ca5] bg-white text-[#002b6b] hover:bg-[#e9efff]"
                    >
                      <Eye aria-hidden="true" />
                      {canManageSystemTemplates
                        ? "Quản lý mẫu"
                        : "Xem bộ tiêu chí mẫu"}
                    </Button>
                    {canManageSystemTemplates ? (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            requestStatusChange(
                              template,
                              isPublished ? "INACTIVE" : "PUBLISHED",
                            )
                          }
                          className={`h-9 ${
                            isPublished
                              ? "border-[#ba1a1a]/45 text-[#93000a] hover:bg-[#ffdad6]"
                              : "border-[#0b6b3e]/45 text-[#0b6b3e] hover:bg-[#e4f4e8]"
                          }`}
                        >
                          {isPublished ? "Dừng mẫu" : "Kích hoạt"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={deleteMutation.isPending}
                          onClick={() => void remove(template.id)}
                          className="h-9 border-[#ba1a1a]/45 text-[#93000a] hover:bg-[#ffdad6]"
                        >
                          Xóa mẫu
                        </Button>
                      </div>
                    ) : null}
                    {canCreate ? (
                      <Button
                        type="button"
                        onClick={() => onCreate(template.id)}
                        className="mt-2 h-10 bg-[#002b6b] text-white hover:bg-[#1a428a]"
                      >
                        <Copy aria-hidden="true" />
                        Sử dụng lại bộ tiêu chí này
                      </Button>
                    ) : null}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-[#c4c6d2] bg-white p-5 text-sm text-[#434651]">
              Hiện chưa tải được bộ tiêu chí mẫu nào.
            </p>
          )}
        </section>
      ) : null}

      {pendingStatusChange ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rule-set-status-dialog-title"
          className="fixed inset-0 z-50 grid place-items-center bg-[#191c1e]/45 p-4"
        >
          <section className="w-full max-w-md rounded-xl bg-white p-6 shadow-[0_16px_40px_rgba(0,0,0,0.2)]">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#fff3e0] text-[#735a00]">
                <AlertTriangle aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2
                  id="rule-set-status-dialog-title"
                  className="text-lg font-bold"
                >
                  Xác nhận thay đổi trạng thái
                </h2>
                <p className="mt-2 text-sm leading-5 text-[#434651]">
                  {pendingStatusChange.nextStatus === "INACTIVE"
                    ? `Dừng hoạt động “${pendingStatusChange.ruleSet.name}”? Bộ tiêu chí sẽ không được dùng cho cấu hình chương trình mới; các phiên bản nháp vẫn có thể chỉnh sửa.`
                    : getRuleSetCardStatus(pendingStatusChange.ruleSet) === "DRAFT"
                      ? `Kích hoạt “${pendingStatusChange.ruleSet.name}”? Bộ tiêu chí sẽ được công bố và có thể sử dụng cho cấu hình chương trình.`
                      : `Kích hoạt lại “${pendingStatusChange.ruleSet.name}”? Bộ tiêu chí sẽ trở lại trạng thái hoạt động và có thể được dùng cho cấu hình chương trình mới.`}
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={
                  deactivateMutation.isPending || activateMutation.isPending
                }
                onClick={() => setPendingStatusChange(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                disabled={
                  deactivateMutation.isPending || activateMutation.isPending
                }
                onClick={() => void confirmStatusChange()}
                className={
                  pendingStatusChange.nextStatus === "INACTIVE"
                    ? "bg-[#ba1a1a] text-white hover:bg-[#93000a]"
                    : "bg-[#002b6b] text-white hover:bg-[#1a428a]"
                }
              >
                {deactivateMutation.isPending || activateMutation.isPending
                  ? "Đang cập nhật..."
                  : "Xác nhận"}
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </Page>
  );
}

export function EvaluationCriteriaReadOnlyView({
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
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-16">
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
              Cấu hình xét chọn KSTN
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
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
                  <h2 className="mt-1 font-[family-name:var(--font-hanken)] text-xl leading-6 font-bold text-[#191c1e]">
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
