'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookOpenCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileEdit,
  GraduationCap,
  MoreVertical,
  PauseCircle,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { deleteProgram, updateProgramStatus } from '@/features/programs/api/programs.api';
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import type { ProgramStatus, ProgramSummary } from '@/features/programs/types/programs.types';
import { coordinatorsQueryOptions } from '@/features/users/hooks/users.queries';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

const statusLabels: Record<ProgramStatus, string> = {
  ACTIVE: 'Đang hoạt động',
  DRAFT: 'Bản nháp',
  INACTIVE: 'Ngừng hoạt động',
};

const programFilterStatuses = ['ALL', 'DRAFT', 'ACTIVE', 'INACTIVE'] as const;

function getProgramStatusTheme(status: ProgramStatus) {
  if (status === 'ACTIVE') {
    return {
      badgeClass: 'border border-emerald-200/80 bg-emerald-50 text-emerald-700',
      cardClass:
        'border-slate-200/90 border-l-4 border-l-emerald-500 bg-white hover:border-l-emerald-600',
      dotColor: 'bg-emerald-500',
      iconBoxClass: 'border-emerald-200/60 bg-emerald-50/80 text-emerald-700',
      label: statusLabels.ACTIVE,
    };
  }

  if (status === 'DRAFT') {
    return {
      badgeClass: 'border border-amber-200/80 bg-amber-50 text-amber-700',
      cardClass:
        'border-slate-200/90 border-l-4 border-l-amber-500 bg-white hover:border-l-amber-600',
      dotColor: 'bg-amber-500',
      iconBoxClass: 'border-amber-200/60 bg-amber-50/80 text-amber-700',
      label: statusLabels.DRAFT,
    };
  }

  return {
    badgeClass: 'border border-rose-200/80 bg-rose-50 text-rose-700',
    cardClass: 'border-slate-200/90 border-l-4 border-l-rose-500 bg-white hover:border-l-rose-600',
    dotColor: 'bg-rose-500',
    iconBoxClass: 'border-rose-200/60 bg-rose-50/80 text-rose-700',
    label: statusLabels.INACTIVE,
  };
}

interface ProgramDetailModalProps {
  coordinators: CoordinatorDelegation[];
  isOpen: boolean;
  onClose: () => void;
  program: ProgramSummary | null;
}

function ProgramDetailModal({ program, coordinators, isOpen, onClose }: ProgramDetailModalProps) {
  if (!isOpen || !program) {
    return null;
  }

  const assignedCoordinators = coordinators.filter((c) => c.programIds?.includes(program.id));
  const theme = getProgramStatusTheme(program.status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-[#c4c6d2] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]"
      >
        <div className="flex items-center justify-between border-b border-[#e0e3e6] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#d9e2ff] text-[#002b6b]">
              <GraduationCap className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#191c1e] sm:text-lg">
                Chi tiết chương trình
              </h2>
              <p className="text-xs text-[#747782]">Mã: {program.code}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="inline-flex size-8 items-center justify-center rounded-lg text-[#747782] hover:bg-[#f2f4f7] hover:text-[#191c1e]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Main program info */}
          <div className="rounded-xl border border-[#e0e3e6] bg-[#f8fafd] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#002b6b]">{program.name}</h3>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${theme.badgeClass}`}
              >
                <span className={`size-1.5 rounded-full ${theme.dotColor}`} aria-hidden="true" />
                {theme.label}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-md border border-[#c4c6d2]/70 bg-white px-2.5 py-1 font-mono font-semibold text-[#002b6b]">
                Mã: {program.code}
              </span>
              <span className="rounded-md border border-[#c4c6d2]/70 bg-white px-2.5 py-1 font-semibold text-[#434651]">
                Khóa {program.entryCohortCode}
              </span>
              <span className="rounded-md border border-[#c4c6d2]/70 bg-white px-2.5 py-1 font-semibold text-[#434651]">
                {program.scoringRuleSetCount} bộ tiêu chí
              </span>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid gap-3.5 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-[#e0e3e6] bg-white p-3.5">
              <div className="flex items-center gap-2 text-[#747782]">
                <Building2 className="size-4 text-[#395ca5]" />
                <span className="font-medium">Khoa / Viện quản lý</span>
              </div>
              <p className="mt-1 text-sm font-semibold text-[#191c1e]">{program.facultyName}</p>
              <p className="mt-0.5 text-[11px] text-[#747782]">Mã khoa: {program.facultyCode}</p>
            </div>

            <div className="rounded-xl border border-[#e0e3e6] bg-white p-3.5">
              <div className="flex items-center gap-2 text-[#747782]">
                <GraduationCap className="size-4 text-[#395ca5]" />
                <span className="font-medium">Ngành đào tạo</span>
              </div>
              <p className="mt-1 text-sm font-semibold text-[#191c1e]">{program.majorName}</p>
              <p className="mt-0.5 text-[11px] text-[#747782]">Mã ngành: {program.majorCode}</p>
            </div>
          </div>

          {/* Coordinators */}
          <div className="rounded-xl border border-[#e0e3e6] bg-white p-4">
            <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-2.5">
              <div className="flex items-center gap-2">
                <UserCheck className="size-4 text-[#002b6b]" />
                <h4 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
                  Cán bộ phụ trách ({assignedCoordinators.length})
                </h4>
              </div>
            </div>
            {assignedCoordinators.length > 0 ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {assignedCoordinators.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-2.5 rounded-lg border border-[#e0e3e6] bg-[#f8fafd] p-2.5 text-xs"
                  >
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#002b6b] text-xs font-bold text-white">
                      {c.name.charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#191c1e]">{c.name}</p>
                      <p className="truncate text-[11px] text-[#747782]">{c.email}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#747782] italic">
                Chưa có cán bộ nào được phân công phụ trách chương trình này.
              </p>
            )}
          </div>

          {/* Description */}
          {program.description ? (
            <div className="rounded-xl border border-[#e0e3e6] bg-white p-4">
              <h4 className="border-b border-[#e0e3e6] pb-2 text-xs font-bold tracking-wider text-[#434651] uppercase">
                Mô tả chương trình
              </h4>
              <p className="mt-2.5 text-xs leading-relaxed whitespace-pre-line text-[#434651]">
                {program.description}
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex justify-end border-t border-[#e0e3e6] px-5 py-3.5">
          <Button
            type="button"
            onClick={onClose}
            className="h-9 bg-[#002b6b] px-4 text-xs text-white hover:bg-[#1a428a]"
          >
            Đóng
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ProgramsView() {
  const { user, isSystemAdmin, canCreate, canRead } = useRbac();
  const queryClient = useQueryClient();
  const isSystemAdministrator = isSystemAdmin;
  const userDefaultFacultyCode = user?.facultyCodes?.[0] || 'FIT';
  const canCreateProgram = canCreate('PROGRAM');
  const hasReadPermission = canRead('PROGRAM');

  const [programToDelete, setProgramToDelete] = useState<ProgramSummary | null>(null);
  const [selectedProgramDetail, setSelectedProgramDetail] = useState<ProgramSummary | null>(null);

  const [{ faculty, q: query, status }, setFilters] = useQueryStates({
    faculty: parseAsString.withDefault('ALL'),
    q: parseAsString.withDefault(''),
    status: parseAsStringLiteral(programFilterStatuses).withDefault('ALL'),
  });

  const effectiveFacultyFilter = isSystemAdministrator ? faculty : userDefaultFacultyCode;

  const creationOptionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: canCreateProgram,
  });

  const coordinatorsQuery = useQuery(coordinatorsQueryOptions());
  const programsQuery = useQuery(programsQueryOptions());
  const programs = useMemo<ProgramSummary[]>(() => programsQuery.data ?? [], [programsQuery.data]);
  const error = programsQuery.error ? getApiErrorMessage(programsQuery.error) : null;
  const isLoading = programsQuery.isPending;

  const statusMutation = useMutation({
    mutationFn: ({ id, status: newStatus }: { id: string; status: ProgramStatus }) =>
      updateProgramStatus(id, newStatus),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success('Đã cập nhật trạng thái chương trình.');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteProgram(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success('Đã xóa chương trình thành công.');
      setProgramToDelete(null);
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

  const visiblePrograms = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('vi');

    return programs.filter((program) => {
      if (effectiveFacultyFilter !== 'ALL' && program.facultyCode !== effectiveFacultyFilter) {
        return false;
      }

      if (status !== 'ALL' && program.status !== status) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const matchName = program.name.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchCode = program.code.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchMajor = program.majorName.toLocaleLowerCase('vi').includes(normalizedQuery);
      const matchFaculty = program.facultyName.toLocaleLowerCase('vi').includes(normalizedQuery);

      return matchName || matchCode || matchMajor || matchFaculty;
    });
  }, [effectiveFacultyFilter, programs, query, status]);

  const stats = useMemo(() => {
    const active = programs.filter((p) => p.status === 'ACTIVE').length;
    const draft = programs.filter((p) => p.status === 'DRAFT').length;
    const inactive = programs.filter((p) => p.status === 'INACTIVE').length;
    return { active, draft, inactive, total: programs.length };
  }, [programs]);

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
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
              Quản lý chương trình KSTN
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
              Chương trình
            </h1>
            <p className="mt-1 text-sm leading-5 text-[#434651]">
              Quản lý chương trình theo ngành, khóa áp dụng, bộ tiêu chí và cán bộ phụ trách.
            </p>
          </div>
          {canCreateProgram ? (
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/programs/new" />}
              className="h-10 bg-[#002b6b] px-4 text-white shadow-xs transition-all hover:bg-[#1a428a]"
            >
              <Plus aria-hidden="true" className="size-4" />
              Thêm chương trình
            </Button>
          ) : null}
        </div>

        {/* Filter Controls & Status Tabs */}
        <section className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#c4c6d2]/40 bg-white p-3 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => void setFilters({ q: event.target.value || null })}
              placeholder="Tìm theo tên, mã, ngành hoặc khoa..."
              aria-label="Tìm kiếm chương trình"
              className="h-10 w-full rounded-xl border border-transparent bg-[#f2f4f7] pr-4 pl-9 text-xs transition-colors placeholder:text-[#747782] focus:border-[#002b6b] focus:bg-white focus:outline-none"
            />
          </div>

          {isSystemAdministrator ? (
            <select
              value={effectiveFacultyFilter}
              onChange={(event) =>
                void setFilters({
                  faculty: event.target.value,
                })
              }
              disabled={!isSystemAdministrator}
              title={
                !isSystemAdministrator
                  ? 'Chủ nhiệm ngành và các vai trò khác cố định theo khoa của mình'
                  : 'Chọn khoa hoặc viện để lọc'
              }
              className={`h-10 w-full rounded-xl border border-[#c4c6d2]/40 px-3 text-xs outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 sm:w-auto ${
                !isSystemAdministrator
                  ? 'cursor-not-allowed bg-[#f2f4f7] text-[#5d5f68]'
                  : 'bg-white'
              }`}
            >
              <option value="ALL">Tất cả khoa</option>
              {facultiesOptions.map((f) => (
                <option key={f.code} value={f.code}>
                  {f.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex h-10 items-center rounded-xl bg-[#f2f4f7] px-3 text-xs font-semibold text-[#434651]">
              {facultiesOptions.find((f) => f.code === effectiveFacultyFilter)?.name ??
                effectiveFacultyFilter}
            </div>
          )}

          <select
            value={status}
            onChange={(event) =>
              void setFilters({
                status: event.target.value as (typeof programFilterStatuses)[number],
              })
            }
            aria-label="Lọc theo trạng thái"
            className="h-10 rounded-xl border border-[#c4c6d2]/40 bg-white px-3 text-xs text-[#191c1e] focus:border-[#002b6b] focus:outline-none"
          >
            <option value="ALL">Tất cả trạng thái ({stats.total})</option>
            <option value="ACTIVE">Đang hoạt động ({stats.active})</option>
            <option value="DRAFT">Bản nháp ({stats.draft})</option>
            <option value="INACTIVE">Ngừng hoạt động ({stats.inactive})</option>
          </select>
        </section>

        {/* Error Alert */}
        {error ? (
          <div
            role="alert"
            className="mt-6 flex flex-col gap-3 rounded-xl border border-[#ba1a1a]/30 bg-[#ffdad6] p-4 text-sm text-[#93000a] sm:flex-row sm:items-center sm:justify-between"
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
        ) : null}

        {/* Program Cards Grid */}
        {isLoading && (
          <CardGridSkeleton className="mt-6" count={4} label="Đang tải danh sách chương trình..." />
        )}

        {!isLoading && visiblePrograms.length > 0 && (
          <div className="mt-6 space-y-4">
            {visiblePrograms.map((program) => {
              const hasManagePermission = canManageProgram(program);
              const hasDeletePermission = canDeleteProgram(program);
              const theme = getProgramStatusTheme(program.status);

              const assignedCoordinators =
                coordinatorsQuery.data?.filter((c) => c.programIds?.includes(program.id)) ?? [];

              return (
                <article
                  key={program.id}
                  onClick={() => setSelectedProgramDetail(program)}
                  className={`group relative flex cursor-pointer flex-col gap-4 rounded-2xl border p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition-all duration-200 hover:shadow-md lg:flex-row lg:items-center lg:justify-between ${theme.cardClass}`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    {/* Icon Box */}
                    <span
                      className={`grid size-12 shrink-0 place-items-center rounded-2xl border shadow-2xs ${theme.iconBoxClass}`}
                    >
                      <GraduationCap aria-hidden="true" className="size-6" />
                    </span>

                    {/* Program Information */}
                    <div className="min-w-0 flex-1">
                      {/* Top Badges */}
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${theme.badgeClass}`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${theme.dotColor}`}
                            aria-hidden="true"
                          />
                          {theme.label}
                        </span>

                        <span className="rounded-md border border-slate-200/70 bg-slate-100/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                          {program.code}
                        </span>

                        <span className="inline-flex items-center gap-1 rounded-md bg-[#d9e2ff] px-2.5 py-0.5 text-[10px] font-bold text-[#001944]">
                          <CalendarDays className="size-3" />
                          Khóa {program.entryCohortCode}
                        </span>

                        <span className="inline-flex items-center gap-1 rounded-md bg-[#e8edf5] px-2.5 py-0.5 text-[10px] font-bold text-[#395ca5]">
                          <BookOpenCheck className="size-3" />
                          {program.scoringRuleSetCount} bộ tiêu chí
                        </span>
                      </div>

                      {/* Title */}
                      <h3 className="mt-1.5 text-base leading-snug font-bold text-slate-900 transition-colors group-hover:text-[#002b6b] sm:text-lg">
                        {program.name}
                      </h3>

                      {/* Meta: Faculty, Major, Coordinators */}
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#395ca5]">
                          <Building2 className="size-3.5 shrink-0" />
                          {program.facultyName}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                          <GraduationCap className="size-3.5 shrink-0" />
                          {program.majorName}
                        </span>

                        <span className="inline-flex items-center gap-1.5 text-slate-500">
                          <UserCheck className="size-3.5 shrink-0 text-[#002b6b]" />
                          {assignedCoordinators.length > 0 ? (
                            <span>
                              Cán bộ:{' '}
                              <strong className="font-semibold text-slate-800">
                                {assignedCoordinators.map((c) => c.name).join(', ')}
                              </strong>
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Chưa phân công cán bộ</span>
                          )}
                        </span>
                      </div>

                      {/* Description if present */}
                      {program.description ? (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {program.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Actions Right Column */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 pt-3 lg:border-t-0 lg:border-l lg:border-slate-100 lg:pt-0 lg:pl-6"
                  >
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`Xem chi tiết chương trình ${program.name}`}
                      title="Xem chi tiết chương trình"
                      onClick={() => setSelectedProgramDetail(program)}
                      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200/80 bg-slate-50/80 text-slate-700 transition hover:border-[#002b6b]/40 hover:bg-[#e9efff]/50 hover:text-[#002b6b]"
                    >
                      <Eye aria-hidden="true" className="size-4" />
                    </Button>

                    {hasManagePermission ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <button
                              type="button"
                              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200/80 bg-slate-50/80 text-[#747782] transition hover:bg-[#f2f4f7] hover:text-[#191c1e]"
                              aria-label="Thao tác"
                            >
                              <MoreVertical className="size-4" />
                            </button>
                          }
                        />
                        <DropdownMenuContent align="end" className="w-52">
                          {program.status !== 'ACTIVE' ? (
                            <DropdownMenuItem
                              onClick={() =>
                                statusMutation.mutate({ id: program.id, status: 'ACTIVE' })
                              }
                            >
                              <CheckCircle2 className="mr-2 size-4 text-[#0b6b3e]" />
                              Kích hoạt chương trình
                            </DropdownMenuItem>
                          ) : null}

                          {program.status !== 'DRAFT' ? (
                            <DropdownMenuItem
                              onClick={() =>
                                statusMutation.mutate({ id: program.id, status: 'DRAFT' })
                              }
                            >
                              <FileEdit className="mr-2 size-4 text-[#735a00]" />
                              Chuyển về bản nháp
                            </DropdownMenuItem>
                          ) : null}

                          {program.status !== 'INACTIVE' ? (
                            <DropdownMenuItem
                              onClick={() =>
                                statusMutation.mutate({ id: program.id, status: 'INACTIVE' })
                              }
                            >
                              <PauseCircle className="mr-2 size-4 text-[#747782]" />
                              Ngừng hoạt động
                            </DropdownMenuItem>
                          ) : null}

                          {hasDeletePermission ? (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                destructive
                                onClick={() => setProgramToDelete(program)}
                              >
                                <Trash2 className="mr-2 size-4" />
                                Xóa chương trình
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!isLoading && visiblePrograms.length === 0 && (
          <section className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-[#c4c6d2] bg-white p-6 text-center shadow-xs">
            <span className="grid size-12 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <GraduationCap aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 font-[family-name:var(--font-hanken)] text-lg font-semibold">
              {programs.length ? 'Không có chương trình phù hợp' : 'Chưa có chương trình'}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-5 text-[#434651]">
              {programs.length
                ? 'Thử thay đổi từ khóa hoặc bộ lọc trạng thái.'
                : 'Thêm chương trình đầu tiên và gắn phiên bản bộ tiêu chí áp dụng.'}
            </p>
            {canCreateProgram && programs.length === 0 ? (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/programs/new" />}
                className="mt-5 h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
              >
                <Plus aria-hidden="true" className="size-4" />
                Thêm chương trình
              </Button>
            ) : null}
          </section>
        )}

        {!isLoading && visiblePrograms.length > 0 ? (
          <p className="mt-4 text-right text-[12px] text-[#747782]">
            Hiển thị {visiblePrograms.length} / {programs.length} chương trình
          </p>
        ) : null}
      </div>

      {/* Program Detail Modal */}
      <ProgramDetailModal
        isOpen={Boolean(selectedProgramDetail)}
        onClose={() => setSelectedProgramDetail(null)}
        program={selectedProgramDetail}
        coordinators={coordinatorsQuery.data ?? []}
      />

      {/* Confirmation Modal for Program Deletion */}
      <ConfirmationModal
        isOpen={Boolean(programToDelete)}
        onClose={() => setProgramToDelete(null)}
        onConfirm={async () => {
          if (programToDelete) {
            await deleteMutation.mutateAsync(programToDelete.id);
          }
        }}
        variant="destructive"
        title="Xóa chương trình học"
        description={
          programToDelete
            ? `Bạn có chắc chắn muốn xóa chương trình "${programToDelete.name}" (${programToDelete.code})? Hành động này sẽ xóa toàn bộ phiên bản chương trình liên quan và không thể hoàn tác.`
            : ''
        }
        note="Lưu ý: Chỉ có thể xóa chương trình khi chưa có bất kỳ hồ sơ ứng tuyển nào của sinh viên."
        confirmText="Xác nhận xóa"
        cancelText="Hủy"
        isLoading={deleteMutation.isPending}
      />
    </main>
  );
}
