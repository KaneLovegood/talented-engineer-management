'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  AlertTriangle,
  ArrowUpDown,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Eye,
  Layers,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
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
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  activateVersion,
  cloneVersion,
  deactivateVersion,
  deleteRuleSet,
  deleteVersion,
  publishVersion,
  scoringErrorMessage,
} from '@/features/scoring/api/scoring.api';
import { ruleSetsQueryOptions, scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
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

import { RuleSetSetup } from '../setup/rule-set-setup';

const fieldClass =
  'h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-sm font-normal outline-none transition hover:border-slate-400/80 focus:border-accent focus:ring-1 focus:ring-accent/25';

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

function getStatusChangeDescription(
  change: { ruleSet: ScoringRuleSet; nextStatus: RuleSetCardStatus } | null,
): string {
  if (!change) {
    return '';
  }
  const versionNum = change.ruleSet.latestVersion?.versionNumber ?? 1;
  const name = change.ruleSet.name;
  if (change.nextStatus === 'INACTIVE') {
    return `Dừng hoạt động phiên bản ${versionNum} của “${name}”? Phiên bản này sẽ không được dùng cho cấu hình chương trình mới.`;
  }
  if (getRuleSetCardStatus(change.ruleSet) === 'DRAFT') {
    return `Công bố phiên bản ${versionNum} của “${name}”? Phiên bản này sẽ có thể sử dụng cho cấu hình chương trình.`;
  }
  return `Kích hoạt lại phiên bản ${versionNum} của “${name}”? Phiên bản này sẽ có thể được dùng cho cấu hình chương trình mới.`;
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
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {children}
      </div>
    </main>
  );
}

export function ScoringCriteriaCreateView({
  initialSystemTemplateId,
  initialTemplateKind,
  initialApplicableCohort,
  initialFacultyCode,
  initialMajorCode,
  initialName,
  initialDescription,
  onCancel,
  onCreated,
}: {
  initialSystemTemplateId?: string;
  initialTemplateKind?: CreateRuleSetInput['templateKind'];
  initialApplicableCohort?: string;
  initialFacultyCode?: string;
  initialMajorCode?: string;
  initialName?: string;
  initialDescription?: string;
  onCancel: () => void;
  onCreated: (ruleSet: ScoringRuleSet) => Promise<void>;
}) {
  return (
    <Page>
      <PageHeader
        backButton={<BackButton onClick={onCancel} title="Quay lại danh sách" />}
        icon={Plus}
        title="Tạo bộ tiêu chí mới"
        subtitle="Thiết lập thông tin và cấu hình ban đầu cho bộ tiêu chí đánh giá"
      />
      <RuleSetSetup
        initialSystemTemplateId={initialSystemTemplateId}
        initialTemplateKind={initialTemplateKind}
        initialApplicableCohort={initialApplicableCohort}
        initialFacultyCode={initialFacultyCode}
        initialMajorCode={initialMajorCode}
        initialName={initialName}
        initialDescription={initialDescription}
        onCancel={onCancel}
        onCreated={onCreated}
      />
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
  canManageSystemTemplates,
  onCreateSystemTemplate,
  onManageSystemTemplate: _onManageSystemTemplate,
  topNav,
  statusTab = 'PUBLISHED',
}: {
  canCreate: boolean;
  canDeactivate: boolean;
  canDelete: boolean;
  canManage: boolean;
  onCreate: (systemTemplateId?: string) => void;
  onManage: (ruleSetId: string, versionId?: string) => void;
  canManageSystemTemplates: boolean;
  onCreateSystemTemplate: () => void;
  onManageSystemTemplate?: (templateId: string) => void;
  topNav?: React.ReactNode;
  statusTab?: RuleSetCardStatus | 'ALL';
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCohort, setSelectedCohort] = useState('ALL');
  const [selectedKind, setSelectedKind] = useState<
    'ALL' | 'ADMISSION' | 'PROMOTION' | 'COMPLETION'
  >('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [statusTab]);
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

  const activeLifecycle: RuleSetLifecycle = 'ACTIVE';

  const ruleSetsQuery = useQuery(
    ruleSetsQueryOptions({
      lifecycle: activeLifecycle,
      cohort: normalizedCohort,
      page,
      limit: pageSize,
      q: searchQuery.trim() || undefined,
      templateKind: selectedKind !== 'ALL' ? selectedKind : undefined,
    }),
  );
  const rawRuleSets = ruleSetsQuery.data?.items ?? [];
  const pagination = ruleSetsQuery.data?.pagination;
  const visiblePageSize = pagination && pagination.total <= 5 ? 5 : pageSize;

  const cohortOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rawRuleSets) {
      if (r.entryCohortCode) {
        const match = r.entryCohortCode.match(/K\d+/i);
        if (match) {
          set.add(match[0].toUpperCase());
        } else {
          set.add(r.entryCohortCode);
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
      const cardStatus = getRuleSetCardStatus(item);
      if (statusTab !== 'ALL' && cardStatus !== statusTab) {
        return false;
      }

      if (selectedKind !== 'ALL') {
        if (item.templateKind !== selectedKind) {
          return false;
        }
      }

      if (selectedCohort !== 'ALL') {
        const normalizedTarget = selectedCohort.toUpperCase();
        const prog = item.entryCohortCode?.toUpperCase() || '';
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
      const matchProgram = item.entryCohortCode?.toLowerCase().includes(q);
      const matchDesc = item.description?.toLowerCase().includes(q);
      const matchDept = item.managingDepartment?.toLowerCase().includes(q);
      const matchMajor = item.majorName?.toLowerCase().includes(q);
      const matchAuthor = item.authorName?.toLowerCase().includes(q);

      return matchName || matchProgram || matchDesc || matchDept || matchMajor || matchAuthor;
    });
  }, [rawRuleSets, statusTab, selectedKind, selectedCohort, searchQuery]);

  const isFilterActive =
    Boolean(searchQuery.trim()) || selectedCohort !== 'ALL' || selectedKind !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCohort('ALL');
    setSelectedKind('ALL');
    setPage(1);
  };

  type RuleSetSortField = 'cohort' | 'name' | 'kind' | 'version' | 'status';
  const [sortField, setSortField] = useState<RuleSetSortField>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (field: RuleSetSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: RuleSetSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  const sortedRuleSets = useMemo(() => {
    return [...visibleRuleSets].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'cohort') {
        cmp = (a.entryCohortCode ?? '').localeCompare(b.entryCohortCode ?? '', 'vi');
      } else if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, 'vi');
      } else if (sortField === 'kind') {
        cmp = (a.templateKind ?? '').localeCompare(b.templateKind ?? '');
      } else if (sortField === 'version') {
        const vA = a.latestVersion?.versionNumber ?? 0;
        const vB = b.latestVersion?.versionNumber ?? 0;
        cmp = vA - vB;
      } else if (sortField === 'status') {
        cmp = getRuleSetCardStatus(a).localeCompare(getRuleSetCardStatus(b));
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [visibleRuleSets, sortField, sortDirection]);

  const isSearching = ruleSetsQuery.isFetching;
  const isLoading = ruleSetsQuery.isPending;
  const error = ruleSetsQuery.error ? scoringErrorMessage(ruleSetsQuery.error) : null;

  function updateCachedRuleSets(updater: (items: ScoringRuleSet[]) => ScoringRuleSet[]) {
    queryClient.setQueriesData<ScoringRuleSetListResponse>(
      { queryKey: scoringQueryKeys.ruleSetsRoot() },
      (current) => (current ? { ...current, items: updater(current.items) } : current),
    );
  }

  const deactivateVersionMutation = useMutation({ mutationFn: deactivateVersion });
  const activateVersionMutation = useMutation({ mutationFn: activateVersion });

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
    const isDraft = version.status === 'DRAFT';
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
          : isDraft
            ? 'Đã công bố phiên bản tiêu chí.'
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

  return (
    <Page>
      {/* Header */}
      <PageHeader
        icon={ClipboardList}
        title="Tiêu chí đánh giá"
        subtitle="Quản lý danh sách và cấu hình các bộ tiêu chí đánh giá Kỹ sư Tài năng"
        actions={
          canCreate ? (
            canManageSystemTemplates ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  type="button"
                  title="Tùy chọn tạo mới"
                  aria-label="Tùy chọn tạo mới"
                  className="bg-accent hover:bg-accent-strong inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
                >
                  <Plus className="size-3.5" />
                  <span>Tạo mới</span>
                  <ChevronDown className="size-3.5 opacity-80" />
                </DropdownMenuTrigger>
                <DropdownMenuContent side="bottom" align="end" className="w-56">
                  <DropdownMenuLabel>Tùy chọn tạo mới</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => onCreate()}>
                    <Plus className="mr-2 size-4" />
                    <span>Tạo bộ tiêu chí mới</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onCreateSystemTemplate()}>
                    <Layers className="mr-2 size-4" />
                    <span>Tạo mẫu hệ thống</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                type="button"
                onClick={() => onCreate()}
                title="Tạo bộ tiêu chí mới"
                aria-label="Tạo bộ tiêu chí mới"
                className="bg-accent hover:bg-accent-strong flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
              >
                <Plus className="size-3.5" />
                <span>Tạo bộ tiêu chí</span>
              </Button>
            )
          ) : null
        }
      />

      {/* Unified Filter Card */}
      <section className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {topNav}
          {isFilterActive && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-accent flex cursor-pointer items-center gap-1 text-xs font-medium hover:underline"
            >
              <RotateCcw className="size-3" /> Xóa bộ lọc
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-2.5 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search Input */}
          <div className="relative sm:col-span-2 lg:col-span-8">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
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
              className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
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
              className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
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
              className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
            >
              <option value="ALL">Tất cả loại bộ tiêu chí</option>
              <option value="ADMISSION">Tuyển đầu vào</option>
              <option value="PROMOTION">Xét lên lớp</option>
              <option value="COMPLETION">Hoàn thành chương trình</option>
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
            onClick={() => void ruleSetsQuery.refetch()}
            className="h-9 bg-white"
          >
            <RefreshCw aria-hidden="true" />
            Thử lại
          </Button>
        </div>
      ) : null}

      {/* Data Table View */}
      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
        {isSearching && (
          <div className="bg-accent/10 h-0.5 w-full overflow-hidden">
            <div className="bg-accent h-full w-1/3 animate-[pulse_1s_ease-in-out_infinite]" />
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
            <thead className="table-header-brand border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th scope="col" className="w-12 px-4 py-3 text-center">
                  STT
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('cohort')}
                  className="group w-24 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                >
                  Khóa {renderSortIcon('cohort')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('name')}
                  className="group min-w-[240px] cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                >
                  Tên bộ tiêu chí {renderSortIcon('name')}
                </th>
                <th scope="col" className="min-w-[180px] px-4 py-3">
                  Ngành / Khoa
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('kind')}
                  className="group w-36 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                >
                  Loại tiêu chí {renderSortIcon('kind')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('version')}
                  className="group w-24 cursor-pointer px-4 py-3 text-center select-none hover:bg-slate-100/70"
                >
                  Phiên bản {renderSortIcon('version')}
                </th>
                <th scope="col" className="w-32 px-4 py-3 text-right">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <TableRowsSkeleton columns={7} rows={5} />
              ) : visibleRuleSets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center">
                    <BookOpenCheck aria-hidden="true" className="text-accent mx-auto size-10" />
                    <h3 className="mt-3 text-base font-semibold text-slate-800">
                      {rawRuleSets.length > 0
                        ? 'Không tìm thấy bộ tiêu chí phù hợp'
                        : 'Chưa có bộ tiêu chí nào'}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {rawRuleSets.length > 0
                        ? 'Thử thay đổi từ khóa hoặc xóa bộ lọc để xem toàn bộ danh sách.'
                        : 'Bắt đầu bằng cách tạo bộ tiêu chí mới.'}
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-2">
                      {isFilterActive ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleResetFilters}
                          className="h-9 gap-1.5 text-xs font-semibold"
                        >
                          <RotateCcw className="size-3.5" />
                          Xóa bộ lọc
                        </Button>
                      ) : canCreate ? (
                        <Button
                          type="button"
                          onClick={() => onCreate()}
                          className="bg-accent hover:bg-accent-strong h-9 gap-1.5 text-xs text-white"
                        >
                          <Plus className="size-3.5" />
                          Tạo bộ tiêu chí mới
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                <>
                  {sortedRuleSets.map((ruleSet, index) => {
                    const latestVersion = ruleSet.latestVersion;
                    const status = getRuleSetCardStatus(ruleSet);
                    const needsNewVersionToEdit =
                      status === 'PUBLISHED' && !isVersionEditableInPlace(latestVersion ?? null);
                    const isStatusChangePending =
                      deactivateVersionMutation.isPending || activateVersionMutation.isPending;

                    return (
                      <tr
                        key={`${ruleSet.id}-${latestVersion?.id ?? 'default'}`}
                        onClick={() => onManage(ruleSet.id, latestVersion?.id)}
                        className="bg-surface cursor-pointer transition-colors hover:bg-slate-100/80"
                      >
                        {/* STT */}
                        <td className="px-4 py-3 text-center text-xs text-slate-400">
                          {(page - 1) * pageSize + index + 1}
                        </td>

                        {/* Khóa */}
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-semibold text-slate-800">
                            {ruleSet.entryCohortCode || '—'}
                          </span>
                        </td>

                        {/* Tên bộ tiêu chí */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`size-1.5 shrink-0 rounded-full ${
                                status === 'PUBLISHED'
                                  ? 'bg-emerald-500'
                                  : status === 'DRAFT'
                                    ? 'bg-amber-500'
                                    : 'bg-slate-400'
                              }`}
                              title={ruleSetStatusLabel(status)}
                              aria-label={ruleSetStatusLabel(status)}
                            />
                            <button
                              type="button"
                              onClick={() => onManage(ruleSet.id, latestVersion?.id)}
                              className="hover:text-accent cursor-pointer text-left font-semibold text-slate-900 transition-colors hover:underline"
                            >
                              {ruleSet.name}
                            </button>
                          </div>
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
                          <span className="text-xs font-medium whitespace-nowrap text-slate-700">
                            {ruleSet.templateKind
                              ? RULE_SET_KIND_LABELS[ruleSet.templateKind]
                              : 'Chưa phân loại'}
                          </span>
                        </td>

                        {/* Phiên bản */}
                        <td className="px-4 py-3 text-center">
                          <span className="font-mono text-xs font-medium whitespace-nowrap text-slate-600">
                            v{latestVersion?.versionNumber ?? 1}
                          </span>
                        </td>

                        {/* Thao tác */}
                        <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <SimpleTooltip content="Xem chi tiết">
                              <button
                                type="button"
                                onClick={() => onManage(ruleSet.id, latestVersion?.id)}
                                title="Xem chi tiết"
                                aria-label={`Xem chi tiết ${ruleSet.name}`}
                                className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                              >
                                <Eye className="size-4" aria-hidden="true" />
                              </button>
                            </SimpleTooltip>
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                aria-label={`Thao tác cho ${ruleSet.name}`}
                                title="Thao tác"
                                className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                              >
                                <MoreVertical className="size-4" aria-hidden="true" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent side="bottom" align="end">
                                <DropdownMenuItem
                                  onClick={() => onManage(ruleSet.id, latestVersion?.id)}
                                >
                                  <Eye className="size-4" aria-hidden="true" />
                                  Xem chi tiết
                                </DropdownMenuItem>

                                {ruleSet.isManageable !== false &&
                                (canManage || ruleSet.isManageable) ? (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      if (needsNewVersionToEdit) {
                                        setCloneConfirm({ ruleSet, versionId: latestVersion?.id });
                                      } else {
                                        onManage(ruleSet.id, latestVersion?.id);
                                      }
                                    }}
                                  >
                                    <Pencil className="size-4" aria-hidden="true" />
                                    Chỉnh sửa
                                  </DropdownMenuItem>
                                ) : null}

                                {canDeactivate ? (
                                  <>
                                    <DropdownMenuSeparator />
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
                                  </>
                                ) : null}

                                {latestVersion &&
                                ruleSet.isManageable !== false &&
                                (canDelete || ruleSet.isManageable) ? (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      destructive
                                      render={<button type="button" />}
                                      aria-label={`Xóa vĩnh viễn phiên bản ${latestVersion.versionNumber}`}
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
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {pagination &&
                    pagination.total > 0 &&
                    Array.from({ length: visiblePageSize - sortedRuleSets.length }, (_, index) => (
                      <tr key={`empty-row-${index}`} aria-hidden="true">
                        <td colSpan={7} className="h-14 border-t border-slate-100" />
                      </tr>
                    ))}
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {pagination && pagination.total > 0 && (
          <Pagination
            page={page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            hasPreviousPage={pagination.hasPreviousPage}
            hasNextPage={pagination.hasNextPage}
            onPageChange={(newPage) => setPage(newPage)}
            pageSize={visiblePageSize}
            pageSizeOptions={pagination.total > 5 ? [5, 10] : [5]}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            itemLabel="bộ tiêu chí"
            variant="bordered"
          />
        )}
      </div>

      <ConfirmationModal
        isOpen={Boolean(pendingStatusChange)}
        onClose={() => setPendingStatusChange(null)}
        variant={pendingStatusChange?.nextStatus === 'INACTIVE' ? 'warning' : 'info'}
        title="Xác nhận thay đổi trạng thái"
        description={getStatusChangeDescription(pendingStatusChange)}
        confirmText={
          pendingStatusChange?.nextStatus === 'INACTIVE'
            ? 'Dừng hoạt động'
            : pendingStatusChange && getRuleSetCardStatus(pendingStatusChange.ruleSet) === 'DRAFT'
              ? 'Công bố'
              : 'Kích hoạt'
        }
        isLoading={deactivateVersionMutation.isPending || activateVersionMutation.isPending}
        onConfirm={confirmStatusChange}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        variant="danger"
        title="Xác nhận xóa vĩnh viễn"
        description="Xóa vĩnh viễn bộ tiêu chí nếu chưa được gắn cho chương trình hay đợt xét tuyển nào. Thao tác này không thể hoàn tác."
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
        description="Bộ tiêu chí đã được gắn cho chương trình, đợt xét tuyển hoặc có dữ liệu liên kết nên không thể xóa vĩnh viễn."
        cancelText="Quay lại"
        confirmText="Đóng"
        onConfirm={() => {
          setDeleteBlocked(null);
        }}
      >
        {deleteBlocked ? (
          <div className="bg-bg text-fg-muted rounded-xl p-3 text-xs">
            <p className="text-fg font-semibold">Dữ liệu liên kết được ghi nhận:</p>
            <ul className="text-fg-subtle mt-1.5 list-disc space-y-1 pl-4">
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
        isOpen={Boolean(cloneConfirm)}
        onClose={() => setCloneConfirm(null)}
        variant="edit"
        title="Tạo phiên bản mới để chỉnh sửa"
        description={
          cloneConfirm ? (
            <>
              <strong>&quot;{cloneConfirm.ruleSet.name}&quot;</strong> đã được công bố và đang được
              sử dụng. Để chỉnh sửa, hệ thống sẽ tạo một <strong>phiên bản mới</strong> dựa trên
              phiên bản này mà không ảnh hưởng tới phiên bản đang áp dụng.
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
    </Page>
  );
}
