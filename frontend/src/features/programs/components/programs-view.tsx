'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Archive,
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
import {
  deleteProgram,
  getProgramDeletionImpact,
  setProgramArchived,
  updateProgramStatus,
} from '@/features/programs/api/programs.api';
import { ProgramStatusBadge } from '@/features/programs/components/program-form-layout';
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import type {
  ProgramDeletionImpact,
  ProgramStatus,
  ProgramSummary,
} from '@/features/programs/types/programs.types';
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
  const [deletePassword, setDeletePassword] = useState('');
  const [deletionImpact, setDeletionImpact] = useState<ProgramDeletionImpact | null>(null);

  const [{ archived, cohort, faculty, q: query, status, year }, setFilters] = useQueryStates({
    archived: parseAsStringLiteral(['current', 'archived']).withDefault('current'),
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

  const programsQuery = useQuery(programsQueryOptions(archived === 'archived'));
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

  const archiveMutation = useMutation({
    mutationFn: ({ id, archive }: { id: string; archive: boolean }) =>
      setProgramArchived(id, archive),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success('Đã cập nhật lưu trữ chương trình.');
    },
    onError: (err) => notification.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: ({
      id,
      password,
      adminReason,
    }: {
      id: string;
      password: string;
      adminReason?: string;
    }) => deleteProgram(id, password, adminReason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã xóa chương trình thành công.');
      setProgramToDelete(null);
      setDeleteAdminReason('');
      setDeletePassword('');
      setDeletionImpact(null);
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

  const academicYearOptions = useMemo(
    () =>
      Array.from(new Set(programs.filter((p) => p.entryYear > 0).map((p) => p.entryYear))).sort(
        (a, b) => b - a,
      ),
    [programs],
  );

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

      if (year !== 'ALL' && String(program.entryYear) !== year) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const matchName = program.name.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchCode = program.code.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchMajor = program.majorName.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchFaculty = program.facultyName.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchCohort = program.entryCohortCode.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchYear = String(program.entryYear).includes(normalizedQuery);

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
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Top Navigation Tabs */}
        <div className="border-line-strong flex border-b" aria-label="Danh sách chương trình">
          <button
            type="button"
            onClick={() => void setFilters({ archived: 'current' })}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-medium transition ${
              archived === 'current'
                ? 'border-accent text-accent font-semibold'
                : 'text-fg-subtle hover:text-fg border-transparent'
            }`}
          >
            <GraduationCap className="size-4" />
            Hiện tại
          </button>
          <button
            type="button"
            onClick={() => void setFilters({ archived: 'archived' })}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-medium transition ${
              archived === 'archived'
                ? 'border-accent text-accent font-semibold'
                : 'text-fg-subtle hover:text-fg border-transparent'
            }`}
          >
            <Archive className="size-4" />
            Lưu trữ
          </button>
        </div>

        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
              <GraduationCap className="size-5" />
            </div>
            <div>
              <h1 className="text-accent text-[22px] leading-[1.3] font-semibold tracking-normal sm:text-2xl">
                Chương trình
              </h1>
            </div>
          </div>
          {canCreateProgram && (
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/programs/new" />}
              title="Thêm chương trình"
              aria-label="Thêm chương trình"
              className="bg-accent hover:bg-accent-strong grid size-10 place-items-center rounded-xl p-0 text-white shadow-xs transition-all"
            >
              <Plus className="size-5" />
            </Button>
          )}
        </div>

        {/* Filter Card */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-[0.03em] text-slate-500 uppercase">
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
                value={query}
                onChange={(event) => void setFilters({ q: event.target.value || null })}
                placeholder="Tìm theo tên, mã, ngành hoặc khoa..."
                aria-label="Tìm kiếm chương trình"
                className="bg-bg focus:border-accent h-10 w-full rounded-lg border border-slate-200 pr-4 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none"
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
                  className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                >
                  <option value="ALL">Tất cả khoa / đơn vị</option>
                  {facultiesOptions.map((f) => (
                    <option key={f.code} value={f.code}>
                      {f.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="bg-bg flex h-10 items-center rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700">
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
                className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả năm học</option>
                {academicYearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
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
                className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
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
        {isLoading && <TableSkeleton rows={5} label="Đang tải danh sách chương trình..." />}

        {!isLoading && visiblePrograms.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[13px] font-medium tracking-[0.03em] text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="w-12 px-4 py-3 text-center">
                      STT
                    </th>
                    <th scope="col" className="w-36 px-4 py-3">
                      Mã
                    </th>
                    <th scope="col" className="min-w-[200px] px-4 py-3">
                      Tên chương trình
                    </th>
                    <th scope="col" className="min-w-[180px] px-4 py-3">
                      Ngành
                    </th>
                    <th scope="col" className="w-32 px-4 py-3">
                      Khóa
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

                        {/* Actions (Minimalist Icon Buttons) */}
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {/* Toggle Pause / Resume Button (1 nút thay phiên nhau) */}
                            {hasManagePermission && archived === 'current' && (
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

                            {hasDeletePermission && (isInactive || archived === 'archived') && (
                              <button
                                type="button"
                                onClick={() =>
                                  archiveMutation.mutate({
                                    id: program.id,
                                    archive: archived === 'current',
                                  })
                                }
                                disabled={archiveMutation.isPending}
                                title={archived === 'current' ? 'Lưu trữ' : 'Khôi phục'}
                                aria-label={`${archived === 'current' ? 'Lưu trữ' : 'Khôi phục'} chương trình ${program.name}`}
                                className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100"
                              >
                                {archived === 'current' ? (
                                  <Archive className="size-4" />
                                ) : (
                                  <RotateCcw className="size-4" />
                                )}
                              </button>
                            )}

                            {/* View Detail Button (Con mắt) */}
                            <Link
                              href={`/dashboard/programs/${program.id}`}
                              title="Xem chi tiết chương trình"
                              aria-label={`Xem chi tiết chương trình ${program.name}`}
                              className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                            >
                              <Eye className="size-4" />
                            </Link>

                            {/* Edit Button (Bút chì) */}
                            {hasManagePermission && archived === 'current' && (
                              <Link
                                href={`/dashboard/programs/${program.id}`}
                                title="Chỉnh sửa và quản lý lớp học"
                                aria-label={`Chỉnh sửa chương trình ${program.name}`}
                                className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                              >
                                <Edit className="size-4" />
                              </Link>
                            )}

                            {/* Delete Button (Thùng rác) */}
                            {hasDeletePermission && !isActive && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteAdminReason('');
                                  setDeletePassword('');
                                  setDeletionImpact(null);
                                  setProgramToDelete(program);
                                  void getProgramDeletionImpact(program.id)
                                    .then(setDeletionImpact)
                                    .catch(() => undefined);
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
            <span className="bg-accent-soft text-accent grid size-12 place-items-center rounded-full">
              <GraduationCap aria-hidden="true" className="size-6" />
            </span>
            <h2 className="font-heading mt-4 text-lg font-semibold text-slate-900">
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
          setDeletePassword('');
          setDeletionImpact(null);
        }}
        onConfirm={async () => {
          if (!programToDelete) {
            return;
          }
          if (isSystemAdministrator && !deleteAdminReason.trim()) {
            notification.error('Vui lòng nhập lý do xóa.');
            return;
          }
          if (!deletePassword) {
            notification.error('Vui lòng nhập mật khẩu xác nhận.');
            return;
          }
          await deleteMutation.mutateAsync({
            id: programToDelete.id,
            password: deletePassword,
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
              Các đợt đã công bố, hồ sơ, kết quả, enrollment, lớp và lịch sử quản lý của chương
              trình sẽ mất vĩnh viễn.
            </p>
            <p className="mt-1 leading-relaxed text-slate-600">
              Các bộ tiêu chí được sử dụng không bị xóa.
            </p>
          </div>
          {deletionImpact && (
            <p className="text-xs text-slate-600">
              {deletionImpact.cycleCounts.total} đợt, {deletionImpact.applicationCount} hồ sơ,{' '}
              {deletionImpact.enrollmentCount} enrollment, {deletionImpact.classCount} lớp.
            </p>
          )}
          <div className="space-y-1.5">
            <label
              htmlFor="delete-program-password"
              className="block text-xs font-semibold text-slate-700"
            >
              Mật khẩu xác nhận <span className="text-rose-600">*</span>
            </label>
            <input
              id="delete-program-password"
              type="password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              className="focus:border-accent focus:ring-accent w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 focus:ring-1 focus:outline-none"
            />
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
                className="focus:border-accent focus:ring-accent w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:ring-1 focus:outline-none"
              />
            </div>
          )}
        </div>
      </ConfirmationModal>
    </main>
  );
}
