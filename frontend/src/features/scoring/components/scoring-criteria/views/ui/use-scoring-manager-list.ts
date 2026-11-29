'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import type { DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import {
  activateVersion,
  cloneVersion,
  deactivateVersion,
  deleteRuleSet,
  deleteVersion,
  extractDeleteBlockedPayload,
  publishVersion,
  scoringErrorMessage,
} from '@/features/scoring/api/scoring.api';
import {
  buildBlockedStateFromErrorPayload,
  buildBlockedStateFromVersionUsage,
} from '@/features/scoring/components/scoring-criteria/dialogs/scoring-delete-blocked-modal';
import { ruleSetsQueryOptions, scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type {
  RuleSetLifecycle,
  ScoringDeleteBlockedState,
  ScoringRuleSet,
  ScoringRuleSetListResponse,
  SystemScoringTemplate,
} from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';

import {
  getRuleSetCardStatus,
  type RuleSetCardStatus,
  type RuleSetSortField,
} from './scoring-criteria-labels';

interface UseScoringManagerListArgs {
  onManage: (ruleSetId: string, versionId?: string) => void;
  statusTab: RuleSetCardStatus | 'ALL';
}

export function useScoringManagerList({ onManage, statusTab }: UseScoringManagerListArgs) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCohort, setSelectedCohort] = useState('ALL');
  const [selectedKind, setSelectedKind] = useState<
    'ALL' | 'ADMISSION' | 'PROMOTION' | 'COMPLETION'
  >('ALL');
  const [pageState, setPageState] = useState<{
    statusTab: RuleSetCardStatus | 'ALL';
    page: number;
  }>({
    statusTab,
    page: 1,
  });
  const page = pageState.statusTab === statusTab ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ statusTab, page: nextPage });
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<RuleSetSortField>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_scoring', 'list');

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
  const [deleteBlocked, setDeleteBlocked] = useState<ScoringDeleteBlockedState | null>(null);
  const [cloneConfirm, setCloneConfirm] = useState<{
    ruleSet: ScoringRuleSet;
    versionId?: string;
  } | null>(null);
  const [shareRuleSet, setShareRuleSet] = useState<ScoringRuleSet | null>(null);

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

  const rawRuleSets = useMemo(() => ruleSetsQuery.data?.items ?? [], [ruleSetsQuery.data?.items]);
  const pagination = ruleSetsQuery.data?.pagination;
  const visiblePageSize = pagination && pagination.total <= 5 ? 5 : pageSize;

  const cohortOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rawRuleSets) {
      if (r.entryCohortCode) {
        const match = r.entryCohortCode.match(/K\d+/i);
        set.add(match ? match[0].toUpperCase() : r.entryCohortCode);
      }
    }
    ['K18', 'K19', 'K20', 'K21'].forEach((k) => set.add(k));
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
  }, [rawRuleSets]);

  const cohortFilterOptions = useMemo<DriveFilterOption[]>(
    () => cohortOptions.map((c) => ({ code: c, name: c })),
    [cohortOptions],
  );

  const visibleRuleSets = useMemo(() => {
    return rawRuleSets.filter((item) => {
      const cardStatus = getRuleSetCardStatus(item);
      if (
        statusTab !== 'ALL' &&
        cardStatus !== statusTab &&
        !(statusTab === 'PUBLISHED' && cardStatus === 'EDITING_FOR_CYCLE')
      ) {
        return false;
      }

      if (selectedKind !== 'ALL' && item.templateKind !== selectedKind) {
        return false;
      }

      if (selectedCohort !== 'ALL') {
        const normalizedTarget = selectedCohort.toUpperCase();
        const prog = item.entryCohortCode?.toUpperCase() ?? '';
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

      return [
        item.name,
        item.entryCohortCode,
        item.description,
        item.managingDepartment,
        item.majorName,
        item.authorName,
      ].some((field) => field?.toLowerCase().includes(q));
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

  const handleSort = (field: RuleSetSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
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
        cmp = (a.latestVersion?.versionNumber ?? 0) - (b.latestVersion?.versionNumber ?? 0);
      } else if (sortField === 'status') {
        cmp = getRuleSetCardStatus(a).localeCompare(getRuleSetCardStatus(b));
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [visibleRuleSets, sortField, sortDirection]);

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
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
      queryClient.setQueryData<SystemScoringTemplate[]>(
        scoringQueryKeys.systemTemplatesManagement(),
        (current) => current?.filter((item) => item.id !== ruleSetId),
      );
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.versions(ruleSetId) });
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
      let successMsg = 'Đã kích hoạt phiên bản tiêu chí.';
      if (pendingStatusChange.nextStatus === 'INACTIVE') {
        successMsg = 'Đã dừng hoạt động phiên bản tiêu chí.';
      } else if (isDraft) {
        successMsg = 'Đã công bố phiên bản tiêu chí.';
      }
      notification.success(successMsg);
      setPendingStatusChange(null);
    } catch (cause) {
      notifyApiError(cause, {
        fallback: 'Không thể cập nhật trạng thái phiên bản tiêu chí.',
        id: 'update-rule-set-status-error',
      });
    }
  }

  function requestDeleteVersion(
    ruleSet: ScoringRuleSet,
    version: NonNullable<ScoringRuleSet['latestVersion']>,
  ) {
    const usage = version.usage;
    const hasBlockingUsage = Boolean(
      usage &&
      ((usage.activeCycleCount ?? 0) > 0 ||
        usage.applicationCount > 0 ||
        usage.externalRuleSourceReferenceCount > 0 ||
        (usage.isInUse && usage.endedCycleCount === undefined)),
    );
    if (hasBlockingUsage) {
      setDeleteBlocked(buildBlockedStateFromVersionUsage(ruleSet, version, 'version'));
      return;
    }
    setDeleteVersionConfirm({ ruleSet, version });
  }

  function handleProceedDeleteFromBlocked() {
    if (!deleteBlocked) {
      return;
    }
    const target = deleteBlocked;
    setDeleteBlocked(null);
    void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });

    const matchedRuleSet = rawRuleSets.find(
      (item) =>
        item.id === target.ruleSetId &&
        (target.scope === 'ruleSet' || item.latestVersion?.id === target.versionId),
    );
    if (!matchedRuleSet) {
      return;
    }
    if (target.scope === 'version' && matchedRuleSet.latestVersion) {
      setDeleteVersionConfirm({
        ruleSet: matchedRuleSet,
        version: {
          ...matchedRuleSet.latestVersion,
          usage: {
            evaluationCycleCount: 0,
            applicationCount: 0,
            externalRuleSourceReferenceCount: 0,
            isInUse: false,
          },
        },
      });
      return;
    }
    setDeleteConfirm({ ruleSet: matchedRuleSet });
  }

  async function handleConfirmDelete() {
    if (!deleteConfirm) {
      return;
    }
    const targetRuleSet = deleteConfirm.ruleSet;
    try {
      await deleteMutation.mutateAsync(targetRuleSet.id);
    } catch (cause) {
      const blockedPayload = extractDeleteBlockedPayload(cause);
      if (blockedPayload) {
        setDeleteConfirm(null);
        void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
        setDeleteBlocked(
          buildBlockedStateFromErrorPayload(blockedPayload, {
            scope: 'ruleSet',
            ruleSetId: targetRuleSet.id,
            ruleSetName: targetRuleSet.name,
            entryCohortCode: targetRuleSet.entryCohortCode,
          }),
        );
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
    const { ruleSet: targetRuleSet, version: targetVersion } = deleteVersionConfirm;
    try {
      await deleteVersionMutation.mutateAsync(targetVersion.id);
    } catch (cause) {
      const blockedPayload = extractDeleteBlockedPayload(cause);
      if (blockedPayload) {
        setDeleteVersionConfirm(null);
        void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
        setDeleteBlocked(
          buildBlockedStateFromErrorPayload(blockedPayload, {
            scope: 'version',
            ruleSetId: targetRuleSet.id,
            ruleSetName: targetRuleSet.name,
            entryCohortCode: targetRuleSet.entryCohortCode,
            versionId: targetVersion.id,
            versionNumber: targetVersion.versionNumber,
          }),
        );
        return;
      }
      notifyApiError(cause, {
        fallback: 'Không thể xóa phiên bản tiêu chí. Vui lòng thử lại.',
        id: 'delete-scoring-version-from-list-error',
      });
    }
  }

  return {
    cloneConfirm,
    cloneMutation,
    cohortFilterOptions,
    confirmStatusChange,
    deleteBlocked,
    deleteConfirm,
    deleteMutation,
    deleteVersionConfirm,
    deleteVersionMutation,
    error: ruleSetsQuery.error ? scoringErrorMessage(ruleSetsQuery.error) : null,
    handleConfirmDelete,
    handleConfirmDeleteVersion,
    handleProceedDeleteFromBlocked,
    handleResetFilters,
    handleSort,
    isFilterActive,
    isLoading: ruleSetsQuery.isPending,
    isSearching: ruleSetsQuery.isFetching,
    isStatusChangePending: deactivateVersionMutation.isPending || activateVersionMutation.isPending,
    page,
    pagination,
    pendingStatusChange,
    rawRuleSets,
    requestDeleteVersion,
    requestStatusChange,
    ruleSetsQuery,
    searchQuery,
    selectedCohort,
    selectedKind,
    setCloneConfirm,
    setDeleteBlocked,
    setDeleteConfirm,
    setDeleteVersionConfirm,
    setPage,
    setPageSize,
    setPendingStatusChange,
    setSearchQuery,
    setSelectedCohort,
    setSelectedKind,
    setShareRuleSet,
    setViewMode,
    shareRuleSet,
    sortDirection,
    sortField,
    sortedRuleSets,
    viewMode,
    visiblePageSize,
  };
}
