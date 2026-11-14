'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';

import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import {
  admissionCycleErrorMessage,
  deleteAdmissionCycle,
  updateAdmissionCycleIntakePaused,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  admissionCycleQueryKeys,
  cycleEndSummaryQueryOptions,
  paginatedAdmissionCyclesQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycle,
  type AdmissionCycleStatus,
  type AdmissionCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

import {
  type CycleSortField,
  type CycleTabKey,
  ITEMS_PER_PAGE,
} from '../lib/admission-cycles-view-constants';

export function useAdmissionCyclesView() {
  const { canCreate, canDelete, canRead, canUpdate, user } = useRbac();
  const queryClient = useQueryClient();

  const isSystemAdmin = user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
  const isMajorHead = user?.roleCodes?.includes('MAJOR_HEAD') ?? false;

  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasCreatePermission = canCreate('PROGRAM_CYCLE') || canCreate('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');
  const hasDeletePermission =
    canDelete('PROGRAM_CYCLE') ||
    isSystemAdmin ||
    (isMajorHead && Boolean(user?.majorCodes?.length));

  const [{ cohort, programId, q: searchQuery, tab, type: selectedType }, setFilters] =
    useQueryStates({
      cohort: parseAsString.withDefault('ALL'),
      programId: parseAsString.withDefault('ALL'),
      q: parseAsString.withDefault(''),
      tab: parseAsStringLiteral([
        'all',
        'draft',
        'in_progress',
        'paused',
        'ended',
      ] as const).withDefault('all'),
      type: parseAsString.withDefault('ALL'),
    });

  const [limit, setLimit] = useState(ITEMS_PER_PAGE);

  const programsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: hasReadPermission,
  });

  const queryStatus: AdmissionCycleStatus | undefined = useMemo(() => {
    if (tab === 'all') {
      return undefined;
    }
    if (tab === 'paused' || tab === 'in_progress') {
      return 'IN_PROGRESS';
    }
    if (tab === 'draft') {
      return 'DRAFT';
    }
    return 'ENDED';
  }, [tab]);

  const cyclesQuery = useQuery(
    paginatedAdmissionCyclesQueryOptions(
      {
        cohort: cohort === 'ALL' ? undefined : cohort,
        limit,
        page: 1,
        programId: programId === 'ALL' ? undefined : programId,
        q: searchQuery.trim() || undefined,
        status: queryStatus,
        type: selectedType === 'ALL' ? undefined : (selectedType as AdmissionCycleType),
      },
      hasReadPermission,
    ),
  );

  const programs = useMemo(() => programsQuery.data ?? [], [programsQuery.data]);
  const programMap = useMemo(() => new Map(programs.map((p) => [p.id, p])), [programs]);

  const rawCycles = useMemo(() => cyclesQuery.data?.items ?? [], [cyclesQuery.data?.items]);
  const cycles = useMemo(() => {
    if (tab === 'paused') {
      return rawCycles.filter((c) => Boolean(c.intakePaused));
    }
    if (tab === 'in_progress') {
      return rawCycles.filter((c) => !c.intakePaused);
    }
    return rawCycles;
  }, [rawCycles, tab]);

  const totalCount = cyclesQuery.data?.pagination?.total ?? cycles.length;
  const totalPages = cyclesQuery.data?.pagination?.totalPages ?? 1;
  const hasMore =
    (cyclesQuery.data?.pagination?.hasNextPage ?? false) || cycles.length < totalCount;
  const canCollapse = limit > ITEMS_PER_PAGE && cycles.length > ITEMS_PER_PAGE;
  const isFetchingMore = cyclesQuery.isFetching && !cyclesQuery.isPending;

  const handleLoadMore = () => {
    setLimit((prev) => prev + ITEMS_PER_PAGE);
  };

  const handleCollapse = () => {
    setLimit(ITEMS_PER_PAGE);
  };

  const cohortOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of programs) {
      if (p.entryCohortCode) {
        const val = p.entryCohortCode.trim().toUpperCase();
        set.add(val.startsWith('K') ? val : `K${val}`);
      }
    }
    for (const c of rawCycles) {
      const match = c.name?.match(/K\d+/i);
      if (match) {
        set.add(match[0].toUpperCase());
      }
    }
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
  }, [programs, rawCycles]);

  useEffect(() => {
    setLimit(ITEMS_PER_PAGE);
  }, [searchQuery, cohort, programId, tab, selectedType]);

  const isFilterActive =
    Boolean(searchQuery.trim()) ||
    cohort !== 'ALL' ||
    programId !== 'ALL' ||
    selectedType !== 'ALL' ||
    tab !== 'all';

  const handleResetFilters = () => {
    setLimit(ITEMS_PER_PAGE);
    void setFilters({
      cohort: null,
      programId: null,
      q: null,
      tab: null,
      type: null,
    });
  };

  const [sortField, setSortField] = useState<CycleSortField>('deadline');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_admission_cycles', 'list');

  const handleSort = (field: CycleSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedCycles = useMemo(() => {
    return [...cycles].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'code') {
        const codeA = programMap.get(a.programId)?.code ?? '';
        const codeB = programMap.get(b.programId)?.code ?? '';
        cmp = codeA.localeCompare(codeB, 'vi');
      } else if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, 'vi');
      } else if (sortField === 'type') {
        cmp = (REVIEW_CYCLE_TYPE_LABELS[a.type] || a.type).localeCompare(
          REVIEW_CYCLE_TYPE_LABELS[b.type] || b.type,
          'vi',
        );
      } else if (sortField === 'cohort') {
        const cA = programMap.get(a.programId)?.entryCohortCode ?? '';
        const cB = programMap.get(b.programId)?.entryCohortCode ?? '';
        cmp = cA.localeCompare(cB, 'vi');
      } else if (sortField === 'deadline') {
        const dateA = a.applicationEndAt ? new Date(a.applicationEndAt).getTime() : 0;
        const dateB = b.applicationEndAt ? new Date(b.applicationEndAt).getTime() : 0;
        cmp = dateA - dateB;
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [cycles, sortField, sortDirection, programMap]);

  // Mutations & Modals
  const [targetCycle, setTargetCycle] = useState<AdmissionCycle | null>(null);
  const [statusTargetModal, setStatusTargetModal] = useState<AdmissionCycleStatus | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteAdminReason, setDeleteAdminReason] = useState('');

  const isEndModalOpen = statusTargetModal === 'ENDED';
  const endSummaryQuery = useQuery({
    ...cycleEndSummaryQueryOptions(targetCycle?.id ?? ''),
    enabled: isEndModalOpen && Boolean(targetCycle?.id),
  });

  const intakePausedMutation = useMutation({
    mutationFn: ({ cycleId, paused }: { cycleId: string; paused: boolean }) =>
      updateAdmissionCycleIntakePaused(cycleId, paused),
    onError: (error: unknown) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success(
        updated.intakePaused
          ? 'Đã tạm dừng nhận hồ sơ cho đợt này.'
          : 'Đã tiếp tục nhận hồ sơ cho đợt này.',
      );
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      cycleId,
      status,
      options,
    }: {
      cycleId: string;
      status: AdmissionCycleStatus;
      options?: { applicationEndAt?: string; reviewEndAt?: string };
    }) => updateAdmissionCycleStatus(cycleId, status, options),
    onError: (error: unknown) => {
      notification.error(admissionCycleErrorMessage(error));
      setStatusTargetModal(null);
      setTargetCycle(null);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã cập nhật trạng thái đợt xét tuyển.');
      setStatusTargetModal(null);
      setTargetCycle(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ cycleId, reason }: { cycleId: string; reason?: string }) =>
      deleteAdmissionCycle(cycleId, reason),
    onError: (error: unknown) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã xóa đợt xét tuyển thành công.');
      setIsDeleteModalOpen(false);
      setDeleteAdminReason('');
      setTargetCycle(null);
    },
  });

  const isBusy =
    intakePausedMutation.isPending || statusMutation.isPending || deleteMutation.isPending;

  const error = useMemo(() => {
    if (cyclesQuery.error) {
      return getApiErrorMessage(cyclesQuery.error);
    }
    if (programsQuery.error) {
      return getApiErrorMessage(programsQuery.error);
    }
    return null;
  }, [cyclesQuery.error, programsQuery.error]);

  const isLoading = cyclesQuery.isPending || programsQuery.isPending;

  return {
    canCollapse,
    canCreatePermission: hasCreatePermission,
    canDeletePermission: hasDeletePermission,
    canUpdatePermission: hasUpdatePermission,
    cohort,
    cohortOptions,
    cycles: sortedCycles,
    cyclesQuery,
    deleteAdminReason,
    deleteMutation,
    endSummaryQuery,
    error,
    handleCollapse,
    handleLoadMore,
    handleResetFilters,
    handleSort,
    hasDeletePermission,
    hasMore,
    hasReadPermission,
    intakePausedMutation,
    isBusy,
    isDeleteModalOpen,
    isFetching: cyclesQuery.isFetching,
    isFetchingMore,
    isFilterActive,
    isLoading,
    isSystemAdmin,
    limit,
    programId,
    programMap,
    programs,
    programsQuery,
    searchQuery,
    selectedType,
    setDeleteAdminReason,
    setFilters,
    setIsDeleteModalOpen,
    setStatusTargetModal,
    setTargetCycle,
    setViewMode,
    sortDirection,
    sortField,
    statusMutation,
    statusTargetModal,
    tab: tab as CycleTabKey,
    targetCycle,
    totalCount,
    totalPages,
    viewMode,
  };
}

export type AdmissionCyclesViewModel = ReturnType<typeof useAdmissionCyclesView>;
