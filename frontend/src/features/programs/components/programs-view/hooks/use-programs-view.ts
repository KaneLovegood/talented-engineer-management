'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';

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

import { ITEMS_PER_PAGE, buildAcademicYearOptions, buildCohortOptions } from '../lib/programs-view-constants';
import { programTabStatuses } from '../lib/programs-view-constants';

export function useProgramsView() {
  const { user, isSystemAdmin, canCreate, canRead, canUpdate, canDelete } = useRbac();
  const isSystemAdministrator = isSystemAdmin;
  const userDefaultFacultyCode = user?.facultyCodes?.[0] ?? 'FIT';
  const canCreateProgram = canCreate('PROGRAM');
  const hasReadPermission = canRead('PROGRAM');
  const router = useRouter();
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

  const [{ cohort, faculty, q: query, tab, year }, setFilters] = useQueryStates({
    cohort: parseAsString.withDefault('ALL'),
    faculty: parseAsString.withDefault('ALL'),
    q: parseAsString.withDefault(''),
    tab: parseAsStringLiteral(['all', 'draft', 'active', 'inactive'] as const).withDefault('all'),
    year: parseAsString.withDefault('ALL'),
  });

  const activeStatusFilter = programTabStatuses[tab];

  const effectiveFacultyFilter = isSystemAdministrator ? faculty : userDefaultFacultyCode;

  const creationOptionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: canCreateProgram,
  });

  const [page, setPage] = useState(1);

  const programsQuery = useQuery(
    paginatedProgramsQueryOptions({
      cohort: cohort !== 'ALL' ? cohort : undefined,
      facultyCode: effectiveFacultyFilter !== 'ALL' ? effectiveFacultyFilter : undefined,
      limit: ITEMS_PER_PAGE,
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
  const totalPages = programsQuery.data?.pagination?.totalPages ?? 1;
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

    return Array.from(map.entries())
      .map(([code, name]) => ({ code, name }))
      .toSorted((first, second) => first.name.localeCompare(second.name, 'vi'));
  }, [creationOptionsQuery.data, programs]);

  const cohortOptions = useMemo(() => buildCohortOptions(programs), [programs]);

  const academicYearOptions = useMemo(() => buildAcademicYearOptions(programs), [programs]);

  useEffect(() => {
    setPage(1);
  }, [cohort, effectiveFacultyFilter, query, year, tab]);

  useEffect(() => {
    if (page > totalPages && totalPages > 0) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const isFilterActive =
    Boolean(query.trim()) ||
    (isSystemAdministrator && faculty !== 'ALL') ||
    cohort !== 'ALL' ||
    year !== 'ALL';

  const handleResetFilters = () => {
    setPage(1);
    void setFilters({
      cohort: 'ALL',
      faculty: 'ALL',
      q: null,
      year: 'ALL',
    });
  };

  return {
    academicYearOptions,
    canCreateCycle,
    canCreateProgram,
    canDeleteProgram,
    canEditProgram,
    cohort,
    cohortOptions,
    effectiveFacultyFilter,
    error,
    facultiesOptions,
    faculty,
    handleResetFilters,
    hasReadPermission,
    isFilterActive,
    isLoading,
    isSystemAdministrator,
    page,
    programs,
    programsQuery,
    query,
    router,
    setFilters,
    setPage,
    statusMutation,
    tab,
    totalPages,
    year,
  };
}

export type ProgramsViewModel = ReturnType<typeof useProgramsView>;
