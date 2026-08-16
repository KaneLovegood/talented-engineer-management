'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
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
  UserCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CardGridSkeleton, SearchLoadingSkeleton } from '@/components/ui/skeleton';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { CriteriaProfileDetailDialog } from '@/features/programs/components/criteria-profile-detail-dialog';
import { criteriaProfilesQueryOptions } from '@/features/programs/hooks/programs.queries';
import type { CriteriaProfileDetail } from '@/features/programs/types/programs.types';
import {
  activateRuleSet,
  archiveRuleSet,
  deactivateRuleSet,
  deleteRuleSet,
  publishVersion,
  scoringErrorMessage,
} from '@/features/scoring/api/scoring.api';
import {
  ruleSetsQueryOptions,
  scoringQueryKeys,
  systemTemplatesManagementQueryOptions,
  systemTemplatesQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  DeleteRuleSetBlockedResponse,
  EvaluationCriterion,
  RuleSetLifecycle,
  ScoringRuleSet,
  ScoringRuleSetBlockers,
  ScoringRuleSetListResponse,
  SystemScoringTemplate,
} from '@/features/scoring/types/scoring.types';
import { useDebounce } from '@/hooks/use-debounce';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

import { AssignCoordinatorsDialog } from './assign-coordinators-dialog';
import { RuleSetSetup } from './rule-set-setup';
import { SystemTemplateCriteriaDetail } from './system-template-detail-dialog';

const fieldClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

const metricLabels: Record<string, string> = {
  CONDUCT_SCORE: 'Điểm rèn luyện',
  GPA: 'Điểm trung bình',
};

function metricLabel(metricCode: string): string {
  return metricLabels[metricCode] ?? metricCode;
}

type RuleSetCardStatus = 'DRAFT' | 'PUBLISHED' | 'INACTIVE';

function getRuleSetCardStatus(ruleSet: ScoringRuleSet): RuleSetCardStatus {
  if (!ruleSet.isActive) {
    return 'INACTIVE';
  }
  return ruleSet.latestVersion?.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';
}

function ruleSetStatusLabel(status: RuleSetCardStatus): string {
  switch (status) {
    case 'PUBLISHED':
      return 'Hoạt động';
    case 'INACTIVE':
      return 'Dừng hoạt động';
    default:
      return 'Bản nháp';
  }
}

function ruleSetStatusClassName(status: RuleSetCardStatus): string {
  switch (status) {
    case 'PUBLISHED':
      return 'bg-[#e4f4e8] text-[#0b6b3e]';
    case 'INACTIVE':
      return 'bg-[#ffebee] text-[#ba1a1a]';
    default:
      return 'bg-[#fff3e0] text-[#735a00]';
  }
}

function ruleSetStatusDotColor(status: RuleSetCardStatus): string {
  switch (status) {
    case 'PUBLISHED':
      return 'bg-[#16a34a]';
    case 'INACTIVE':
      return 'bg-[#dc2626]';
    default:
      return 'bg-[#f59e0b]';
  }
}

function toSystemTemplateCriterion(
  item: CriteriaProfileDetail['items'][number],
): EvaluationCriterion {
  return {
    id: item.code,
    versionId: 'SYSTEM',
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
    createdAt: '',
    updatedAt: '',
  };
}

export function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-16">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">{children}</div>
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
        document.documentElement.scrollHeight > document.documentElement.clientHeight + 100,
      );
    };
    checkScrollable();
    window.addEventListener('resize', checkScrollable);
    const observer = new MutationObserver(checkScrollable);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener('resize', checkScrollable);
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
            Sau khi khởi tạo, hệ thống sẽ mở phiên bản nháp để bạn thêm các tiêu chí và quy tắc.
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
  const [activeTab, setActiveTab] = useState<RuleSetLifecycle>('ACTIVE');
  const [selectedSample, setSelectedSample] = useState<SystemScoringTemplate | null>(null);
  const [criteriaCohort, setCriteriaCohort] = useState('');
  const [page, setPage] = useState(1);
  const debouncedCriteriaCohort = useDebounce(criteriaCohort, 300);
  const [showSamples, setShowSamples] = useState(false);
  const { user: currentUser } = useAuthSession();
  const isMajorHeadOrAdmin =
    currentUser?.roleCodes.includes('MAJOR_HEAD') ||
    currentUser?.roleCodes.includes('SYSTEM_ADMINISTRATOR');
  const [delegatingRuleSet, setDelegatingRuleSet] = useState<ScoringRuleSet | null>(null);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    ruleSet: ScoringRuleSet;
    nextStatus: RuleSetCardStatus;
  } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    ruleSet: ScoringRuleSet;
  } | null>(null);
  const [deleteBlocked, setDeleteBlocked] = useState<{
    ruleSet: ScoringRuleSet;
    blockers: ScoringRuleSetBlockers;
  } | null>(null);
  const [archiveConfirm, setArchiveConfirm] = useState<{
    ruleSet: ScoringRuleSet;
  } | null>(null);

  const queryClient = useQueryClient();
  const normalizedCohort = useMemo(() => {
    if (!debouncedCriteriaCohort) {
      return undefined;
    }
    const cohort = Number(debouncedCriteriaCohort);
    return Number.isSafeInteger(cohort) && cohort >= 0 ? cohort : undefined;
  }, [debouncedCriteriaCohort]);
  const ruleSetsQuery = useQuery(
    ruleSetsQueryOptions({
      lifecycle: activeTab,
      cohort: normalizedCohort,
      page,
      limit: 6,
    }),
  );
  const systemTemplatesQuery = useQuery(
    systemTemplatesQueryOptions(showSamples && !canManageSystemTemplates),
  );
  const systemTemplatesManagementQuery = useQuery(
    systemTemplatesManagementQueryOptions(showSamples && canManageSystemTemplates),
  );
  const ruleSets = ruleSetsQuery.data?.items ?? [];
  const pagination = ruleSetsQuery.data?.pagination;

  const groupedRuleSets = useMemo(() => {
    if (activeTab === 'ARCHIVED') {
      return [
        {
          key: 'ARCHIVED' as const,
          title: 'Bộ tiêu chí đã lưu trữ',
          badgeClassName: 'bg-[#e2e8f0] text-[#475569]',
          dotColor: 'bg-[#64748b]',
          items: ruleSets,
        },
      ].filter((group) => group.items.length > 0);
    }

    const published: ScoringRuleSet[] = [];
    const draft: ScoringRuleSet[] = [];
    const inactive: ScoringRuleSet[] = [];

    ruleSets.forEach((ruleSet) => {
      const status = getRuleSetCardStatus(ruleSet);
      if (status === 'PUBLISHED') {
        published.push(ruleSet);
      } else if (status === 'DRAFT') {
        draft.push(ruleSet);
      } else {
        inactive.push(ruleSet);
      }
    });

    return [
      {
        key: 'PUBLISHED' as const,
        title: 'Hoạt động',
        badgeClassName: 'bg-[#e4f4e8] text-[#0b6b3e]',
        dotColor: 'bg-[#16a34a]',
        items: published,
      },
      {
        key: 'DRAFT' as const,
        title: 'Bản nháp',
        badgeClassName: 'bg-[#fff3e0] text-[#735a00]',
        dotColor: 'bg-[#f59e0b]',
        items: draft,
      },
      {
        key: 'INACTIVE' as const,
        title: 'Dừng hoạt động',
        badgeClassName: 'bg-[#ffebee] text-[#ba1a1a]',
        dotColor: 'bg-[#dc2626]',
        items: inactive,
      },
    ].filter((group) => group.items.length > 0);
  }, [activeTab, ruleSets]);

  const systemTemplates = canManageSystemTemplates
    ? (systemTemplatesManagementQuery.data ?? [])
    : (systemTemplatesQuery.data ?? []);
  const hasCriteriaCohort = Boolean(criteriaCohort);
  const isDebouncing = criteriaCohort !== debouncedCriteriaCohort;
  const isSearching = (hasCriteriaCohort && isDebouncing) || ruleSetsQuery.isFetching;
  const isLoading = ruleSetsQuery.isPending || (hasCriteriaCohort && isDebouncing);
  const queryError =
    ruleSetsQuery.error ??
    (canManageSystemTemplates ? systemTemplatesManagementQuery.error : systemTemplatesQuery.error);
  const error = queryError ? scoringErrorMessage(queryError) : null;

  function updateCachedRuleSets(updater: (items: ScoringRuleSet[]) => ScoringRuleSet[]) {
    queryClient.setQueriesData<ScoringRuleSetListResponse>(
      { queryKey: scoringQueryKeys.ruleSetsRoot() },
      (current) => (current ? { ...current, items: updater(current.items) } : current),
    );
  }

  const deactivateMutation = useMutation({
    mutationFn: deactivateRuleSet,
    onSuccess: (ruleSet) => {
      updateCachedRuleSets((items) =>
        items.map((item) => (item.id === ruleSet.id ? ruleSet : item)),
      );
      queryClient.setQueryData<SystemScoringTemplate[]>(
        scoringQueryKeys.systemTemplatesManagement(),
        (current) =>
          current?.map((item) => (item.id === ruleSet.id ? { ...item, ...ruleSet } : item)),
      );
    },
  });

  const activateMutation = useMutation({
    mutationFn: activateRuleSet,
    onSuccess: (ruleSet) => {
      updateCachedRuleSets((items) =>
        items.map((item) => (item.id === ruleSet.id ? ruleSet : item)),
      );
      queryClient.setQueryData<SystemScoringTemplate[]>(
        scoringQueryKeys.systemTemplatesManagement(),
        (current) =>
          current?.map((item) => (item.id === ruleSet.id ? { ...item, ...ruleSet } : item)),
      );
    },
  });

  const archiveMutation = useMutation({
    mutationFn: archiveRuleSet,
    onSuccess: (archivedRuleSet) => {
      updateCachedRuleSets((items) => items.filter((item) => item.id !== archivedRuleSet.id));
      void queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.ruleSetsRoot(),
      });
      setArchiveConfirm(null);
      notification.success('Đã lưu trữ bộ tiêu chí.');
    },
  });

  const publishMutation = useMutation({
    mutationFn: publishVersion,
    onSuccess: (publishedVersion) => {
      updateCachedRuleSets((items) =>
        items.map((item) =>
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
      updateCachedRuleSets((items) => items.filter((item) => item.id !== ruleSetId));
      void queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.ruleSetsRoot(),
      });
      queryClient.setQueryData<SystemScoringTemplate[]>(
        scoringQueryKeys.systemTemplatesManagement(),
        (current) => current?.filter((item) => item.id !== ruleSetId),
      );
      void queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(ruleSetId),
      });
      setDeleteConfirm(null);
      notification.success('Đã xóa vĩnh viễn bộ tiêu chí nháp.');
    },
  });

  function requestStatusChange(ruleSet: ScoringRuleSet, nextStatus: RuleSetCardStatus) {
    if (getRuleSetCardStatus(ruleSet) === nextStatus) {
      return;
    }
    setPendingStatusChange({ ruleSet, nextStatus });
  }

  async function confirmStatusChange() {
    if (!pendingStatusChange) {
      return;
    }
    try {
      if (pendingStatusChange.nextStatus === 'INACTIVE') {
        await deactivateMutation.mutateAsync(pendingStatusChange.ruleSet.id);
      } else {
        if (!pendingStatusChange.ruleSet.isActive) {
          await activateMutation.mutateAsync(pendingStatusChange.ruleSet.id);
        }
        if (pendingStatusChange.ruleSet.latestVersion?.status === 'DRAFT') {
          await publishMutation.mutateAsync(pendingStatusChange.ruleSet.latestVersion);
        }
      }
      notification.success(
        pendingStatusChange.nextStatus === 'INACTIVE'
          ? 'Đã dừng hoạt động bộ tiêu chí.'
          : 'Đã kích hoạt bộ tiêu chí.',
      );
      setPendingStatusChange(null);
    } catch (cause) {
      notifyApiError(cause, {
        fallback: 'Không thể cập nhật trạng thái bộ tiêu chí.',
        id: 'update-rule-set-status-error',
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteConfirm) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(deleteConfirm.ruleSet.id);
    } catch (cause) {
      if (
        axios.isAxiosError(cause) &&
        cause.response?.data &&
        (cause.response.data as { code?: string }).code === 'SCORING_RULE_SET_DELETE_BLOCKED'
      ) {
        const payload = cause.response.data as DeleteRuleSetBlockedResponse;
        const targetRuleSet = deleteConfirm.ruleSet;
        setDeleteConfirm(null);
        setDeleteBlocked({
          ruleSet: targetRuleSet,
          blockers: payload.blockers ?? {
            nonDraftVersionCount: 0,
            programVersionCount: 0,
            evaluationCycleCount: 0,
            applicationCount: 0,
            externalRuleSourceReferenceCount: 0,
          },
        });
        return;
      }
      notifyApiError(cause, {
        fallback: 'Không thể xóa bộ tiêu chí. Vui lòng thử lại.',
        id: 'delete-rule-set-error',
      });
    }
  }

  async function handleConfirmArchive() {
    if (!archiveConfirm) {
      return;
    }
    try {
      await archiveMutation.mutateAsync(archiveConfirm.ruleSet.id);
    } catch (cause) {
      notifyApiError(cause, {
        fallback: 'Không thể lưu trữ bộ tiêu chí.',
        id: 'archive-rule-set-error',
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
            Tạo bộ mới, chỉnh sửa phiên bản nháp hoặc dùng lại tiêu chí từ phiên bản gần nhất.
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
              onChange={(event) => {
                setCriteriaCohort(event.target.value);
                setPage(1);
              }}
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
            onClick={() => {
              setShowSamples((current) => !current);
              setSelectedSample(null);
            }}
            className={`h-10 shrink-0 ${
              showSamples
                ? 'border-[#002b6b] bg-[#e9efff] text-[#002b6b]'
                : 'border-[#aeb8ca] bg-white text-[#191c1e] hover:bg-[#f7f9fc]'
            }`}
          >
            {showSamples ? (
              <EyeOff aria-hidden="true" className="mr-2" />
            ) : (
              <Eye aria-hidden="true" className="mr-2" />
            )}
            {showSamples ? 'Ẩn thư viện mẫu' : 'Xem thư viện mẫu'}
          </Button>
          {canManageSystemTemplates ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => onCreateSystemTemplate()}
              className="h-10 shrink-0 border-[#395ca5] text-[#002b6b] hover:bg-[#e9efff]"
            >
              <Plus aria-hidden="true" className="mr-2" />
              Tạo mẫu hệ thống
            </Button>
          ) : null}
        </div>
      </div>

      <div className="mt-6 flex border-b border-[#c4c6d2]" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ACTIVE'}
          onClick={() => {
            setActiveTab('ACTIVE');
            setPage(1);
          }}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
            activeTab === 'ACTIVE'
              ? 'border-[#002b6b] text-[#002b6b]'
              : 'border-transparent text-[#747782] hover:text-[#191c1e]'
          }`}
        >
          Đang sử dụng
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ARCHIVED'}
          onClick={() => {
            setActiveTab('ARCHIVED');
            setPage(1);
          }}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
            activeTab === 'ARCHIVED'
              ? 'border-[#002b6b] text-[#002b6b]'
              : 'border-transparent text-[#747782] hover:text-[#191c1e]'
          }`}
        >
          <Archive aria-hidden="true" className="size-4" />
          Lưu trữ
        </button>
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

      {isLoading ? (
        <SearchLoadingSkeleton
          className="mt-6"
          label={
            hasCriteriaCohort
              ? `Đang tìm kiếm bộ tiêu chí cho K${criteriaCohort}...`
              : 'Đang tải các bộ tiêu chí gần đây...'
          }
          layout="grid"
        />
      ) : ruleSets.length ? (
        <div className="mt-6 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#191c1e]">
                {hasCriteriaCohort
                  ? `Bộ tiêu chí áp dụng cho K${criteriaCohort}`
                  : activeTab === 'ACTIVE'
                    ? 'Bộ tiêu chí gần đây'
                    : 'Bộ tiêu chí lưu trữ gần đây'}
              </h2>
              <p className="mt-1 text-sm text-[#5d5f68]">
                {hasCriteriaCohort
                  ? `${pagination?.total ?? ruleSets.length} bộ tiêu chí phù hợp.`
                  : 'Nhập số khóa K ở trên nếu bạn muốn thu hẹp danh sách.'}
              </p>
            </div>
            {isSearching ? (
              <span
                className="inline-flex items-center gap-2 text-xs font-medium text-[#395ca5]"
                role="status"
              >
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                Đang cập nhật
              </span>
            ) : null}
          </div>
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
                  <span className={`size-1.5 rounded-full ${group.dotColor}`} aria-hidden="true" />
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
                    latestVersion?.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';
                  const isStatusChangePending =
                    deactivateMutation.isPending || activateMutation.isPending;
                  const isArchived = activeTab === 'ARCHIVED';

                  return (
                    <article
                      key={ruleSet.id}
                      className="flex min-h-64 flex-col rounded-xl border border-[#c4c6d2]/50 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="grid size-11 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
                          <BookOpenCheck aria-hidden="true" className="size-5" />
                        </span>
                        {isArchived ? (
                          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-semibold text-[#475569]">
                            <span className="size-2 rounded-full bg-[#94a3b8]" aria-hidden="true" />
                            <span>Đã lưu trữ</span>
                          </div>
                        ) : (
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
                                  disabled={activeStatus !== 'DRAFT'}
                                  className="bg-white text-[#191c1e]"
                                >
                                  Bản nháp
                                </option>
                                <option
                                  value="PUBLISHED"
                                  disabled={activeStatus !== 'PUBLISHED'}
                                  className="bg-white text-[#191c1e]"
                                >
                                  Hoạt động
                                </option>
                                <option value="INACTIVE" className="bg-white text-[#191c1e]">
                                  Dừng hoạt động
                                </option>
                              </select>
                            ) : (
                              <span>{ruleSetStatusLabel(status)}</span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold tracking-[0.06em] text-[#747782] uppercase">
                          {ruleSet.programId} · Phiên bản {latestVersion?.versionNumber ?? 1}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                            ruleSet.publicationScope === 'SCHOOL_WIDE'
                              ? 'bg-[#d9e2ff] text-[#001944]'
                              : ruleSet.publicationScope === 'SECTOR'
                                ? 'bg-[#fff3e0] text-[#735a00]'
                                : 'bg-[#e8edf5] text-[#395ca5]'
                          }`}
                        >
                          {ruleSet.publicationScope === 'SCHOOL_WIDE' ? 'Toàn trường' : 'Cấp Khoa'}
                        </span>
                        {ruleSet.accessScope ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                              ruleSet.accessScope === 'OWN'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ruleSet.accessScope === 'DELEGATED'
                                  ? 'bg-purple-100 text-purple-800'
                                  : ruleSet.accessScope === 'PROGRAM_ASSIGNED'
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : ruleSet.accessScope === 'MAJOR_WIDE'
                                      ? 'bg-blue-100 text-blue-800'
                                      : ruleSet.accessScope === 'SYSTEM'
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {ruleSet.accessScope === 'OWN'
                              ? 'Của bạn'
                              : ruleSet.accessScope === 'DELEGATED'
                                ? 'Được ủy quyền'
                                : ruleSet.accessScope === 'PROGRAM_ASSIGNED'
                                  ? 'Theo chương trình'
                                  : ruleSet.accessScope === 'MAJOR_WIDE'
                                    ? 'Toàn ngành'
                                    : ruleSet.accessScope === 'SYSTEM'
                                      ? 'Hệ thống'
                                      : 'Chỉ xem'}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="mt-1 text-xl leading-6 font-bold">{ruleSet.name}</h3>
                      <p className="mt-1 text-xs font-medium text-[#395ca5]">
                        {ruleSet.managingDepartment || 'Khoa Công nghệ thông tin'}
                        {ruleSet.majorName ? ` · Ngành: ${ruleSet.majorName}` : ''}
                      </p>
                      {ruleSet.authorName ? (
                        <p className="mt-1 text-xs text-[#434651]">
                          <span className="text-[#747782]">Tác giả:</span>{' '}
                          <span className="font-semibold text-[#191c1e]">{ruleSet.authorName}</span>
                          {ruleSet.authorRole ? (
                            <span className="text-[#5d5f68]"> ({ruleSet.authorRole})</span>
                          ) : null}
                        </p>
                      ) : null}
                      <p className="mt-2 text-[13px] leading-[18px] text-[#434651]">
                        {ruleSet.description || 'Chưa có mô tả cho bộ tiêu chí này.'}
                      </p>
                      {isArchived && ruleSet.archivedAt ? (
                        <p className="mt-2 text-xs font-medium text-[#64748b]">
                          Lưu trữ: {new Date(ruleSet.archivedAt).toLocaleDateString('vi-VN')}
                        </p>
                      ) : null}
                      {!isArchived ? (
                        <div className="mt-auto grid gap-2 pt-5">
                          {ruleSet.isManageable !== false && canManage ? (
                            <Button
                              type="button"
                              onClick={() => onManage(ruleSet.id)}
                              className="h-10 bg-[#002b6b] text-white hover:bg-[#1a428a]"
                            >
                              <Pencil aria-hidden="true" />
                              Quản lý và thêm tiêu chí
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => onManage(ruleSet.id)}
                              className="h-10 border-[#395ca5] text-[#002b6b] hover:bg-[#e9efff]"
                            >
                              <Eye aria-hidden="true" />
                              Xem chi tiết tiêu chí
                            </Button>
                          )}
                          {isMajorHeadOrAdmin && ruleSet.isManageable !== false ? (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setDelegatingRuleSet(ruleSet)}
                              className="h-10 border-[#002b6b]/40 text-[#002b6b] hover:bg-[#d9e2ff]/30"
                            >
                              <UserCheck aria-hidden="true" />
                              Phân quyền Người phụ trách
                            </Button>
                          ) : null}
                          {ruleSet.isManageable !== false && canManage ? (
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
                          {ruleSet.isManageable !== false && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setArchiveConfirm({ ruleSet })}
                              className="h-10 border-[#475569]/30 text-[#334155] hover:bg-[#f1f5f9]"
                            >
                              <Archive aria-hidden="true" />
                              Lưu trữ bộ tiêu chí
                            </Button>
                          )}
                          {ruleSet.isManageable !== false && canDelete ? (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={deleteMutation.isPending}
                              onClick={() => setDeleteConfirm({ ruleSet })}
                              className="h-10 border-[#ba1a1a]/45 text-[#93000a] hover:bg-[#ffdad6]"
                            >
                              <Trash2 aria-hidden="true" />
                              Xóa vĩnh viễn
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
          {pagination && pagination.totalPages > 1 ? (
            <nav
              aria-label="Phân trang bộ tiêu chí"
              className="flex flex-col gap-3 border-t border-[#c4c6d2]/60 pt-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm text-[#5d5f68]">
                Trang {pagination.page}/{pagination.totalPages} · {pagination.total} bộ tiêu chí
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={!pagination.hasPreviousPage || ruleSetsQuery.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="h-9 bg-white"
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Trang trước
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!pagination.hasNextPage || ruleSetsQuery.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                  className="h-9 bg-white"
                >
                  Trang sau
                  <ChevronRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </nav>
          ) : null}
        </div>
      ) : (
        <section className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white p-6 text-center">
          <BookOpenCheck aria-hidden="true" className="size-8 text-[#395ca5]" />
          <h2 className="mt-4 text-lg font-semibold">
            {hasCriteriaCohort
              ? activeTab === 'ACTIVE'
                ? `Chưa có bộ tiêu chí cho K${criteriaCohort}`
                : `Chưa có bộ tiêu chí được lưu trữ cho K${criteriaCohort}`
              : activeTab === 'ACTIVE'
                ? 'Chưa có bộ tiêu chí đang sử dụng'
                : 'Chưa có bộ tiêu chí lưu trữ'}
          </h2>
          <p className="mt-2 text-sm text-[#434651]">
            {activeTab === 'ACTIVE'
              ? hasCriteriaCohort
                ? 'Hãy tạo bộ đầu tiên cho khóa này để bắt đầu thêm tiêu chí và quy tắc quy đổi.'
                : 'Hãy tạo bộ tiêu chí đầu tiên hoặc mở thư viện mẫu để tham khảo.'
              : 'Hiện chưa có bộ tiêu chí nào của khóa này chuyển vào danh sách lưu trữ.'}
          </p>
          {activeTab === 'ACTIVE' && canCreate ? (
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
      )}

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
              Các bộ tiêu chí mẫu được giữ nguyên để tham khảo điều kiện, minh chứng và cách tính
              điểm.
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
            <CardGridSkeleton className="mt-4" count={1} label="Đang tải bộ tiêu chí mẫu" />
          ) : systemTemplates.length ? (
            <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {systemTemplates.map((template) => {
                const status = getRuleSetCardStatus(template);
                const isPublished = status === 'PUBLISHED';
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
                        {canManageSystemTemplates ? ruleSetStatusLabel(status) : 'Mẫu hệ thống'}
                      </span>
                    </div>
                    <p className="mt-4 text-[11px] font-semibold tracking-[0.06em] text-[#747782] uppercase">
                      Phiên bản {template.latestVersion?.versionNumber ?? 1}
                    </p>
                    <h3 className="mt-1 text-xl leading-6 font-bold">{template.name}</h3>
                    {template.authorName ? (
                      <p className="mt-1 text-xs text-[#434651]">
                        <span className="text-[#747782]">Tác giả:</span>{' '}
                        <span className="font-semibold text-[#191c1e]">{template.authorName}</span>
                        {template.authorRole ? (
                          <span className="text-[#5d5f68]"> ({template.authorRole})</span>
                        ) : null}
                      </p>
                    ) : null}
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
                      {canManageSystemTemplates ? 'Quản lý mẫu' : 'Xem bộ tiêu chí mẫu'}
                    </Button>
                    {canManageSystemTemplates ? (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            requestStatusChange(template, isPublished ? 'INACTIVE' : 'PUBLISHED')
                          }
                          className={`h-9 ${
                            isPublished
                              ? 'border-[#ba1a1a]/45 text-[#93000a] hover:bg-[#ffdad6]'
                              : 'border-[#0b6b3e]/45 text-[#0b6b3e] hover:bg-[#e4f4e8]'
                          }`}
                        >
                          {isPublished ? 'Dừng mẫu' : 'Kích hoạt'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={deleteMutation.isPending}
                          onClick={() => setDeleteConfirm({ ruleSet: template })}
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
                <h2 id="rule-set-status-dialog-title" className="text-lg font-bold">
                  Xác nhận thay đổi trạng thái
                </h2>
                <p className="mt-2 text-sm leading-5 text-[#434651]">
                  {pendingStatusChange.nextStatus === 'INACTIVE'
                    ? `Dừng hoạt động “${pendingStatusChange.ruleSet.name}”? Bộ tiêu chí sẽ không được dùng cho cấu hình chương trình mới; các phiên bản nháp vẫn có thể chỉnh sửa.`
                    : getRuleSetCardStatus(pendingStatusChange.ruleSet) === 'DRAFT'
                      ? `Kích hoạt “${pendingStatusChange.ruleSet.name}”? Bộ tiêu chí sẽ được công bố và có thể sử dụng cho cấu hình chương trình.`
                      : `Kích hoạt lại “${pendingStatusChange.ruleSet.name}”? Bộ tiêu chí sẽ trở lại trạng thái hoạt động và có thể được dùng cho cấu hình chương trình mới.`}
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={deactivateMutation.isPending || activateMutation.isPending}
                onClick={() => setPendingStatusChange(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                disabled={deactivateMutation.isPending || activateMutation.isPending}
                onClick={() => void confirmStatusChange()}
                className={
                  pendingStatusChange.nextStatus === 'INACTIVE'
                    ? 'bg-[#ba1a1a] text-white hover:bg-[#93000a]'
                    : 'bg-[#002b6b] text-white hover:bg-[#1a428a]'
                }
              >
                {deactivateMutation.isPending || activateMutation.isPending
                  ? 'Đang cập nhật...'
                  : 'Xác nhận'}
              </Button>
            </div>
          </section>
        </div>
      ) : null}

      {deleteConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-rule-set-dialog-title"
          className="fixed inset-0 z-50 grid place-items-center bg-[#191c1e]/45 p-4"
        >
          <section className="w-full max-w-md rounded-xl bg-white p-6 shadow-[0_16px_40px_rgba(0,0,0,0.2)]">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#ffdad6] text-[#ba1a1a]">
                <Trash2 aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 id="delete-rule-set-dialog-title" className="text-lg font-bold">
                  Xác nhận xóa vĩnh viễn
                </h2>
                <p className="mt-2 text-sm leading-5 text-[#434651]">
                  Xóa vĩnh viễn bộ tiêu chí nháp chưa từng được sử dụng. Thao tác này không thể
                  hoàn tác.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteConfirm(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => void handleConfirmDelete()}
                className="bg-[#ba1a1a] text-white hover:bg-[#93000a]"
              >
                {deleteMutation.isPending ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
              </Button>
            </div>
          </section>
        </div>
      ) : null}

      {deleteBlocked ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-blocked-dialog-title"
          className="fixed inset-0 z-50 grid place-items-center bg-[#191c1e]/45 p-4"
        >
          <section className="w-full max-w-lg rounded-xl bg-white p-6 shadow-[0_16px_40px_rgba(0,0,0,0.2)]">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#fff3e0] text-[#735a00]">
                <AlertTriangle aria-hidden="true" className="size-5" />
              </span>
              <div className="flex-1">
                <h2 id="delete-blocked-dialog-title" className="text-lg font-bold text-[#191c1e]">
                  Không thể xóa vĩnh viễn
                </h2>
                <p className="mt-2 text-sm leading-5 text-[#434651]">
                  Bộ tiêu chí đã có dữ liệu liên kết nên không thể xóa vĩnh viễn. Hãy lưu trữ để bảo
                  toàn lịch sử.
                </p>
                <div className="mt-3 rounded-lg bg-[#f7f9fc] p-3 text-xs text-[#434651]">
                  <p className="font-semibold text-[#191c1e]">Dữ liệu liên kết được ghi nhận:</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#5d5f68]">
                    {deleteBlocked.blockers.nonDraftVersionCount > 0 ? (
                      <li>
                        {deleteBlocked.blockers.nonDraftVersionCount} phiên bản đã công bố hoặc lưu
                        trữ
                      </li>
                    ) : null}
                    {deleteBlocked.blockers.programVersionCount > 0 ? (
                      <li>
                        {deleteBlocked.blockers.programVersionCount} chương trình đào tạo đang liên
                        kết
                      </li>
                    ) : null}
                    {deleteBlocked.blockers.evaluationCycleCount > 0 ? (
                      <li>
                        {deleteBlocked.blockers.evaluationCycleCount} đợt xét chọn đang áp dụng
                      </li>
                    ) : null}
                    {deleteBlocked.blockers.applicationCount > 0 ? (
                      <li>{deleteBlocked.blockers.applicationCount} hồ sơ sinh viên đã đăng ký</li>
                    ) : null}
                    {deleteBlocked.blockers.externalRuleSourceReferenceCount > 0 ? (
                      <li>
                        {deleteBlocked.blockers.externalRuleSourceReferenceCount} tiêu chí của bộ
                        khác đang kế thừa quy tắc
                      </li>
                    ) : null}
                  </ul>
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setDeleteBlocked(null)}>
                Quay lại
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const target = deleteBlocked.ruleSet;
                  setDeleteBlocked(null);
                  setArchiveConfirm({ ruleSet: target });
                }}
                className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
              >
                <Archive aria-hidden="true" className="mr-1.5 size-4" />
                Lưu trữ bộ tiêu chí
              </Button>
            </div>
          </section>
        </div>
      ) : null}

      {archiveConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-rule-set-dialog-title"
          className="fixed inset-0 z-50 grid place-items-center bg-[#191c1e]/45 p-4"
        >
          <section className="w-full max-w-md rounded-xl bg-white p-6 shadow-[0_16px_40px_rgba(0,0,0,0.2)]">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
                <Archive aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 id="archive-rule-set-dialog-title" className="text-lg font-bold">
                  Xác nhận lưu trữ bộ tiêu chí
                </h2>
                <p className="mt-2 text-sm leading-5 text-[#434651]">
                  Lưu trữ bộ tiêu chí này? Bộ sẽ không thể được dùng cho cấu hình mới, nhưng dữ liệu
                  và lịch sử liên quan vẫn được giữ nguyên.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={archiveMutation.isPending}
                onClick={() => setArchiveConfirm(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                disabled={archiveMutation.isPending}
                onClick={() => void handleConfirmArchive()}
                className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
              >
                {archiveMutation.isPending ? 'Đang lưu trữ...' : 'Lưu trữ bộ tiêu chí'}
              </Button>
            </div>
          </section>
        </div>
      ) : null}

      <AssignCoordinatorsDialog
        isOpen={Boolean(delegatingRuleSet)}
        onClose={() => setDelegatingRuleSet(null)}
        ruleSet={delegatingRuleSet}
      />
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
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const profilesQuery = useQuery(criteriaProfilesQueryOptions());
  const profiles = profilesQuery.data ?? [];
  const isLoading = profilesQuery.isPending;
  const error = profilesQuery.error ? getApiErrorMessage(profilesQuery.error) : null;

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
              Xem các phiên bản tiêu chí đang được sử dụng, gồm điều kiện, cách tính điểm, minh
              chứng và những nội dung nghiệp vụ còn chờ xác nhận.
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
          <BookOpenCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <p>
            Đây là dữ liệu chỉ đọc theo từng phiên bản. Nội dung được đánh dấu “Còn mở” chưa phải là
            quy tắc đã được phê duyệt để áp dụng tự động.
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
              const isValid = profile.validationStatus === 'VALID';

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
                        isValid ? 'bg-[#e4f4e8] text-[#0b6b3e]' : 'bg-[#fff3e0] text-[#735a00]'
                      }`}
                    >
                      {isValid ? (
                        <CircleCheck aria-hidden="true" className="size-3.5" />
                      ) : (
                        <AlertTriangle aria-hidden="true" className="size-3.5" />
                      )}
                      {isValid ? 'Có thể áp dụng' : 'Cần xác nhận'}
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
                      <dt className="text-[11px] text-[#747782]">Năm đại học</dt>
                      <dd className="mt-1 text-sm font-semibold">{profile.universityYear}</dd>
                    </div>
                    <div className="rounded-lg bg-[#f2f4f7] p-3">
                      <dt className="text-[11px] text-[#747782]">Số tiêu chí</dt>
                      <dd className="mt-1 text-sm font-semibold">{profile.criterionCount}</dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex items-start gap-2 text-[12px] leading-4 text-[#735a00]">
                    <FileQuestion aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>
                      {profile.unresolvedQuestionCount
                        ? `${profile.unresolvedQuestionCount} nội dung nghiệp vụ còn mở`
                        : 'Không còn nội dung nghiệp vụ mở'}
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
