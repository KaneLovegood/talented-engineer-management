'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Edit,
  Eye,
  GraduationCap,
  PauseCircle,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { TableSkeleton } from '@/components/ui/skeleton';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { deleteProgram, updateProgramStatus } from '@/features/programs/api/programs.api';
import { ProgramStatusBadge } from '@/features/programs/components/program-form-layout';
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import type { ProgramStatus, ProgramSummary } from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

const programFilterStatuses = ['ALL', 'DRAFT', 'ACTIVE', 'INACTIVE'] as const;

export function ProgramsView() {
  const { user, isSystemAdmin, canCreate, canRead } = useRbac();
  const queryClient = useQueryClient();
  const isSystemAdministrator = isSystemAdmin;
  const userDefaultFacultyCode = user?.facultyCodes?.[0] ?? 'FIT';
  const canCreateProgram = canCreate('PROGRAM');
  const hasReadPermission = canRead('PROGRAM');

  const [programToDelete, setProgramToDelete] = useState<ProgramSummary | null>(null);
  const [deleteAdminReason, setDeleteAdminReason] = useState('');

  const [{ cohort, faculty, q: query, status, year }, setFilters] = useQueryStates({
    cohort: parseAsString.withDefault('ALL'),
    faculty: parseAsString.withDefault('ALL'),
    q: parseAsString.withDefault(''),
    status: parseAsStringLiteral(programFilterStatuses).withDefault('ALL'),
    year: parseAsString.withDefault('ALL'),
  });

  const effectiveFacultyFilter = isSystemAdministrator ? faculty : userDefaultFacultyCode;

  const creationOptionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: canCreateProgram,
  });

  const programsQuery = useQuery(programsQueryOptions());
  const programs = useMemo<ProgramSummary[]>(() => programsQuery.data ?? [], [programsQuery.data]);
  const error = programsQuery.error ? getApiErrorMessage(programsQuery.error) : null;
  const isLoading = programsQuery.isPending;

  const statusMutation = useMutation({
    mutationFn: ({ id, status: newStatus }: { id: string; status: ProgramStatus }) =>
      updateProgramStatus(id, newStatus),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success('Đã cập nhật trạng thái chương trình.');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, adminReason }: { id: string; adminReason?: string }) =>
      deleteProgram(id, adminReason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã xóa chương trình thành công.');
      setProgramToDelete(null);
      setDeleteAdminReason('');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err));
    },
  });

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

  const cohortOptions = useMemo(() => {
    const set = new Set<string>();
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
  }, [programs]);

  const academicYearOptions = useMemo(() => {
    const set = new Set<number>();
    for (const p of programs) {
      if (p.entryYear) {
        set.add(p.entryYear);
      }
    }
    return Array.from(set)
      .sort((a, b) => b - a)
      .map((entryYear) => ({
        entryYear,
        label: `${entryYear} - ${entryYear + 1}`,
        value: `${entryYear}-${entryYear + 1}`,
      }));
  }, [programs]);

  const visiblePrograms = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('vi');

    return programs.filter((program) => {
      if (effectiveFacultyFilter !== 'ALL' && program.facultyCode !== effectiveFacultyFilter) {
        return false;
      }

      if (status !== 'ALL' && program.status !== status) {
        return false;
      }

      if (cohort !== 'ALL') {
        const normalizedCohort = cohort.trim().toUpperCase();
        const programCohort = program.entryCohortCode.trim().toUpperCase();
        if (programCohort !== normalizedCohort) {
          return false;
        }
      }

      if (year !== 'ALL') {
        const academicYearStr = `${program.entryYear}-${program.entryYear + 1}`;
        if (year !== academicYearStr && year !== String(program.entryYear)) {
          return false;
        }
      }

      if (!normalizedQuery) {
        return true;
      }

      const matchName = program.name.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchCode = program.code.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchMajor = program.majorName.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchFaculty = program.facultyName.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchCohort = program.entryCohortCode.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchYear =
        String(program.entryYear).includes(normalizedQuery) ||
        `${program.entryYear}-${program.entryYear + 1}`.includes(normalizedQuery);

      return matchName || matchCode || matchMajor || matchFaculty || matchCohort || matchYear;
    });
  }, [cohort, effectiveFacultyFilter, programs, query, status, year]);

  const isFilterActive =
    Boolean(query.trim()) ||
    status !== 'ALL' ||
    (isSystemAdministrator && faculty !== 'ALL') ||
    cohort !== 'ALL' ||
    year !== 'ALL';

  const handleResetFilters = () => {
    void setFilters({
      cohort: 'ALL',
      faculty: 'ALL',
      q: null,
      status: 'ALL',
      year: 'ALL',
    });
  };

  function canManageProgram(program: ProgramSummary): boolean {
    if (isSystemAdministrator) {
      return true;
    }
    if (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes?.includes(program.majorCode)) {
      return true;
    }
    if (
      user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') &&
      user.programIds?.includes(program.id)
    ) {
      return true;
    }
    return false;
  }

  function canDeleteProgram(program: ProgramSummary): boolean {
    if (isSystemAdministrator) {
      return true;
    }
    if (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes?.includes(program.majorCode)) {
      return true;
    }
    return false;
  }

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-12 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-[#002b6b]/10 text-[#002b6b]">
              <GraduationCap className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#002b6b] sm:text-2xl">
                Chương trình
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Quản lý chương trình theo ngành, khóa áp dụng, bộ tiêu chí và cán bộ phụ trách.
              </p>
            </div>
          </div>
          {canCreateProgram && (
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/programs/new" />}
              className="h-10 bg-[#002b6b] px-4 text-white shadow-xs transition-all hover:bg-[#1a428a]"
            >
              <Plus aria-hidden="true" className="mr-1.5 size-4" />
              Thêm chương trình
            </Button>
          )}
        </div>

        {/* Filter Card */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Bộ lọc tìm kiếm
            </span>
            {isFilterActive && (
              <Button
                type="button"
                variant="ghost"
                onClick={handleResetFilters}
                className="h-7 cursor-pointer gap-1 px-2 text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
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
                value={query}
                onChange={(event) => void setFilters({ q: event.target.value || null })}
                placeholder="Tìm theo tên, mã, ngành hoặc khoa..."
                aria-label="Tìm kiếm chương trình"
                className="h-10 w-full rounded-lg border border-slate-200 bg-[#f8fafc] pr-4 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:border-[#002b6b] focus:bg-white focus:outline-none"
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
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#002b6b]"
                >
                  <option value="ALL">Tất cả khoa / đơn vị</option>
                  {facultiesOptions.map((f) => (
                    <option key={f.code} value={f.code}>
                      {f.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-[#f8fafc] px-3 text-xs font-medium text-slate-700">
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
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#002b6b]"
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
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#002b6b]"
              >
                <option value="ALL">Tất cả năm học</option>
                {academicYearOptions.map((y) => (
                  <option key={y.value} value={y.value}>
                    {y.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Select */}
            <div className="lg:col-span-2">
              <select
                value={status}
                onChange={(event) =>
                  void setFilters({
                    status: event.target.value as (typeof programFilterStatuses)[number],
                  })
                }
                aria-label="Lọc theo trạng thái"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#002b6b]"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="DRAFT">Bản nháp</option>
                <option value="INACTIVE">Ngừng hoạt động</option>
              </select>
            </div>
          </div>
        </section>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-[#ba1a1a]/30 bg-[#ffdad6] p-4 text-sm text-[#93000a] sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex gap-2">
              <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
              {error}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void programsQuery.refetch()}
              className="h-9 border-[#ba1a1a]/40 bg-white"
            >
              Thử lại
            </Button>
          </div>
        )}

        {/* Program Table View (Minimalist Design) */}
        {isLoading && <TableSkeleton rows={5} label="Đang tải danh sách chương trình..." />}

        {!isLoading && visiblePrograms.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="w-12 px-4 py-3 text-center">
                      STT
                    </th>
                    <th scope="col" className="w-36 px-4 py-3">
                      Mã chương trình
                    </th>
                    <th scope="col" className="min-w-[200px] px-4 py-3">
                      Tên chương trình
                    </th>
                    <th scope="col" className="min-w-[180px] px-4 py-3">
                      Khoa / Ngành
                    </th>
                    <th scope="col" className="w-32 px-4 py-3">
                      Khóa / Năm học
                    </th>
                    <th scope="col" className="w-32 px-4 py-3">
                      Trạng thái
                    </th>
                    <th scope="col" className="w-36 px-4 py-3 text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visiblePrograms.map((program, index) => {
                    const hasManagePermission = canManageProgram(program);
                    const hasDeletePermission = canDeleteProgram(program);
                    const isActive = program.status === 'ACTIVE';
                    const isDraft = program.status === 'DRAFT';
                    const isInactive = program.status === 'INACTIVE';
                    const cohortLabel =
                      program.entryCohortCode.startsWith('K') ||
                      program.entryCohortCode.startsWith('k')
                        ? program.entryCohortCode.toUpperCase()
                        : `K${program.entryCohortCode}`;

                    const rowBgClass = isActive
                      ? 'bg-emerald-50/30 hover:bg-emerald-50/60'
                      : isDraft
                        ? 'bg-amber-50/30 hover:bg-amber-50/60'
                        : isInactive
                          ? 'bg-rose-50/30 hover:bg-rose-50/60'
                          : 'bg-slate-50/30 hover:bg-slate-50/60';

                    return (
                      <tr key={program.id} className={`transition-colors ${rowBgClass}`}>
                        {/* STT */}
                        <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                          {index + 1}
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
                            className="font-semibold text-slate-900 transition-colors hover:text-[#002b6b] hover:underline"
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
                            <div className="text-[11px] text-slate-500">
                              {program.entryYear} - {program.entryYear + 1}
                            </div>
                          )}
                        </td>

                        {/* Status (Minimal Dot Variant) */}
                        <td className="px-4 py-3.5">
                          <ProgramStatusBadge status={program.status} variant="dot" />
                        </td>

                        {/* Actions (Minimalist Icon Buttons) */}
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {/* Toggle Pause / Resume Button (1 nút thay phiên nhau) */}
                            {hasManagePermission && (
                              <button
                                type="button"
                                onClick={() =>
                                  statusMutation.mutate({
                                    id: program.id,
                                    status: isActive ? 'INACTIVE' : 'ACTIVE',
                                  })
                                }
                                disabled={statusMutation.isPending}
                                title={
                                  isActive
                                    ? 'Ngừng hoạt động (Tạm dừng)'
                                    : 'Kích hoạt (Tiếp tục chương trình)'
                                }
                                aria-label={
                                  isActive
                                    ? `Ngừng hoạt động chương trình ${program.name}`
                                    : `Kích hoạt chương trình ${program.name}`
                                }
                                className={`grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors ${
                                  isActive
                                    ? 'hover:bg-amber-50 hover:text-amber-600'
                                    : 'hover:bg-emerald-50 hover:text-emerald-600'
                                }`}
                              >
                                {isActive ? (
                                  <PauseCircle className="size-4" />
                                ) : (
                                  <PlayCircle className="size-4" />
                                )}
                              </button>
                            )}

                            {/* View Detail Button (Con mắt) */}
                            <Link
                              href={`/dashboard/programs/${program.id}`}
                              title="Xem chi tiết chương trình"
                              aria-label={`Xem chi tiết chương trình ${program.name}`}
                              className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#002b6b]"
                            >
                              <Eye className="size-4" />
                            </Link>

                            {/* Edit Button (Bút chì) */}
                            {hasManagePermission && (
                              <Link
                                href={`/dashboard/programs/${program.id}`}
                                title="Chỉnh sửa và quản lý lớp học"
                                aria-label={`Chỉnh sửa chương trình ${program.name}`}
                                className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#002b6b]"
                              >
                                <Edit className="size-4" />
                              </Link>
                            )}

                            {/* Delete Button (Thùng rác) */}
                            {hasDeletePermission && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteAdminReason('');
                                  setProgramToDelete(program);
                                }}
                                title="Xóa chương trình"
                                aria-label={`Xóa chương trình ${program.name}`}
                                className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Table Bottom Summary */}
            <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-right text-xs text-slate-500">
              Hiển thị{' '}
              <span className="font-semibold text-slate-900">{visiblePrograms.length}</span> /{' '}
              <span className="font-semibold text-slate-900">{programs.length}</span> chương trình
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && visiblePrograms.length === 0 && (
          <section className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center shadow-xs">
            <span className="grid size-12 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <GraduationCap aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 font-[family-name:var(--font-hanken)] text-lg font-semibold text-slate-900">
              {programs.length ? 'Không có chương trình phù hợp' : 'Chưa có chương trình nào'}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
              {programs.length
                ? 'Thử thay đổi từ khóa hoặc bộ lọc để tìm kiếm lại.'
                : 'Bắt đầu bằng cách thêm chương trình đào tạo KSTN đầu tiên.'}
            </p>
            {isFilterActive && (
              <Button
                type="button"
                variant="outline"
                onClick={handleResetFilters}
                className="mt-4 h-9 gap-1.5 border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="size-3.5" />
                Xóa bộ lọc
              </Button>
            )}
          </section>
        )}
      </div>

      {/* Confirmation Modal for Program Deletion */}
      <ConfirmationModal
        isOpen={Boolean(programToDelete)}
        onClose={() => {
          setProgramToDelete(null);
          setDeleteAdminReason('');
        }}
        onConfirm={async () => {
          if (!programToDelete) {
            return;
          }
          if (isSystemAdministrator && !deleteAdminReason.trim()) {
            notification.error('Vui lòng nhập lý do xóa.');
            return;
          }
          await deleteMutation.mutateAsync({
            id: programToDelete.id,
            adminReason: isSystemAdministrator ? deleteAdminReason.trim() : undefined,
          });
        }}
        variant="destructive"
        title="Xóa chương trình học"
        description={
          programToDelete
            ? `Bạn có chắc chắn muốn xóa chương trình "${programToDelete.name}" (${programToDelete.code})? Hành động này không thể hoàn tác.`
            : ''
        }
        confirmText="Xác nhận xóa"
        cancelText="Hủy"
        isLoading={deleteMutation.isPending}
      >
        <div className="space-y-3 pt-2">
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/80 p-4 text-xs text-slate-700">
            <p className="font-semibold text-slate-800">
              Hệ thống sẽ tự động xóa tất cả các đợt xét tuyển và hồ sơ chưa công bố kết quả thuộc
              chương trình này.
            </p>
            <p className="mt-1 leading-relaxed text-slate-600">
              Dữ liệu thành tích gốc và minh chứng của sinh viên vẫn được bảo lưu an toàn. Chỉ có
              thể xóa chương trình khi không còn đợt xét tuyển nào đang mở hoặc đã công bố kết quả,
              và chưa có sinh viên nào trúng tuyển/nhập học.
            </p>
          </div>

          {isSystemAdministrator && (
            <div className="space-y-1.5">
              <label
                htmlFor="delete-program-admin-reason"
                className="block text-xs font-semibold text-slate-700"
              >
                Lý do xóa (bắt buộc đối với Quản trị hệ thống){' '}
                <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="delete-program-admin-reason"
                rows={3}
                value={deleteAdminReason}
                onChange={(e) => setDeleteAdminReason(e.target.value)}
                placeholder="Nhập lý do xóa chương trình học..."
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b] focus:outline-none"
              />
            </div>
          )}
        </div>
      </ConfirmationModal>
    </main>
  );
}
