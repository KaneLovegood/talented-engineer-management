'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Plus, RotateCcw, Search } from 'lucide-react';
import Link from 'next/link';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { updateProgramStatus } from '@/features/programs/api/programs.api';
import {
  type ProgramSortField,
  ProgramsTable,
} from '@/features/programs/components/programs-table';
import {
  paginatedProgramsQueryOptions,
  programCreationOptionsQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type { ProgramSummary } from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

// Quy ước mã khóa: entryYear = ENTRY_COHORT_YEAR_BASE + N với mã K<N>
// (đồng bộ với parseEntryCohortCode ở backend).
const ENTRY_COHORT_YEAR_BASE = 2004;

const programTabs = [
  { dotColor: null, key: 'all' as const, label: 'Tất cả' },
  { dotColor: 'bg-amber-500', key: 'draft' as const, label: 'Bản nháp' },
  { dotColor: 'bg-emerald-500', key: 'active' as const, label: 'Đang hoạt động' },
  { dotColor: 'bg-slate-400', key: 'inactive' as const, label: 'Ngừng hoạt động' },
] as const;

type ProgramTabKey = (typeof programTabs)[number]['key'];

const emptyStateTitles: Record<ProgramTabKey, string> = {
  all: 'Chưa có chương trình nào',
  active: 'Chưa có chương trình đang hoạt động nào',
  draft: 'Chưa có chương trình bản nháp nào',
  inactive: 'Chưa có chương trình ngừng hoạt động nào',
};

const programTabStatuses: Record<ProgramTabKey, 'DRAFT' | 'ACTIVE' | 'INACTIVE' | undefined> = {
  all: undefined,
  active: 'ACTIVE',
  draft: 'DRAFT',
  inactive: 'INACTIVE',
};

export function ProgramsView() {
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

  const ITEMS_PER_PAGE = 20;
  const [page, setPage] = useState(1);

  const programsQuery = useQuery(
    paginatedProgramsQueryOptions({
      cohort: cohort !== 'ALL' ? cohort : undefined,
      facultyCode: effectiveFacultyFilter !== 'ALL' ? effectiveFacultyFilter : undefined,
      limit: ITEMS_PER_PAGE,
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
    if (major !== 'ALL' && !majorOptions.some((option) => option.code === major)) {
      void setFilters({ major: 'ALL' });
    }
  }, [major, majorOptions, setFilters]);

  useEffect(() => {
    if (page > totalPages && totalPages > 0) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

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

  const [sortField, setSortField] = useState<ProgramSortField>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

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

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={GraduationCap}
          title="Chương trình KSTN"
          subtitle="Quản lý danh sách và cấu hình các chương trình Kỹ sư Tài năng"
          actions={
            canCreateProgram ? (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/programs/new" />}
                title="Thêm chương trình"
                aria-label="Thêm chương trình"
                className="bg-accent hover:bg-accent-strong flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
              >
                <Plus className="size-3.5" />
                <span>Thêm chương trình</span>
              </Button>
            ) : null
          }
        />

        {/* Unified Filter Card */}
        <section className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
              {programTabs.map((programTab) => {
                const isSelected = tab === programTab.key;
                return (
                  <button
                    key={programTab.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setPage(1);
                      void setFilters({ tab: programTab.key });
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-accent text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {programTab.dotColor && (
                      <span
                        className={`size-1.5 rounded-full ${
                          isSelected ? 'bg-white' : programTab.dotColor
                        }`}
                      />
                    )}
                    <span>{programTab.label}</span>
                  </button>
                );
              })}
            </div>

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
            <div className="relative sm:col-span-2 lg:col-span-4">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => void setFilters({ q: event.target.value || null })}
                placeholder="Tìm theo tên, mã, ngành hoặc khoa..."
                aria-label="Tìm kiếm chương trình"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
              />
            </div>

            {/* Faculty Select */}
            <div className="lg:col-span-2">
              {isAllScope || facultiesOptions.length > 1 ? (
                <select
                  value={effectiveFacultyFilter}
                  onChange={(event) =>
                    void setFilters({
                      faculty: event.target.value,
                      major: 'ALL',
                    })
                  }
                  title="Chọn khoa hoặc đơn vị để lọc"
                  className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                >
                  <option value="ALL">Tất cả khoa / đơn vị</option>
                  {facultiesOptions.map((f) => (
                    <option key={f.code} value={f.code}>
                      {f.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="bg-bg flex h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700">
                  {facultiesOptions.find((f) => f.code === effectiveFacultyFilter)?.name ??
                    effectiveFacultyFilter}
                </div>
              )}
            </div>

            {/* Major Select */}
            <div className="lg:col-span-2">
              {majorOptions.length > 1 ? (
                <select
                  value={effectiveMajorFilter}
                  onChange={(event) => void setFilters({ major: event.target.value })}
                  aria-label="Lọc theo ngành đào tạo"
                  title="Chọn ngành đào tạo để lọc"
                  className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                >
                  <option value="ALL">Tất cả ngành</option>
                  {majorOptions.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="bg-bg flex h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700">
                  {majorOptions[0]?.name ?? 'Tất cả ngành'}
                </div>
              )}
            </div>

            {/* Cohort Select */}
            <div className="lg:col-span-2">
              <select
                value={cohort}
                onChange={(event) =>
                  void setFilters({
                    cohort: event.target.value,
                  })
                }
                title="Chọn khóa để lọc"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả khóa</option>
                {cohortOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Academic Year Select */}
            <div className="lg:col-span-2">
              <select
                value={year}
                onChange={(event) =>
                  void setFilters({
                    year: event.target.value,
                  })
                }
                title="Chọn năm học để lọc"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả năm học</option>
                {academicYearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="border-danger/30 bg-danger/10 text-danger flex items-center justify-between rounded-xl border p-4 text-sm"
          >
            <span>{error}</span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void programsQuery.refetch()}
              className="border-danger/40 h-9 bg-white"
            >
              Thử lại
            </Button>
          </div>
        )}

        {/* Program Table View */}
        <ProgramsTable
          canCreateCycle={canCreateCycle}
          canCreateProgram={canCreateProgram}
          canDeleteProgram={canDeleteProgram}
          canEditProgram={canEditProgram}
          emptyStateTitle={emptyStateTitles[tab]}
          isFetching={programsQuery.isFetching}
          isFilterActive={isFilterActive}
          isLoading={isLoading}
          isStatusPending={statusMutation.isPending}
          onPageChange={(newPage) => setPage(newPage)}
          onResetFilters={handleResetFilters}
          onSort={handleSort}
          onStatusChange={statusMutation.mutate}
          page={page}
          pageSize={ITEMS_PER_PAGE}
          programs={sortedPrograms}
          sortDirection={sortDirection}
          sortField={sortField}
          totalPages={totalPages}
        />
      </div>
    </main>
  );
}
