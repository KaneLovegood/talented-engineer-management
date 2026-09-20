'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  AlertTriangle,
  Archive,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Copy,
  Eye,
  EyeOff,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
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
import { Pagination } from '@/components/ui/pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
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
import { notification, notifyApiError } from '@/lib/notification';

import { AssignCoordinatorsDialog } from '../dialogs/assign-coordinators-dialog';
import { RuleSetSetup } from '../setup/rule-set-setup';

const fieldClass =
  'h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-sm outline-none focus:border-accent focus:ring-3 focus:ring-accent/20';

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
      return 'bg-ok-soft text-ok';
    case 'INACTIVE':
      return 'bg-danger-soft text-danger';
    default:
      return 'bg-warn-soft text-warn';
  }
}

function ruleSetStatusDotColor(status: RuleSetCardStatus): string {
  switch (status) {
    case 'PUBLISHED':
      return 'bg-ok';
    case 'INACTIVE':
      return 'bg-danger';
    default:
      return 'bg-warn';
  }
}

export function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">{children}</div>
    </main>
  );
}

export function ScoringCriteriaCreateView({
  initialSystemTemplateId,
  initialTemplateKind,
  initialApplicableCohort,
  initialName,
  initialDescription,
  onCancel,
  onCreated,
}: {
  initialSystemTemplateId?: string;
  initialTemplateKind?: CreateRuleSetInput['templateKind'];
  initialApplicableCohort?: string;
  initialName?: string;
  initialDescription?: string;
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
            <Plus className="size-5" />
          </div>
          <div>
            <h1 className="text-accent text-xl font-bold tracking-tight sm:text-2xl">
              Tạo bộ tiêu chí mới
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Sau khi khởi tạo, hệ thống sẽ mở phiên bản nháp để bạn thêm các tiêu chí và quy tắc.
            </p>
          </div>
        </div>
        <BackButton onClick={onCancel} title="Quay lại danh sách" />
      </div>
      <RuleSetSetup
        initialSystemTemplateId={initialSystemTemplateId}
        initialTemplateKind={initialTemplateKind}
        initialApplicableCohort={initialApplicableCohort}
        initialName={initialName}
        initialDescription={initialDescription}
        onCancel={onCancel}
        onCreated={onCreated}
      />
      {isScrollable ? (
        <div className="border-line/60 mt-8 flex justify-end border-t pt-6">
          <BackButton onClick={onCancel} title="Quay lại danh sách" />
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
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCohort, setSelectedCohort] = useState('ALL');
  const [selectedKind, setSelectedKind] = useState<
    'ALL' | 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | 'UNCLASSIFIED'
  >('ALL');
  const [selectedScope, setSelectedScope] = useState<'ALL' | 'SCHOOL_WIDE' | 'PROGRAM'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<
    'ALL' | 'PUBLISHED' | 'DRAFT' | 'INACTIVE' | 'ARCHIVED'
  >('ALL');
  const [page, setPage] = useState(1);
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
    if (selectedCohort === 'ALL') {
      return undefined;
    }
    const cohort = Number(selectedCohort.replace(/\D/g, ''));
    return Number.isSafeInteger(cohort) && cohort >= 0 ? cohort : undefined;
  }, [selectedCohort]);

  const activeLifecycle: RuleSetLifecycle = selectedStatus === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE';

  const ruleSetsQuery = useQuery(
    ruleSetsQueryOptions({
      lifecycle: activeLifecycle,
      cohort: normalizedCohort,
      page,
      limit: 10,
    }),
  );
  const systemTemplatesQuery = useQuery(
    systemTemplatesQueryOptions(showSamples && !canManageSystemTemplates),
  );
  const systemTemplatesManagementQuery = useQuery(
    systemTemplatesManagementQueryOptions(showSamples && canManageSystemTemplates),
  );
  const rawRuleSets = ruleSetsQuery.data?.items ?? [];
  const pagination = ruleSetsQuery.data?.pagination;

  const cohortOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rawRuleSets) {
      if (r.programId) {
        const match = r.programId.match(/K\d+/i);
        if (match) {
          set.add(match[0].toUpperCase());
        } else {
          set.add(r.programId);
        }
      }
    }
    ['K18', 'K19', 'K20', 'K21'].forEach((k) => set.add(k));
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
  }, [rawRuleSets]);

  const visibleRuleSets = useMemo(() => {
    return rawRuleSets.filter((item) => {
      if (selectedStatus !== 'ALL' && selectedStatus !== 'ARCHIVED') {
        const cardStatus = getRuleSetCardStatus(item);
        if (cardStatus !== selectedStatus) {
          return false;
        }
      }

      if (selectedKind !== 'ALL') {
        if (selectedKind === 'UNCLASSIFIED') {
          if (item.templateKind) {
            return false;
          }
        } else if (item.templateKind !== selectedKind) {
          return false;
        }
      }

      if (selectedScope !== 'ALL') {
        if (item.publicationScope !== selectedScope) {
          return false;
        }
      }

      if (selectedCohort !== 'ALL') {
        const normalizedTarget = selectedCohort.toUpperCase();
        const prog = item.programId?.toUpperCase() || '';
        if (
          !prog.includes(normalizedTarget) &&
          !prog.includes(normalizedTarget.replace(/\D/g, ''))
        ) {
          return false;
        }
      }

      const q = searchQuery.trim().toLowerCase();
      if (!q) {
        return true;
      }

      const matchName = item.name?.toLowerCase().includes(q);
      const matchProgram = item.programId?.toLowerCase().includes(q);
      const matchDesc = item.description?.toLowerCase().includes(q);
      const matchDept = item.managingDepartment?.toLowerCase().includes(q);
      const matchMajor = item.majorName?.toLowerCase().includes(q);
      const matchAuthor = item.authorName?.toLowerCase().includes(q);

      return matchName || matchProgram || matchDesc || matchDept || matchMajor || matchAuthor;
    });
  }, [rawRuleSets, selectedStatus, selectedKind, selectedScope, selectedCohort, searchQuery]);

  const isFilterActive =
    Boolean(searchQuery.trim()) ||
    selectedCohort !== 'ALL' ||
    selectedKind !== 'ALL' ||
    selectedScope !== 'ALL' ||
    selectedStatus !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCohort('ALL');
    setSelectedKind('ALL');
    setSelectedScope('ALL');
    setSelectedStatus('ALL');
    setPage(1);
  };

  const systemTemplates = canManageSystemTemplates
    ? (systemTemplatesManagementQuery.data ?? [])
    : (systemTemplatesQuery.data ?? []);
  const isSearching = ruleSetsQuery.isFetching;
  const isLoading = ruleSetsQuery.isPending;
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

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
            <ClipboardList className="size-5" />
          </div>
          <div>
            <h1 className="text-accent text-xl font-bold tracking-tight sm:text-2xl">
              Tiêu chí đánh giá
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Quản lý danh sách bộ tiêu chí đánh giá, phiên bản quy tắc và phân quyền người phụ
              trách.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {canCreate ? (
            <Button
              type="button"
              onClick={() => onCreate()}
              className="bg-accent hover:bg-accent-strong h-10 shrink-0 px-4 text-white shadow-xs transition-all"
            >
              <Plus aria-hidden="true" className="mr-1.5 size-4" />
              Tạo bộ tiêu chí mới
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowSamples((current) => !current)}
            className={`h-10 shrink-0 ${
              showSamples
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line-strong text-fg hover:bg-bg bg-white'
            }`}
          >
            {showSamples ? (
              <EyeOff aria-hidden="true" className="mr-1.5 size-4" />
            ) : (
              <Eye aria-hidden="true" className="mr-1.5 size-4" />
            )}
            {showSamples ? 'Ẩn thư viện mẫu' : 'Xem thư viện mẫu'}
          </Button>
          {canManageSystemTemplates ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => onCreateSystemTemplate()}
              className="border-accent text-accent hover:bg-accent-soft h-10 shrink-0"
            >
              <Plus aria-hidden="true" className="mr-1.5 size-4" />
              Tạo mẫu hệ thống
            </Button>
          ) : null}
        </div>
      </div>

      {/* Filter Card */}
      <section className="mt-6 rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Bộ lọc tìm kiếm
          </span>
          {isFilterActive && (
            <Button
              type="button"
              variant="ghost"
              onClick={handleResetFilters}
              className="text-accent hover:bg-accent/5 h-7 cursor-pointer gap-1 px-2 text-xs font-semibold"
            >
              <RotateCcw className="size-3" />
              Xóa bộ lọc
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search Input */}
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên bộ tiêu chí, mã, ngành, khoa..."
              aria-label="Tìm kiếm bộ tiêu chí"
              className="bg-bg focus:border-accent h-10 w-full rounded-lg border border-slate-200 pr-4 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Cohort Select */}
          <div className="lg:col-span-2">
            <select
              value={selectedCohort}
              onChange={(e) => {
                setSelectedCohort(e.target.value);
                setPage(1);
              }}
              aria-label="Lọc theo khóa áp dụng"
              className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
            >
              <option value="ALL">Tất cả khóa</option>
              {cohortOptions.map((c) => (
                <option key={c} value={c}>
                  {c.startsWith('K') || c.startsWith('k') ? c.toUpperCase() : `K${c}`}
                </option>
              ))}
            </select>
          </div>

          {/* Template Kind Select */}
          <div className="lg:col-span-2">
            <select
              value={selectedKind}
              onChange={(e) => {
                setSelectedKind(e.target.value as typeof selectedKind);
                setPage(1);
              }}
              aria-label="Lọc theo loại tiêu chí"
              className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
            >
              <option value="ALL">Tất cả loại bộ tiêu chí</option>
              <option value="ADMISSION">Tuyển đầu vào</option>
              <option value="PROMOTION">Xét lên lớp</option>
              <option value="COMPLETION">Hoàn thành chương trình</option>
              <option value="UNCLASSIFIED">Chưa phân loại</option>
            </select>
          </div>

          {/* Scope Select */}
          <div className="lg:col-span-2">
            <select
              value={selectedScope}
              onChange={(e) => {
                setSelectedScope(e.target.value as typeof selectedScope);
                setPage(1);
              }}
              aria-label="Lọc theo phạm vi"
              className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
            >
              <option value="ALL">Tất cả phạm vi</option>
              <option value="SCHOOL_WIDE">Toàn trường</option>
              <option value="PROGRAM">Cấp Khoa</option>
            </select>
          </div>

          {/* Status Select */}
          <div className="lg:col-span-2">
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value as typeof selectedStatus);
                setPage(1);
              }}
              aria-label="Lọc theo trạng thái"
              className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="PUBLISHED">Đang hoạt động</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="INACTIVE">Dừng hoạt động</option>
              <option value="ARCHIVED">Đã lưu trữ</option>
            </select>
          </div>
        </div>
      </section>

      {/* Error Alert */}
      {error ? (
        <div
          role="alert"
          className="border-danger/30 bg-danger-soft text-danger mt-6 flex items-center justify-between gap-3 rounded-xl border p-4 text-sm"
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

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="mt-6">
          <TableSkeleton rows={5} label="Đang tải danh sách bộ tiêu chí..." />
        </div>
      )}

      {/* Data Table View */}
      {!isLoading && visibleRuleSets.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="w-12 px-4 py-3 text-center">
                    STT
                  </th>
                  <th scope="col" className="w-24 px-4 py-3">
                    Khóa
                  </th>
                  <th scope="col" className="min-w-[240px] px-4 py-3">
                    Tên bộ tiêu chí
                  </th>
                  <th scope="col" className="min-w-[180px] px-4 py-3">
                    Ngành / Khoa
                  </th>
                  <th scope="col" className="w-36 px-4 py-3">
                    Loại tiêu chí
                  </th>
                  <th scope="col" className="w-24 px-4 py-3 text-center">
                    Phiên bản
                  </th>
                  <th scope="col" className="w-32 px-4 py-3">
                    Trạng thái
                  </th>
                  <th scope="col" className="w-32 px-4 py-3 text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRuleSets.map((ruleSet, index) => {
                  const latestVersion = ruleSet.latestVersion;
                  const status = getRuleSetCardStatus(ruleSet);
                  const needsNewVersionToEdit =
                    status === 'PUBLISHED' && !isVersionEditableInPlace(latestVersion ?? null);
                  const isStatusChangePending =
                    deactivateVersionMutation.isPending || activateVersionMutation.isPending;
                  const isArchived = activeLifecycle === 'ARCHIVED';
                  const hasMoreActions =
                    !isArchived && ruleSet.isManageable !== false && canDeactivate;

                  const rowBgClass = isArchived
                    ? 'bg-slate-50/40 hover:bg-slate-50/80'
                    : status === 'PUBLISHED'
                      ? 'bg-emerald-50/20 hover:bg-emerald-50/50'
                      : status === 'DRAFT'
                        ? 'bg-amber-50/20 hover:bg-amber-50/50'
                        : 'bg-rose-50/20 hover:bg-rose-50/50';

                  return (
                    <tr
                      key={`${ruleSet.id}-${latestVersion?.id ?? 'default'}`}
                      className={`transition-colors ${rowBgClass}`}
                    >
                      {/* STT */}
                      <td className="px-4 py-3 text-center text-xs text-slate-400">
                        {(page - 1) * 10 + index + 1}
                      </td>

                      {/* Khóa */}
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center rounded border border-slate-200/80 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold whitespace-nowrap text-slate-800">
                          {ruleSet.programId || '—'}
                        </span>
                      </td>

                      {/* Tên bộ tiêu chí */}
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onManage(ruleSet.id, latestVersion?.id)}
                          className="hover:text-accent cursor-pointer text-left font-semibold text-slate-900 transition-colors hover:underline"
                        >
                          {ruleSet.name}
                        </button>
                      </td>

                      {/* Ngành / Khoa */}
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {ruleSet.majorName || 'Tất cả ngành'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ruleSet.managingDepartment || 'Khoa Công nghệ thông tin'}
                        </div>
                      </td>

                      {/* Loại tiêu chí */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
                            ruleSet.templateKind === 'ADMISSION'
                              ? 'border border-indigo-200/60 bg-indigo-50 text-indigo-700'
                              : ruleSet.templateKind === 'PROMOTION'
                                ? 'border border-purple-200/60 bg-purple-50 text-purple-700'
                                : ruleSet.templateKind === 'COMPLETION'
                                  ? 'border border-sky-200/60 bg-sky-50 text-sky-700'
                                  : 'border border-amber-200/60 bg-amber-50 text-amber-700'
                          }`}
                        >
                          {ruleSet.templateKind
                            ? RULE_SET_KIND_LABELS[ruleSet.templateKind]
                            : 'Chưa phân loại'}
                        </span>
                      </td>

                      {/* Phiên bản */}
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium whitespace-nowrap text-slate-700">
                          v{latestVersion?.versionNumber ?? 1}
                        </span>
                      </td>

                      {/* Trạng thái */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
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
                      </td>

                      {/* Thao tác */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            aria-label={`Xem chi tiết bộ tiêu chí ${ruleSet.name}`}
                            title="Xem chi tiết bộ tiêu chí"
                            onClick={() => onManage(ruleSet.id, latestVersion?.id)}
                            className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg p-0 text-slate-400 transition-colors hover:bg-slate-100"
                          >
                            <Eye aria-hidden="true" className="size-4" />
                          </Button>

                          {!isArchived && ruleSet.isManageable !== false && canManage ? (
                            <Button
                              type="button"
                              variant="ghost"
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
                              className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg p-0 text-slate-400 transition-colors hover:bg-slate-100"
                            >
                              <Pencil aria-hidden="true" className="size-4" />
                            </Button>
                          ) : null}

                          {latestVersion && ruleSet.isManageable !== false && canDelete ? (
                            <Button
                              type="button"
                              variant="ghost"
                              aria-label={`Xóa vĩnh viễn phiên bản ${latestVersion.versionNumber}`}
                              title="Xóa vĩnh viễn phiên bản nếu chưa được gắn cho chương trình hay đợt xét tuyển"
                              disabled={deleteVersionMutation.isPending}
                              onClick={() =>
                                setDeleteVersionConfirm({ ruleSet, version: latestVersion })
                              }
                              className="grid size-8 cursor-pointer place-items-center rounded-lg p-0 text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
                            </Button>
                          ) : null}

                          {hasMoreActions ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                aria-label={`Tùy chọn khác cho ${ruleSet.name}`}
                                title="Tùy chọn khác"
                                className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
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
                                        <Power
                                          className="size-4 text-rose-600"
                                          aria-hidden="true"
                                        />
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
                                    <UserCheck className="text-accent size-4" aria-hidden="true" />
                                    Phân quyền Người phụ trách
                                  </DropdownMenuItem>
                                ) : null}

                                {ruleSet.isManageable !== false && canManage ? (
                                  <DropdownMenuItem
                                    onClick={() => onReuse(ruleSet.id, latestVersion?.id)}
                                  >
                                    <Copy className="text-accent size-4" aria-hidden="true" />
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
                                    <Archive className="text-fg-muted size-4" aria-hidden="true" />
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {pagination && pagination.totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              currentCount={visibleRuleSets.length}
              itemLabel="bộ tiêu chí"
              hasPreviousPage={pagination.hasPreviousPage}
              hasNextPage={pagination.hasNextPage}
              onPageChange={(newPage) => setPage(newPage)}
              variant="bordered"
            />
          )}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && visibleRuleSets.length === 0 && (
        <section className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-xs">
          <BookOpenCheck aria-hidden="true" className="text-accent mx-auto size-10" />
          <h3 className="mt-3 text-base font-semibold text-slate-800">
            {selectedStatus === 'ARCHIVED'
              ? 'Không có bộ tiêu chí lưu trữ nào'
              : isFilterActive
                ? 'Không tìm thấy bộ tiêu chí phù hợp'
                : 'Chưa có bộ tiêu chí đang sử dụng'}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {isFilterActive
              ? 'Vui lòng thử thay đổi điều kiện lọc hoặc xóa bộ lọc để xem toàn bộ danh sách.'
              : 'Hãy tạo bộ tiêu chí đầu tiên hoặc mở thư viện mẫu để tham khảo cấu hình.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            {isFilterActive && (
              <Button
                type="button"
                variant="outline"
                onClick={handleResetFilters}
                className="h-9 gap-1.5 text-xs font-semibold"
              >
                <RotateCcw className="size-3.5" />
                Xóa bộ lọc
              </Button>
            )}
            {canCreate && selectedStatus !== 'ARCHIVED' && (
              <Button
                type="button"
                onClick={() => onCreate()}
                className="bg-accent hover:bg-accent-strong h-9 gap-1.5 text-xs text-white"
              >
                <Plus className="size-3.5" />
                Tạo bộ tiêu chí mới
              </Button>
            )}
          </div>
        </section>
      )}

      {/* Template Library Section (shown in the main area when showSamples is true) */}
      {showSamples ? (
        <section
          className="mt-8 space-y-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs"
          aria-labelledby="sample-criteria-title"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-accent text-[11px] font-semibold tracking-wider uppercase">
                Thư viện tham khảo
              </p>
              <h2 id="sample-criteria-title" className="text-lg font-bold text-slate-900">
                Bộ tiêu chí mẫu của hệ thống
              </h2>
              <p className="text-xs text-slate-500">
                Các bộ tiêu chí mẫu được giữ nguyên để tham khảo điều kiện, minh chứng và cách tính
                điểm.
              </p>
            </div>
            {canManageSystemTemplates && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onCreateSystemTemplate()}
                className="border-accent text-accent hover:bg-accent-soft h-9 shrink-0 gap-1.5 text-xs font-semibold"
              >
                <Plus className="size-3.5" />
                Tạo mẫu hệ thống
              </Button>
            )}
          </div>

          {(
            canManageSystemTemplates
              ? systemTemplatesManagementQuery.isPending
              : systemTemplatesQuery.isPending
          ) ? (
            <TableSkeleton rows={3} label="Đang tải bộ tiêu chí mẫu..." />
          ) : systemTemplates.length ? (
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    <tr>
                      <th scope="col" className="w-12 px-4 py-3 text-center">
                        STT
                      </th>
                      <th scope="col" className="w-28 px-4 py-3">
                        Mã mẫu
                      </th>
                      <th scope="col" className="min-w-[200px] px-4 py-3">
                        Tên tiêu chí mẫu
                      </th>
                      <th scope="col" className="w-24 px-4 py-3 text-center">
                        Số tiêu chí
                      </th>
                      <th scope="col" className="w-24 px-4 py-3 text-center">
                        Phiên bản
                      </th>
                      <th scope="col" className="w-32 px-4 py-3">
                        Trạng thái
                      </th>
                      <th scope="col" className="w-44 px-4 py-3 text-right">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {systemTemplates.map((template, idx) => {
                      const status = getRuleSetCardStatus(template);
                      const isPublished = status === 'PUBLISHED';
                      return (
                        <tr key={template.id} className="transition-colors hover:bg-slate-50/80">
                          <td className="px-4 py-3 text-center text-xs text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                            {template.templateCode || 'SYSTEM'}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{template.name}</div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="rounded border border-blue-200/60 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                              {template.criterionCount} tiêu chí
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center font-mono text-xs text-slate-700">
                            v{template.latestVersion?.versionNumber ?? 1}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${isPublished ? 'border border-emerald-200/80 bg-emerald-50 text-emerald-700' : 'border border-slate-200 bg-slate-100 text-slate-600'}`}
                            >
                              <span
                                className={`size-1.5 rounded-full ${isPublished ? 'bg-emerald-500' : 'bg-slate-400'}`}
                              />
                              {canManageSystemTemplates
                                ? ruleSetStatusLabel(status)
                                : 'Mẫu hệ thống'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {canCreate && (
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() => onCreate(template.id)}
                                  className="bg-accent hover:bg-accent-strong h-8 gap-1 px-2.5 text-xs text-white"
                                >
                                  <Copy className="size-3" />
                                  Dùng mẫu
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  canManageSystemTemplates
                                    ? onManageSystemTemplate(template.id)
                                    : onManage(template.id)
                                }
                                className="h-8 gap-1 px-2.5 text-xs"
                              >
                                <Eye className="size-3" />
                                {canManageSystemTemplates ? 'Quản lý' : 'Xem'}
                              </Button>
                              {canManageSystemTemplates && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    aria-label={`Tùy chọn mẫu ${template.name}`}
                                    className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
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
                                          <Power
                                            className="size-4 text-rose-600"
                                            aria-hidden="true"
                                          />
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
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <p className="border-line-strong text-fg-muted rounded-xl border border-dashed bg-white p-5 text-sm">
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
          <div className="bg-bg text-fg-muted rounded-xl p-3 text-xs">
            <p className="text-fg font-semibold">Dữ liệu liên kết được ghi nhận:</p>
            <ul className="text-fg-subtle mt-1.5 list-disc space-y-1 pl-4">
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
