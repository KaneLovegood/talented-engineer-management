'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  LoaderCircle,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CardGridSkeleton, SearchLoadingSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  activateVersion,
  archiveRuleSet,
  archiveVersion,
  cloneVersion,
  deactivateVersion,
  deleteRuleSet,
  deleteVersion,
  publishVersion,
  scoringErrorMessage,
} from '@/features/scoring/api/scoring.api';
import {
  ruleSetsQueryOptions,
  scoringQueryKeys,
  systemTemplatesManagementQueryOptions,
  systemTemplatesQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import {
  type CreateRuleSetInput,
  type DeleteRuleSetBlockedResponse,
  isVersionEditableInPlace,
  type RuleSetLifecycle,
  type ScoringRuleSet,
  type ScoringRuleSetBlockers,
  type ScoringRuleSetListResponse,
  type SystemScoringTemplate,
} from '@/features/scoring/types/scoring.types';
import { useDebounce } from '@/hooks/use-debounce';
import { notification, notifyApiError } from '@/lib/notification';

import { AssignCoordinatorsDialog } from '../dialogs/assign-coordinators-dialog';
import { RuleSetSetup } from '../setup/rule-set-setup';

const fieldClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

const RULE_SET_KIND_LABELS: Record<'ADMISSION' | 'PROMOTION' | 'COMPLETION', string> = {
  ADMISSION: 'Tuyển đầu vào',
  COMPLETION: 'Hoàn thành chương trình',
  PROMOTION: 'Xét lên lớp',
};

const metricLabels: Record<string, string> = {
  CONDUCT_SCORE: 'Điểm rèn luyện',
  GPA: 'Điểm trung bình',
};

function metricLabel(metricCode: string): string {
  return metricLabels[metricCode] ?? metricCode;
}

type RuleSetCardStatus = 'DRAFT' | 'PUBLISHED' | 'INACTIVE';

function getRuleSetCardStatus(ruleSet: ScoringRuleSet): RuleSetCardStatus {
  if (ruleSet.latestVersion?.isActive === false) {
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

export function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">{children}</div>
    </main>
  );
}

export function ScoringCriteriaCreateView({
  initialSystemTemplateId,
  initialTemplateKind,
  initialApplicableCohort,
  onCancel,
  onCreated,
}: {
  initialSystemTemplateId?: string;
  initialTemplateKind?: CreateRuleSetInput['templateKind'];
  initialApplicableCohort?: string;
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
        initialTemplateKind={initialTemplateKind}
        initialApplicableCohort={initialApplicableCohort}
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

export function ScoringCriteriaManagerList({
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
  topNav,
}: {
  canCreate: boolean;
  canDeactivate: boolean;
  canDelete: boolean;
  canManage: boolean;
  onCreate: (systemTemplateId?: string) => void;
  onManage: (ruleSetId: string, versionId?: string) => void;
  onReuse: (ruleSetId: string, versionId?: string) => void;
  canManageSystemTemplates: boolean;
  onCreateSystemTemplate: () => void;
  onManageSystemTemplate: (templateId: string) => void;
  topNav?: React.ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<RuleSetLifecycle>('ACTIVE');
  const [criteriaCohort, setCriteriaCohort] = useState('');
  const [page, setPage] = useState(1);
  const debouncedCriteriaCohort = useDebounce(criteriaCohort, 300);
  const [showSamples, setShowSamples] = useState(false);
  const { canUpdate, canApprove } = useRbac();
  const isMajorHeadOrAdmin = canUpdate('CRITERIA') || canApprove('CRITERIA');
  const [delegatingRuleSet, setDelegatingRuleSet] = useState<ScoringRuleSet | null>(null);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    ruleSet: ScoringRuleSet;
    nextStatus: RuleSetCardStatus;
  } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    ruleSet: ScoringRuleSet;
  } | null>(null);
  const [deleteVersionConfirm, setDeleteVersionConfirm] = useState<{
    ruleSet: ScoringRuleSet;
    version: NonNullable<ScoringRuleSet['latestVersion']>;
  } | null>(null);
  const [deleteBlocked, setDeleteBlocked] = useState<{
    ruleSet: ScoringRuleSet;
    blockers: ScoringRuleSetBlockers;
  } | null>(null);
  const [archiveConfirm, setArchiveConfirm] = useState<{
    ruleSet: ScoringRuleSet;
    version?: NonNullable<ScoringRuleSet['latestVersion']>;
  } | null>(null);
  const [cloneConfirm, setCloneConfirm] = useState<{
    ruleSet: ScoringRuleSet;
    versionId?: string;
  } | null>(null);

  const queryClient = useQueryClient();

  const cloneMutation = useMutation({
    mutationFn: ({ ruleSetId, versionId }: { ruleSetId: string; versionId?: string }) =>
      cloneVersion(ruleSetId, versionId),
    onSuccess: (version, vars) => {
      void queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(vars.ruleSetId),
      });
      void queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.ruleSetsRoot(),
      });
      notification.success(`Đã tạo phiên bản mới (Phiên bản ${version.versionNumber}).`);
      setCloneConfirm(null);
      onManage(vars.ruleSetId, version.id);
    },
    onError: (error) => {
      notifyApiError(error, {
        fallback: 'Không thể tạo phiên bản mới. Vui lòng thử lại.',
        id: 'clone-version-from-list-error',
      });
    },
  });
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

  const deactivateVersionMutation = useMutation({ mutationFn: deactivateVersion });
  const activateVersionMutation = useMutation({ mutationFn: activateVersion });

  const archiveRuleSetMutation = useMutation({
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

  const archiveVersionMutation = useMutation({
    mutationFn: archiveVersion,
    onSuccess: (archivedVersion) => {
      updateCachedRuleSets((items) =>
        items.filter((item) => item.latestVersion?.id !== archivedVersion.id),
      );
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
      void queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(archivedVersion.ruleSetId),
      });
      setArchiveConfirm(null);
      notification.success(`Đã lưu trữ phiên bản ${archivedVersion.versionNumber}.`);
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
      notification.success('Đã xóa vĩnh viễn bộ tiêu chí không còn được sử dụng.');
    },
  });

  const deleteVersionMutation = useMutation({
    mutationFn: deleteVersion,
    onSuccess: (_, versionId) => {
      updateCachedRuleSets((items) => items.filter((item) => item.latestVersion?.id !== versionId));
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all });
      setDeleteVersionConfirm(null);
      notification.success('Đã xóa vĩnh viễn phiên bản tiêu chí.');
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
    const version = pendingStatusChange.ruleSet.latestVersion;
    if (!version) {
      return;
    }
    try {
      if (pendingStatusChange.nextStatus === 'INACTIVE') {
        await deactivateVersionMutation.mutateAsync(version.id);
      } else {
        if (version.isActive === false) {
          await activateVersionMutation.mutateAsync(version.id);
        }
        if (version.status === 'DRAFT') {
          await publishMutation.mutateAsync(version);
        }
      }
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all });
      notification.success(
        pendingStatusChange.nextStatus === 'INACTIVE'
          ? 'Đã dừng hoạt động phiên bản tiêu chí.'
          : 'Đã kích hoạt phiên bản tiêu chí.',
      );
      setPendingStatusChange(null);
    } catch (cause) {
      notifyApiError(cause, {
        fallback: 'Không thể cập nhật trạng thái phiên bản tiêu chí.',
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

  async function handleConfirmDeleteVersion() {
    if (!deleteVersionConfirm) {
      return;
    }
    try {
      await deleteVersionMutation.mutateAsync(deleteVersionConfirm.version.id);
    } catch (cause) {
      notifyApiError(cause, {
        fallback: 'Không thể xóa phiên bản tiêu chí. Vui lòng thử lại.',
        id: 'delete-scoring-version-from-list-error',
      });
    }
  }

  async function handleConfirmArchive() {
    if (!archiveConfirm) {
      return;
    }
    try {
      if (archiveConfirm.version) {
        await archiveVersionMutation.mutateAsync(archiveConfirm.version.id);
      } else {
        await archiveRuleSetMutation.mutateAsync(archiveConfirm.ruleSet.id);
      }
    } catch (cause) {
      notifyApiError(cause, {
        fallback: archiveConfirm.version
          ? 'Không thể lưu trữ phiên bản này.'
          : 'Không thể lưu trữ bộ tiêu chí.',
        id: 'archive-rule-set-error',
      });
    }
  }

  return (
    <Page>
      {topNav}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-3xl">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
            Cấu hình xét chọn KSTN
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
            Tiêu chí đánh giá
          </h1>
          <p className="mt-2 text-sm leading-5 text-[#434651]">
            Tạo bộ mới, chỉnh sửa phiên bản nháp hoặc dùng lại tiêu chí từ phiên bản gần nhất.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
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
          className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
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
          className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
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
              <div className="space-y-4">
                {group.items.map((ruleSet) => {
                  const latestVersion = ruleSet.latestVersion;
                  const status = getRuleSetCardStatus(ruleSet);
                  const needsNewVersionToEdit =
                    status === 'PUBLISHED' && !isVersionEditableInPlace(latestVersion ?? null);
                  const activeStatus =
                    latestVersion?.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';
                  const isStatusChangePending =
                    deactivateVersionMutation.isPending || activateVersionMutation.isPending;
                  const isArchived = activeTab === 'ARCHIVED';
                  const hasMoreActions =
                    !isArchived && ruleSet.isManageable !== false && canDeactivate;

                  return (
                    <article
                      key={`${ruleSet.id}-${latestVersion?.id ?? 'default'}`}
                      onClick={() => onManage(ruleSet.id, latestVersion?.id)}
                      className={`group relative flex cursor-pointer flex-col gap-5 rounded-2xl border p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition-all duration-200 hover:shadow-md lg:flex-row lg:items-center lg:justify-between ${
                        isArchived
                          ? 'border-l-4 border-slate-200/90 border-l-slate-400 bg-slate-50/40'
                          : status === 'PUBLISHED'
                            ? 'border-l-4 border-slate-200/90 border-l-emerald-500 bg-white hover:border-l-emerald-600'
                            : status === 'DRAFT'
                              ? 'border-l-4 border-slate-200/90 border-l-amber-500 bg-white hover:border-l-amber-600'
                              : 'border-l-4 border-slate-200/90 border-l-rose-500 bg-white hover:border-l-rose-600'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-4">
                        <span
                          className={`grid size-12 shrink-0 place-items-center rounded-2xl border shadow-2xs ${
                            isArchived
                              ? 'border-slate-200 bg-slate-100 text-slate-500'
                              : status === 'PUBLISHED'
                                ? 'border-emerald-200/60 bg-emerald-50/80 text-emerald-700'
                                : status === 'DRAFT'
                                  ? 'border-amber-200/60 bg-amber-50/80 text-amber-700'
                                  : 'border-rose-200/60 bg-rose-50/80 text-rose-700'
                          }`}
                        >
                          <BookOpenCheck aria-hidden="true" className="size-6" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                isArchived
                                  ? 'border border-slate-200 bg-slate-100 text-slate-600'
                                  : status === 'PUBLISHED'
                                    ? 'border border-emerald-200/80 bg-emerald-50 text-emerald-700'
                                    : status === 'DRAFT'
                                      ? 'border border-amber-200/80 bg-amber-50 text-amber-700'
                                      : 'border border-rose-200/80 bg-rose-50 text-rose-700'
                              }`}
                            >
                              <span
                                className={`size-1.5 rounded-full ${
                                  isArchived
                                    ? 'bg-slate-400'
                                    : status === 'PUBLISHED'
                                      ? 'bg-emerald-500'
                                      : status === 'DRAFT'
                                        ? 'bg-amber-500'
                                        : 'bg-rose-500'
                                }`}
                                aria-hidden="true"
                              />
                              {isArchived ? 'Đã lưu trữ' : ruleSetStatusLabel(status)}
                            </span>

                            <span className="rounded-md border border-slate-200/70 bg-slate-100/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                              {ruleSet.programId} · Phiên bản {latestVersion?.versionNumber ?? 1}
                            </span>
                            <span
                              className={`rounded-md px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                ruleSet.publicationScope === 'SCHOOL_WIDE'
                                  ? 'bg-[#d9e2ff] text-[#001944]'
                                  : ruleSet.publicationScope === 'SECTOR'
                                    ? 'bg-[#fff3e0] text-[#735a00]'
                                    : 'bg-[#e8edf5] text-[#395ca5]'
                              }`}
                            >
                              {ruleSet.publicationScope === 'SCHOOL_WIDE'
                                ? 'Toàn trường'
                                : 'Cấp Khoa'}
                            </span>
                            <span
                              className={`rounded-md px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                ruleSet.templateKind
                                  ? 'bg-indigo-50 text-indigo-800'
                                  : 'border border-amber-300 bg-amber-50 text-amber-900'
                              }`}
                              title={
                                ruleSet.templateKind
                                  ? undefined
                                  : 'Bộ tiêu chí chưa phân loại không thể chọn cho đợt xét duyệt mới.'
                              }
                            >
                              {ruleSet.templateKind
                                ? RULE_SET_KIND_LABELS[ruleSet.templateKind]
                                : 'Chưa phân loại'}
                            </span>
                            {ruleSet.accessScope ? (
                              <span
                                className={`rounded-md px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                  ruleSet.accessScope === 'OWN'
                                    ? 'border border-emerald-200/50 bg-emerald-50 text-emerald-800'
                                    : ruleSet.accessScope === 'DELEGATED'
                                      ? 'border border-purple-200/50 bg-purple-50 text-purple-800'
                                      : ruleSet.accessScope === 'PROGRAM_ASSIGNED'
                                        ? 'border border-indigo-200/50 bg-indigo-50 text-indigo-800'
                                        : ruleSet.accessScope === 'MAJOR_WIDE'
                                          ? 'border border-blue-200/50 bg-blue-50 text-blue-800'
                                          : ruleSet.accessScope === 'SYSTEM'
                                            ? 'border border-rose-200/50 bg-rose-50 text-rose-800'
                                            : 'bg-slate-100 text-slate-700'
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

                          <h3 className="mt-1.5 text-lg leading-snug font-bold text-slate-900 transition-colors group-hover:text-[#002b6b]">
                            {ruleSet.name}
                          </h3>

                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                            <span className="font-medium text-[#395ca5]">
                              {ruleSet.managingDepartment || 'Khoa Công nghệ thông tin'}
                              {ruleSet.majorName ? ` · Ngành: ${ruleSet.majorName}` : ''}
                            </span>
                            {ruleSet.authorName ? (
                              <>
                                <span className="text-slate-300">•</span>
                                <span>
                                  Tác giả:{' '}
                                  <strong className="font-medium text-slate-800">
                                    {ruleSet.authorName}
                                  </strong>
                                  {ruleSet.authorRole ? (
                                    <span className="text-slate-500"> ({ruleSet.authorRole})</span>
                                  ) : null}
                                </span>
                              </>
                            ) : null}
                            {isArchived && ruleSet.archivedAt ? (
                              <>
                                <span className="text-slate-300">•</span>
                                <span className="font-medium text-slate-500">
                                  Lưu trữ:{' '}
                                  {new Date(ruleSet.archivedAt).toLocaleDateString('vi-VN')}
                                </span>
                              </>
                            ) : null}
                          </div>

                          <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                            {ruleSet.description ? (
                              ruleSet.description
                            ) : (
                              <span className="text-slate-400 italic">
                                Chưa có mô tả cho bộ tiêu chí này.
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 pt-3 lg:border-t-0 lg:border-l lg:border-slate-100 lg:pt-0 lg:pl-6"
                      >
                        <Button
                          type="button"
                          variant="outline"
                          aria-label={`Xem chi tiết bộ tiêu chí ${ruleSet.name}`}
                          title="Xem chi tiết bộ tiêu chí"
                          onClick={() => onManage(ruleSet.id, latestVersion?.id)}
                          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200/80 bg-slate-50/80 text-slate-700 transition hover:border-[#002b6b]/40 hover:bg-[#e9efff]/50 hover:text-[#002b6b]"
                        >
                          <Eye aria-hidden="true" className="size-4" />
                        </Button>
                        {!isArchived && ruleSet.isManageable !== false && canManage ? (
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Quản lý bộ tiêu chí ${ruleSet.name}`}
                            title={
                              needsNewVersionToEdit
                                ? 'Chỉnh sửa bộ tiêu chí (Tạo phiên bản mới)'
                                : 'Quản lý và thêm tiêu chí'
                            }
                            onClick={() => {
                              if (needsNewVersionToEdit) {
                                setCloneConfirm({ ruleSet, versionId: latestVersion?.id });
                              } else {
                                onManage(ruleSet.id, latestVersion?.id);
                              }
                            }}
                            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200/80 bg-slate-50/80 text-slate-700 transition hover:border-[#002b6b]/40 hover:bg-[#e9efff]/50 hover:text-[#002b6b]"
                          >
                            <Pencil aria-hidden="true" className="size-4" />
                          </Button>
                        ) : null}
                        {latestVersion && ruleSet.isManageable !== false && canDelete ? (
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Xóa vĩnh viễn phiên bản ${latestVersion.versionNumber}`}
                            title="Xóa vĩnh viễn phiên bản nếu chưa được gắn cho chương trình hay đợt xét tuyển"
                            disabled={deleteVersionMutation.isPending}
                            onClick={() =>
                              setDeleteVersionConfirm({ ruleSet, version: latestVersion })
                            }
                            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:border-rose-300 hover:bg-rose-100"
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </Button>
                        ) : null}

                        {hasMoreActions ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              aria-label={`Tùy chọn khác cho ${ruleSet.name}`}
                              title="Tùy chọn khác"
                              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200/80 bg-slate-50/80 text-slate-700 transition hover:border-[#002b6b]/40 hover:bg-[#e9efff]/50 hover:text-[#002b6b] focus-visible:ring-2 focus-visible:ring-[#002b6b]/20"
                            >
                              <MoreVertical className="size-4" aria-hidden="true" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent side="bottom" align="end">
                              <DropdownMenuLabel>Tùy chọn & Trạng thái</DropdownMenuLabel>

                              {canDeactivate && !isArchived ? (
                                <>
                                  {status === 'PUBLISHED' ? (
                                    <DropdownMenuItem
                                      disabled={isStatusChangePending}
                                      onClick={() => requestStatusChange(ruleSet, 'INACTIVE')}
                                    >
                                      <Power className="size-4 text-rose-600" aria-hidden="true" />
                                      Dừng hoạt động phiên bản
                                    </DropdownMenuItem>
                                  ) : status === 'DRAFT' ? (
                                    <>
                                      <DropdownMenuItem
                                        disabled={isStatusChangePending}
                                        onClick={() => requestStatusChange(ruleSet, 'PUBLISHED')}
                                      >
                                        <CheckCircle2
                                          className="size-4 text-emerald-600"
                                          aria-hidden="true"
                                        />
                                        Công bố phiên bản
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        disabled={isStatusChangePending}
                                        onClick={() => requestStatusChange(ruleSet, 'INACTIVE')}
                                      >
                                        <Power
                                          className="size-4 text-rose-600"
                                          aria-hidden="true"
                                        />
                                        Dừng hoạt động phiên bản
                                      </DropdownMenuItem>
                                    </>
                                  ) : (
                                    <DropdownMenuItem
                                      disabled={isStatusChangePending}
                                      onClick={() => requestStatusChange(ruleSet, 'PUBLISHED')}
                                    >
                                      <RotateCcw
                                        className="size-4 text-emerald-600"
                                        aria-hidden="true"
                                      />
                                      Kích hoạt lại phiên bản
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuSeparator />
                                </>
                              ) : null}
                              {isMajorHeadOrAdmin && ruleSet.isManageable !== false ? (
                                <DropdownMenuItem onClick={() => setDelegatingRuleSet(ruleSet)}>
                                  <UserCheck className="size-4 text-[#002b6b]" aria-hidden="true" />
                                  Phân quyền Người phụ trách
                                </DropdownMenuItem>
                              ) : null}
                              {ruleSet.isManageable !== false && canManage ? (
                                <DropdownMenuItem
                                  onClick={() => onReuse(ruleSet.id, latestVersion?.id)}
                                >
                                  <Copy className="size-4 text-[#395ca5]" aria-hidden="true" />
                                  Bổ sung từ tiêu chí cũ
                                </DropdownMenuItem>
                              ) : null}
                              {ruleSet.isManageable !== false ? (
                                <DropdownMenuItem
                                  onClick={() =>
                                    setArchiveConfirm({
                                      ruleSet,
                                      version:
                                        latestVersion?.status === 'DRAFT'
                                          ? latestVersion
                                          : undefined,
                                    })
                                  }
                                >
                                  <Archive className="size-4 text-[#475569]" aria-hidden="true" />
                                  {latestVersion?.status === 'DRAFT'
                                    ? 'Lưu trữ phiên bản'
                                    : 'Lưu trữ bộ tiêu chí'}
                                </DropdownMenuItem>
                              ) : null}
                              {latestVersion && ruleSet.isManageable !== false && canDelete ? (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    destructive
                                    disabled={deleteVersionMutation.isPending}
                                    onClick={() =>
                                      setDeleteVersionConfirm({ ruleSet, version: latestVersion })
                                    }
                                  >
                                    <Trash2 className="size-4" aria-hidden="true" />
                                    Xóa vĩnh viễn
                                  </DropdownMenuItem>
                                </>
                              ) : null}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </div>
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

          {(
            canManageSystemTemplates
              ? systemTemplatesManagementQuery.isPending
              : systemTemplatesQuery.isPending
          ) ? (
            <CardGridSkeleton className="mt-4" count={1} label="Đang tải bộ tiêu chí mẫu" />
          ) : systemTemplates.length ? (
            <div className="space-y-4">
              {systemTemplates.map((template) => {
                const status = getRuleSetCardStatus(template);
                const isPublished = status === 'PUBLISHED';
                return (
                  <article
                    key={template.id}
                    onClick={() =>
                      canManageSystemTemplates
                        ? onManageSystemTemplate(template.id)
                        : onManage(template.id)
                    }
                    className={`group relative flex cursor-pointer flex-col gap-5 rounded-2xl border p-5 shadow-2xs transition-all duration-200 hover:shadow-md lg:flex-row lg:items-center lg:justify-between ${
                      isPublished
                        ? 'border-l-4 border-slate-200/90 border-l-emerald-500 bg-[#f8fafc]/60 hover:border-l-emerald-600'
                        : 'border-l-4 border-slate-200/90 border-l-slate-400 bg-slate-50/40'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <span
                        className={`grid size-12 shrink-0 place-items-center rounded-2xl border shadow-2xs ${
                          isPublished
                            ? 'border-emerald-200/60 bg-emerald-50/80 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-500'
                        }`}
                      >
                        <BookOpenCheck aria-hidden="true" className="size-6" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                              isPublished
                                ? 'border border-emerald-200/80 bg-emerald-50 text-emerald-700'
                                : 'border border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            <span
                              className={`size-1.5 rounded-full ${isPublished ? 'bg-emerald-500' : 'bg-slate-400'}`}
                              aria-hidden="true"
                            />
                            {canManageSystemTemplates ? ruleSetStatusLabel(status) : 'Mẫu hệ thống'}
                          </span>

                          <span className="rounded-md border border-slate-200/70 bg-slate-100/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                            Phiên bản {template.latestVersion?.versionNumber ?? 1}
                          </span>
                          <span className="rounded-md border border-blue-200/60 bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-blue-700 uppercase">
                            {template.criterionCount} tiêu chí
                          </span>
                        </div>

                        <h3 className="mt-1.5 text-lg leading-snug font-bold text-slate-900 transition-colors group-hover:text-[#002b6b]">
                          {template.name}
                        </h3>

                        {template.authorName ? (
                          <p className="mt-1 text-xs text-slate-500">
                            <span>Tác giả: </span>
                            <strong className="font-medium text-slate-800">
                              {template.authorName}
                            </strong>
                            {template.authorRole ? (
                              <span className="text-slate-500"> ({template.authorRole})</span>
                            ) : null}
                          </p>
                        ) : null}

                        <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                          {template.description}
                        </p>
                      </div>
                    </div>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex shrink-0 flex-wrap items-center gap-3 border-t border-slate-100 pt-3 lg:border-t-0 lg:border-l lg:border-slate-200/80 lg:pt-0 lg:pl-6"
                    >
                      {canCreate ? (
                        <Button
                          type="button"
                          onClick={() => onCreate(template.id)}
                          className="h-10 gap-1.5 rounded-xl bg-[#002b6b] px-4 text-sm font-medium text-white shadow-2xs hover:bg-[#1a428a]"
                        >
                          <Copy aria-hidden="true" className="size-4" />
                          Dùng mẫu này
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          canManageSystemTemplates
                            ? onManageSystemTemplate(template.id)
                            : onManage(template.id)
                        }
                        className="h-10 gap-1.5 rounded-xl border-[#395ca5]/50 px-4 text-sm font-medium text-[#002b6b] hover:bg-[#e9efff]/50"
                      >
                        <Eye aria-hidden="true" className="size-4" />
                        {canManageSystemTemplates ? 'Quản lý' : 'Xem mẫu'}
                      </Button>

                      {canManageSystemTemplates ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label={`Tùy chọn mẫu ${template.name}`}
                            className="grid size-10 cursor-pointer place-items-center rounded-xl border border-slate-200/80 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                          >
                            <MoreVertical className="size-4" aria-hidden="true" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent side="bottom" align="end">
                            <DropdownMenuLabel>Quản lý mẫu</DropdownMenuLabel>
                            <DropdownMenuItem
                              onClick={() =>
                                requestStatusChange(
                                  template,
                                  isPublished ? 'INACTIVE' : 'PUBLISHED',
                                )
                              }
                            >
                              {isPublished ? (
                                <>
                                  <Power className="size-4 text-rose-600" aria-hidden="true" />
                                  Dừng hoạt động mẫu
                                </>
                              ) : (
                                <>
                                  <CheckCircle2
                                    className="size-4 text-emerald-600"
                                    aria-hidden="true"
                                  />
                                  Kích hoạt mẫu
                                </>
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              destructive
                              disabled={deleteMutation.isPending}
                              onClick={() => setDeleteConfirm({ ruleSet: template })}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                              Xóa mẫu hệ thống
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </div>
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

      <ConfirmationModal
        isOpen={Boolean(pendingStatusChange)}
        onClose={() => setPendingStatusChange(null)}
        variant={pendingStatusChange?.nextStatus === 'INACTIVE' ? 'warning' : 'info'}
        title="Xác nhận thay đổi trạng thái"
        description={
          pendingStatusChange
            ? pendingStatusChange.nextStatus === 'INACTIVE'
              ? `Dừng hoạt động phiên bản ${pendingStatusChange.ruleSet.latestVersion?.versionNumber} của “${pendingStatusChange.ruleSet.name}”? Phiên bản này sẽ không được dùng cho cấu hình chương trình mới.`
              : getRuleSetCardStatus(pendingStatusChange.ruleSet) === 'DRAFT'
                ? `Công bố phiên bản ${pendingStatusChange.ruleSet.latestVersion?.versionNumber} của “${pendingStatusChange.ruleSet.name}”? Phiên bản này sẽ có thể sử dụng cho cấu hình chương trình.`
                : `Kích hoạt lại phiên bản ${pendingStatusChange.ruleSet.latestVersion?.versionNumber} của “${pendingStatusChange.ruleSet.name}”? Phiên bản này sẽ có thể được dùng cho cấu hình chương trình mới.`
            : ''
        }
        confirmText={
          pendingStatusChange?.nextStatus === 'INACTIVE' ? 'Dừng hoạt động' : 'Kích hoạt'
        }
        isLoading={deactivateVersionMutation.isPending || activateVersionMutation.isPending}
        onConfirm={confirmStatusChange}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        variant="danger"
        title="Xác nhận xóa vĩnh viễn"
        description={
          deleteConfirm?.ruleSet.archivedAt
            ? 'Xóa vĩnh viễn bộ tiêu chí đã lưu trữ nếu chưa được gắn cho chương trình hay đợt xét tuyển nào. Toàn bộ phiên bản, tiêu chí và quy tắc đi kèm sẽ bị xóa và không thể hoàn tác.'
            : 'Xóa vĩnh viễn bộ tiêu chí nếu chưa được gắn cho chương trình hay đợt xét tuyển nào. Thao tác này không thể hoàn tác.'
        }
        confirmText="Xóa vĩnh viễn"
        isLoading={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteVersionConfirm)}
        onClose={() => setDeleteVersionConfirm(null)}
        variant="danger"
        title="Xác nhận xóa phiên bản"
        description={`Xóa vĩnh viễn phiên bản ${deleteVersionConfirm?.version.versionNumber} và toàn bộ tiêu chí, quy tắc đi kèm? Phiên bản này chưa được gắn cho chương trình hay đợt xét tuyển nào. Thao tác này không thể hoàn tác.`}
        confirmText="Xóa phiên bản"
        isLoading={deleteVersionMutation.isPending}
        onConfirm={handleConfirmDeleteVersion}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteBlocked)}
        onClose={() => setDeleteBlocked(null)}
        variant="warning"
        title="Không thể xóa vĩnh viễn"
        description={
          deleteBlocked?.ruleSet.archivedAt
            ? 'Bộ tiêu chí đã được gắn cho chương trình, đợt xét tuyển hoặc có dữ liệu liên kết nên phải tiếp tục được lưu trữ.'
            : 'Bộ tiêu chí đã được gắn cho chương trình, đợt xét tuyển hoặc có dữ liệu liên kết nên không thể xóa vĩnh viễn. Hãy lưu trữ để bảo toàn lịch sử.'
        }
        cancelText="Quay lại"
        confirmText={deleteBlocked?.ruleSet.archivedAt ? 'Đóng' : 'Lưu trữ bộ tiêu chí'}
        onConfirm={() => {
          if (!deleteBlocked) {
            return;
          }
          if (deleteBlocked.ruleSet.archivedAt) {
            setDeleteBlocked(null);
            return;
          }
          const target = deleteBlocked.ruleSet;
          setDeleteBlocked(null);
          setArchiveConfirm({ ruleSet: target });
        }}
      >
        {deleteBlocked ? (
          <div className="rounded-xl bg-[#f7f9fc] p-3 text-xs text-[#434651]">
            <p className="font-semibold text-[#191c1e]">Dữ liệu liên kết được ghi nhận:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#5d5f68]">
              {deleteBlocked.blockers.programVersionCount > 0 ? (
                <li>
                  {deleteBlocked.blockers.programVersionCount} chương trình đào tạo đang liên kết
                </li>
              ) : null}
              {(deleteBlocked.blockers.programCycleCount ??
                deleteBlocked.blockers.evaluationCycleCount ??
                0) > 0 ? (
                <li>
                  {deleteBlocked.blockers.programCycleCount ??
                    deleteBlocked.blockers.evaluationCycleCount}{' '}
                  đợt xét chọn đang áp dụng
                </li>
              ) : null}
              {deleteBlocked.blockers.applicationCount > 0 ? (
                <li>{deleteBlocked.blockers.applicationCount} hồ sơ sinh viên đã đăng ký</li>
              ) : null}
              {deleteBlocked.blockers.externalRuleSourceReferenceCount > 0 ? (
                <li>
                  {deleteBlocked.blockers.externalRuleSourceReferenceCount} tiêu chí của bộ khác
                  đang kế thừa quy tắc
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}
      </ConfirmationModal>

      <ConfirmationModal
        isOpen={Boolean(archiveConfirm)}
        onClose={() => setArchiveConfirm(null)}
        variant="archive"
        title={
          archiveConfirm?.version ? 'Xác nhận lưu trữ phiên bản' : 'Xác nhận lưu trữ bộ tiêu chí'
        }
        description={
          archiveConfirm?.version
            ? `Lưu trữ phiên bản ${archiveConfirm.version.versionNumber}? Các phiên bản khác của bộ tiêu chí vẫn được giữ nguyên.`
            : 'Lưu trữ bộ tiêu chí này? Bộ sẽ không thể được dùng cho cấu hình mới, nhưng dữ liệu và lịch sử liên quan vẫn được giữ nguyên.'
        }
        confirmText="Lưu trữ"
        isLoading={archiveRuleSetMutation.isPending || archiveVersionMutation.isPending}
        onConfirm={handleConfirmArchive}
      />

      <ConfirmationModal
        isOpen={Boolean(cloneConfirm)}
        onClose={() => setCloneConfirm(null)}
        variant="edit"
        title="Tạo phiên bản mới để chỉnh sửa"
        description={
          cloneConfirm ? (
            <>
              Bộ tiêu chí <strong>&quot;{cloneConfirm.ruleSet.name}&quot;</strong> đã được công bố.
              Để chỉnh sửa, hệ thống sẽ tạo một <strong>phiên bản mới</strong> dựa trên phiên bản
              này mà không ảnh hưởng tới phiên bản đang áp dụng.
            </>
          ) : null
        }
        note="Bạn có muốn tạo phiên bản mới để bắt đầu chỉnh sửa tiêu chí?"
        confirmText="Tạo phiên bản mới"
        isLoading={cloneMutation.isPending}
        onConfirm={() => {
          if (cloneConfirm) {
            cloneMutation.mutate({
              ruleSetId: cloneConfirm.ruleSet.id,
              versionId: cloneConfirm.versionId,
            });
          }
        }}
      />

      <AssignCoordinatorsDialog
        isOpen={Boolean(delegatingRuleSet)}
        onClose={() => setDelegatingRuleSet(null)}
        ruleSet={delegatingRuleSet}
      />
    </Page>
  );
}
