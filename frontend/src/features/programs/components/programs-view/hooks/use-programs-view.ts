'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';

import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { updateProgramStatus } from '@/features/programs/api/programs.api';
import {
  paginatedProgramsQueryOptions,
  programCreationOptionsQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type { ProgramSummary } from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

import {
  ENTRY_COHORT_YEAR_BASE,
  ITEMS_PER_PAGE,
  type ProgramSortField,
  type ProgramTabKey,
  programTabStatuses,
} from '../lib/programs-view-constants';

export function useProgramsView() {
  const { user, isSystemAdmin, canCreate, canRead, canUpdate, canDelete } = useRbac();
  const isSystemAdministrator = isSystemAdmin;
  const roleCodes = user?.roleCodes ?? [];
  const userFacultyCodes = user?.facultyCodes ?? [];
  const userMajorCodes = user?.majorCodes ?? [];
  const isAllScope =
    isSystemAdministrator ||
    roleCodes.some(
      (role) => role === 'SCHOOL_LEADERSHIP' || role === 'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    );
  const canCreateProgram = canCreate('PROGRAM');
  const hasReadPermission = canRead('PROGRAM');
  const queryClient = useQueryClient();

  const canEditProgram = (program: ProgramSummary) =>
    canUpdate('PROGRAM', { facultyCode: program.facultyCode, majorCode: program.majorCode });
  const canDeleteProgram = (program: ProgramSummary) =>
    canDelete('PROGRAM', { facultyCode: program.facultyCode, majorCode: program.majorCode });
  const canCreateCycle = (program: ProgramSummary) =>
    canCreate('PROGRAM_CYCLE', {
      facultyCode: program.facultyCode,
      majorCode: program.majorCode,
    }) || canCreate('PROGRAM', { facultyCode: program.facultyCode, majorCode: program.majorCode });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      updateProgramStatus(id, status),
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể cập nhật trạng thái chương trình.' }),
      );
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success(
        variables.status === 'ACTIVE'
          ? 'Đã kích hoạt chương trình thành công.'
          : 'Đã tạm dừng chương trình thành công.',
      );
    },
  });

  const [{ cohort, faculty, major, q: query, tab, year }, setFilters] = useQueryStates({
    cohort: parseAsString.withDefault('ALL'),
    faculty: parseAsString.withDefault('ALL'),
    major: parseAsString.withDefault('ALL'),
    q: parseAsString.withDefault(''),
    tab: parseAsStringLiteral(['all', 'draft', 'active', 'inactive'] as const).withDefault('all'),
    year: parseAsString.withDefault('ALL'),
  });

  const activeStatusFilter = programTabStatuses[tab];

  const effectiveFacultyFilter = isAllScope
    ? faculty
    : userFacultyCodes.includes(faculty)
      ? faculty
      : (userFacultyCodes[0] ?? 'ALL');

  const creationOptionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: hasReadPermission,
  });

  const majorOptions = useMemo(() => {
    const options = creationOptionsQuery.data?.majors ?? [];
    return options.filter((option) => {
      const matchesFaculty =
        effectiveFacultyFilter === 'ALL' || option.facultyCode === effectiveFacultyFilter;
      const matchesScope =
        isAllScope || !userMajorCodes.length || userMajorCodes.includes(option.code);
      return matchesFaculty && matchesScope;
    });
  }, [creationOptionsQuery.data?.majors, effectiveFacultyFilter, isAllScope, userMajorCodes]);

  const effectiveMajorFilter =
    major !== 'ALL' && majorOptions.some((option) => option.code === major)
      ? major
      : !isAllScope && userMajorCodes.length === 1
        ? userMajorCodes[0]
        : 'ALL';

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(ITEMS_PER_PAGE);

  const programsQuery = useQuery(
    paginatedProgramsQueryOptions({
      cohort: cohort !== 'ALL' ? cohort : undefined,
      facultyCode: effectiveFacultyFilter !== 'ALL' ? effectiveFacultyFilter : undefined,
      limit: pageSize,
      majorCode: effectiveMajorFilter !== 'ALL' ? effectiveMajorFilter : undefined,
      page,
      q: query.trim() || undefined,
      status: activeStatusFilter,
      year: year !== 'ALL' ? year : undefined,
    }),
  );

  const programs = useMemo<ProgramSummary[]>(
    () => programsQuery.data?.items ?? [],
    [programsQuery.data?.items],
  );
  const totalCount = programsQuery.data?.pagination?.total ?? programs.length;
  const totalPages = programsQuery.data?.pagination?.totalPages ?? 1;
  const visiblePageSize = totalCount <= 5 ? 5 : pageSize;

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const error = programsQuery.error ? getApiErrorMessage(programsQuery.error) : null;
  const isLoading = programsQuery.isPending;

  const facultiesOptions = useMemo(() => {
    const map = new Map<string, string>();

    if (creationOptionsQuery.data?.faculties) {
      for (const f of creationOptionsQuery.data.faculties) {
        map.set(f.code, f.name);
      }
    }

    for (const p of programs) {
      if (p.facultyCode && p.facultyName) {
        map.set(p.facultyCode, p.facultyName);
      }
    }

    const options = Array.from(map.entries())
      .map(([code, name]) => ({ code, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    return isAllScope
      ? options
      : options.filter((option) => userFacultyCodes.includes(option.code));
  }, [creationOptionsQuery.data?.faculties, isAllScope, programs, userFacultyCodes]);

  const cohortOptions = useMemo(() => {
    const set = new Set<string>();

    for (const p of programs) {
      if (p.entryCohortCode) {
        const val = p.entryCohortCode.trim().toUpperCase();
        set.add(val.startsWith('K') ? val : `K${val}`);
      }
    }

    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
  }, [programs]);

  const academicYearOptions = useMemo(() => {
    const set = new Set<string>();

    for (const p of programs) {
      if (p.entryYear) {
        set.add(String(p.entryYear));
      }
    }

    if (cohort !== 'ALL') {
      const cohortNumber = parseInt(cohort.replace(/\D/g, ''), 10);
      if (!Number.isNaN(cohortNumber)) {
        const calculatedYear = ENTRY_COHORT_YEAR_BASE + cohortNumber;
        set.add(String(calculatedYear));
      }
    }

    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [programs, cohort]);

  useEffect(() => {
    setPage(1);
  }, [query, effectiveFacultyFilter, effectiveMajorFilter, cohort, year, tab]);

  useEffect(() => {
    if (
      programsQuery.isSuccess &&
      !programsQuery.isFetching &&
      !programsQuery.isPlaceholderData &&
      page > Math.max(1, totalPages)
    ) {
      setPage(Math.max(1, totalPages));
    }
  }, [
    page,
    totalPages,
    programsQuery.isSuccess,
    programsQuery.isFetching,
    programsQuery.isPlaceholderData,
  ]);

  useEffect(() => {
    if (major !== 'ALL' && !majorOptions.some((option) => option.code === major)) {
      void setFilters({ major: 'ALL' });
    }
  }, [major, majorOptions, setFilters]);

  const isFilterActive =
    Boolean(query.trim()) ||
    (isAllScope && faculty !== 'ALL') ||
    effectiveMajorFilter !== 'ALL' ||
    cohort !== 'ALL' ||
    year !== 'ALL';

  const handleResetFilters = () => {
    setPage(1);
    void setFilters({
      cohort: null,
      faculty: null,
      major: null,
      q: null,
      year: null,
    });
  };

  const [sortField, setSortField] = useState<ProgramSortField>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_programs', 'list');

  const handleSort = (field: ProgramSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedPrograms = useMemo(() => {
    return [...programs].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'code') {
        cmp = a.code.localeCompare(b.code, 'vi');
      } else if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, 'vi');
      } else if (sortField === 'major') {
        const mA = a.majorName ?? a.facultyName ?? '';
        const mB = b.majorName ?? b.facultyName ?? '';
        cmp = mA.localeCompare(mB, 'vi');
      } else if (sortField === 'cohort') {
        cmp = (a.entryCohortCode ?? '').localeCompare(b.entryCohortCode ?? '', 'vi');
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [programs, sortField, sortDirection]);

  return {
    academicYearOptions,
    canCreateCycle,
    canCreateProgram,
    canDeleteProgram,
    canEditProgram,
    cohort,
    cohortOptions,
    effectiveFacultyFilter,
    effectiveMajorFilter,
    error,
    facultiesOptions,
    faculty,
    handlePageSizeChange,
    handleResetFilters,
    handleSort,
    hasReadPermission,
    isAllScope,
    isFetching: programsQuery.isFetching,
    isFilterActive,
    isLoading,
    major,
    majorOptions,
    page,
    programs: sortedPrograms,
    programsQuery,
    query,
    setFilters,
    setPage,
    sortDirection,
    sortField,
    statusMutation,
    tab: tab as ProgramTabKey,
    totalCount,
    totalPages,
    viewMode,
    visiblePageSize,
    year,
    setViewMode,
  };
}

export type ProgramsViewModel = ReturnType<typeof useProgramsView>;
