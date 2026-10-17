'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpDown,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Edit,
  Eye,
  FileText,
  GraduationCap,
  LayoutGrid,
  LoaderCircle,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { updateProgramStatus } from '@/features/programs/api/programs.api';
import { ProgramStatusBadge } from '@/features/programs/components/program-form-layout';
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
  { icon: LayoutGrid, key: 'all', label: 'Tất cả' },
  { icon: FileText, key: 'draft', label: 'Bản nháp' },
  { icon: PlayCircle, key: 'active', label: 'Đang hoạt động' },
  { icon: PauseCircle, key: 'inactive', label: 'Ngừng hoạt động' },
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

  const ITEMS_PER_PAGE = 20;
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

  const currentYear = new Date().getFullYear();
  const cohortOptions = useMemo(() => {
    const set = new Set<string>();
    for (let y = currentYear + 1; y >= currentYear - 5; y--) {
      const cohortNumber = y - ENTRY_COHORT_YEAR_BASE;
      if (cohortNumber > 0) {
        set.add(`K${cohortNumber}`);
      }
    }
    for (const p of programs) {
      if (p.entryCohortCode) {
        set.add(p.entryCohortCode.trim().toUpperCase());
      }
    }
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
  }, [programs, currentYear]);

  const academicYearOptions = useMemo(() => {
    const set = new Set<number>();
    for (let y = currentYear + 1; y >= currentYear - 5; y--) {
      set.add(y);
    }
    for (const p of programs) {
      if (p.entryYear > 0) {
        set.add(p.entryYear);
      }
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [programs, currentYear]);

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

  type ProgramSortField = 'code' | 'name' | 'major' | 'cohort' | 'status';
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

  const renderSortIcon = (field: ProgramSortField) => {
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
                const Icon = programTab.icon;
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
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-accent text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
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
            <div className="relative sm:col-span-2 lg:col-span-6">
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
              {isSystemAdministrator ? (
                <select
                  value={effectiveFacultyFilter}
                  onChange={(event) =>
                    void setFilters({
                      faculty: event.target.value,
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

            {/* Cohort Select */}
            <div className="lg:col-span-2">
              <select
                value={cohort}
                onChange={(event) =>
                  void setFilters({
                    cohort: event.target.value,
                  })
                }
                aria-label="Lọc theo khóa"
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

            {/* Academic Year Select */}
            <div className="lg:col-span-2">
              <select
                value={year}
                onChange={(event) =>
                  void setFilters({
                    year: event.target.value,
                  })
                }
                aria-label="Lọc theo năm học"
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

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="border-danger/30 bg-danger-soft text-danger flex flex-col gap-3 rounded-xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex gap-2">
              <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
              {error}
            </span>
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

        {/* Program Table View (Minimalist Design) */}
        <div
          className={`relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs transition-opacity duration-200 ${
            programsQuery.isFetching ? 'opacity-90' : 'opacity-100'
          }`}
        >
          {programsQuery.isFetching && (
            <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[13px] font-medium tracking-[0.03em] text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="w-12 px-4 py-3 text-center">
                    STT
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('code')}
                    className="group w-36 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                  >
                    Mã {renderSortIcon('code')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('name')}
                    className="group min-w-[200px] cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                  >
                    Tên chương trình {renderSortIcon('name')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('major')}
                    className="group min-w-[180px] cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                  >
                    Ngành {renderSortIcon('major')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('cohort')}
                    className="group w-32 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                  >
                    Khóa {renderSortIcon('cohort')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('status')}
                    className="group w-32 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                  >
                    Trạng thái {renderSortIcon('status')}
                  </th>
                  <th scope="col" className="w-36 px-4 py-3 text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading && programs.length === 0 ? (
                  <TableRowsSkeleton columns={7} rows={ITEMS_PER_PAGE} />
                ) : programs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center p-6 text-center">
                        <span className="bg-accent-soft text-accent grid size-12 place-items-center rounded-full">
                          <GraduationCap aria-hidden="true" className="size-6" />
                        </span>
                        <h2 className="font-heading mt-4 text-base font-semibold text-slate-900">
                          {isFilterActive ? 'Không có chương trình phù hợp' : emptyStateTitles[tab]}
                        </h2>
                        <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
                          {isFilterActive
                            ? 'Thử thay đổi từ khóa hoặc bộ lọc để tìm kiếm lại.'
                            : 'Bắt đầu bằng cách thêm chương trình đào tạo KSTN đầu tiên.'}
                        </p>
                        {isFilterActive ? (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleResetFilters}
                            className="mt-4 h-9 gap-1.5 border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <RotateCcw className="size-3.5" />
                            Xóa bộ lọc
                          </Button>
                        ) : canCreateProgram ? (
                          <div className="mt-4">
                            <Button
                              nativeButton={false}
                              render={<Link href="/dashboard/programs/new" />}
                              className="bg-accent hover:bg-accent-strong text-white"
                            >
                              <Plus className="mr-1.5 size-4" /> Thêm chương trình ngay
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ) : (
                  sortedPrograms.map((program, index) => {
                    const isActive = program.status === 'ACTIVE';
                    const isDraft = program.status === 'DRAFT';
                    const isInactive = program.status === 'INACTIVE';
                    const cohortLabel =
                      program.entryCohortCode.startsWith('K') ||
                      program.entryCohortCode.startsWith('k')
                        ? program.entryCohortCode.toUpperCase()
                        : `K${program.entryCohortCode}`;

                    return (
                      <tr key={program.id} className="bg-surface">
                        {/* STT */}
                        <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                          {(page - 1) * ITEMS_PER_PAGE + index + 1}
                        </td>

                        {/* Program Code (Clean Mono Text) */}
                        <td className="px-4 py-3.5">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {program.code}
                          </span>
                        </td>

                        {/* Program Name */}
                        <td className="px-4 py-3.5">
                          <Link
                            href={`/dashboard/programs/${program.id}`}
                            className="hover:text-accent font-semibold text-slate-900 transition-colors hover:underline"
                          >
                            {program.name}
                          </Link>
                          {program.description && (
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                              {program.description}
                            </p>
                          )}
                        </td>

                        {/* Faculty & Major (Clean Hierarchy) */}
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">{program.majorName}</div>
                          <div className="text-[11px] text-slate-500">{program.facultyName}</div>
                        </td>

                        {/* Cohort & Academic Year */}
                        <td className="px-4 py-3.5">
                          <span className="font-medium text-slate-900">{cohortLabel}</span>
                          {program.entryYear && (
                            <div className="text-[11px] text-slate-500">{program.entryYear}</div>
                          )}
                        </td>

                        {/* Status (Minimal Dot Variant) */}
                        <td className="px-4 py-3.5">
                          <ProgramStatusBadge status={program.status} variant="dot" />
                        </td>

                        {/* Actions (Xem nhanh + menu 3 chấm) */}
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/dashboard/programs/${program.id}`}
                              title="Xem chi tiết chương trình"
                              aria-label={`Xem chi tiết chương trình ${program.name}`}
                              className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                            >
                              <Eye className="size-4" />
                            </Link>
                            {(canEditProgram(program) ||
                              canCreateCycle(program) ||
                              canDeleteProgram(program)) && (
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  title="Thao tác khác"
                                  aria-label={`Thao tác khác với chương trình ${program.name}`}
                                  className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 data-[state=open]:bg-slate-100"
                                >
                                  <MoreVertical className="size-4" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent side="bottom" align="end" className="w-56">
                                  <DropdownMenuItem
                                    onClick={() => router.push(`/dashboard/programs/${program.id}`)}
                                  >
                                    <Eye className="size-4 text-slate-500" aria-hidden="true" />
                                    <span>Xem chi tiết</span>
                                  </DropdownMenuItem>
                                  {canEditProgram(program) && (
                                    <DropdownMenuItem
                                      title="Chỉnh sửa thông tin, mã chương trình, năm học hoặc cán bộ phụ trách"
                                      onClick={() =>
                                        router.push(`/dashboard/programs/${program.id}?edit=1`)
                                      }
                                    >
                                      <Edit className="size-4 text-slate-500" aria-hidden="true" />
                                      <span>Chỉnh sửa chương trình</span>
                                    </DropdownMenuItem>
                                  )}
                                  {canEditProgram(program) && (
                                    <DropdownMenuItem
                                      disabled={statusMutation.isPending}
                                      title={
                                        isActive
                                          ? 'Tạm dừng chương trình — Ngừng tiếp nhận sinh viên và tạo đợt xét duyệt mới'
                                          : 'Kích hoạt lại chương trình — Cho phép mở các đợt xét duyệt và tiếp nhận sinh viên mới'
                                      }
                                      onClick={() =>
                                        statusMutation.mutate({
                                          id: program.id,
                                          status: isActive ? 'INACTIVE' : 'ACTIVE',
                                        })
                                      }
                                    >
                                      {statusMutation.isPending ? (
                                        <>
                                          <LoaderCircle
                                            className="size-4 animate-spin text-slate-400"
                                            aria-hidden="true"
                                          />
                                          <span>Đang cập nhật...</span>
                                        </>
                                      ) : isActive ? (
                                        <>
                                          <PauseCircle
                                            className="size-4 text-amber-600"
                                            aria-hidden="true"
                                          />
                                          <span>Tạm dừng chương trình</span>
                                        </>
                                      ) : (
                                        <>
                                          <PlayCircle
                                            className="size-4 text-emerald-600"
                                            aria-hidden="true"
                                          />
                                          <span>Kích hoạt chương trình</span>
                                        </>
                                      )}
                                    </DropdownMenuItem>
                                  )}
                                  {canCreateCycle(program) && (
                                    <DropdownMenuItem
                                      disabled={!isActive}
                                      title={
                                        isActive
                                          ? 'Tạo đợt xét tuyển hoặc đánh giá mới cho chương trình này'
                                          : 'Chỉ chương trình đang hoạt động mới được tạo đợt xét duyệt'
                                      }
                                      onClick={() =>
                                        router.push(
                                          `/dashboard/admission-cycles/new?programId=${program.id}`,
                                        )
                                      }
                                    >
                                      <CalendarPlus
                                        className="text-primary size-4"
                                        aria-hidden="true"
                                      />
                                      <span>Thêm đợt xét duyệt</span>
                                    </DropdownMenuItem>
                                  )}
                                  {canDeleteProgram(program) && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        destructive
                                        disabled={isActive}
                                        title={
                                          isActive
                                            ? 'Chương trình đang hoạt động. Hãy tạm dừng chương trình trước khi xóa.'
                                            : 'Xóa vĩnh viễn chương trình và toàn bộ dữ liệu liên quan'
                                        }
                                        onClick={() => {
                                          if (isActive) {
                                            notification.warning(
                                              'Hãy ngừng hoạt động chương trình trước khi xóa.',
                                            );
                                            return;
                                          }
                                          router.push(`/dashboard/programs/${program.id}?delete=1`);
                                        }}
                                      >
                                        <Trash2
                                          className="size-4 shrink-0 text-rose-600"
                                          aria-hidden="true"
                                        />
                                        <span>Xóa chương trình</span>
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={(newPage) => setPage(newPage)}
              variant="bordered"
            />
          )}
        </div>
      </div>
    </main>
  );
}
