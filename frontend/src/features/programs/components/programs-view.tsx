'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  FileEdit,
  GraduationCap,
  MoreVertical,
  PauseCircle,
  Play,
  Plus,
  Search,
  Trash2,
  Shield,
} from 'lucide-react';
import Link from 'next/link';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { deleteProgram, updateProgramStatus } from '@/features/programs/api/programs.api';
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import type { ProgramStatus, ProgramSummary } from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

const statusLabels: Record<ProgramStatus, string> = {
  ACTIVE: 'Đang hoạt động',
  DRAFT: 'Bản nháp',
  INACTIVE: 'Ngừng hoạt động',
};

const programFilterStatuses = ['ALL', 'DRAFT', 'ACTIVE', 'INACTIVE'] as const;

function StatusBadge({ status }: { status: ProgramStatus }) {
  const className =
    status === 'ACTIVE'
      ? 'bg-[#e4f4e8] text-[#0b6b3e]'
      : status === 'DRAFT'
        ? 'bg-[#fff3e0] text-[#735a00]'
        : 'bg-[#e0e3e6] text-[#434651]';

  return (
    <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${className}`}>
      {statusLabels[status]}
    </span>
  );
}

export function ProgramsView() {
  const { user, isSystemAdmin, canCreate, canRead } = useRbac();
  const queryClient = useQueryClient();
  const isSystemAdministrator = isSystemAdmin;
  const userDefaultFacultyCode = user?.facultyCodes?.[0] || 'FIT';
  const canCreateProgram = canCreate('PROGRAM');
  const canReadProgram = canRead('PROGRAM');

  const [programToDelete, setProgramToDelete] = useState<ProgramSummary | null>(null);

  const [{ faculty, q: query, status }, setFilters] = useQueryStates({
    faculty: parseAsString.withDefault('ALL'),
    q: parseAsString.withDefault(''),
    status: parseAsStringLiteral(programFilterStatuses).withDefault('ALL'),
  });

  const effectiveFacultyFilter = isSystemAdministrator ? faculty : userDefaultFacultyCode;

  const hasCreateProgram = canCreate('PROGRAM');
  const hasReadPermission = canRead('PROGRAM');

  const creationOptionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: hasCreateProgram,
  });

  const programsQuery = useQuery(programsQueryOptions());
  const programs: ProgramSummary[] = programsQuery.data ?? [];
  const error = programsQuery.error ? getApiErrorMessage(programsQuery.error) : null;
  const isLoading = programsQuery.isPending;
  const canCreateProgram = hasCreateProgram;

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProgramStatus }) =>
      updateProgramStatus(id, status),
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
  }, [creationOptionsQuery.data?.faculties, programs]);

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

  function canManageProgram(program: ProgramSummary): boolean {
    if (isSystemAdministrator) return true;
    if (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes?.includes(program.majorCode)) {
      return true;
    }
    if (
      user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') &&
      user.programCodes?.includes(program.code)
    ) {
      return true;
    }
    return false;
  }

  function canDeleteProgram(program: ProgramSummary): boolean {
    if (isSystemAdministrator) return true;
    if (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes?.includes(program.majorCode)) {
      return true;
    }
    return false;
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
              Chương trình
            </h1>
            <p className="mt-1 text-sm leading-5 text-[#434651]">
              Quản lý chương trình theo ngành, khóa áp dụng và phiên bản bộ tiêu chí.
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

        {/* Filter Controls */}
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
              className={`h-10 w-full rounded-lg border border-[#c4c6d2] px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 ${!isSystemAdministrator
                ? 'cursor-not-allowed bg-[#f2f4f7] text-[#5d5f68]'
                : 'bg-[#f7f9fc]'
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
            <option value="ALL">Tất cả trạng thái</option>
            <option value="DRAFT">Bản nháp</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="INACTIVE">Ngừng hoạt động</option>
          </select>
        </section>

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

        {isLoading ? (
          <TableSkeleton className="mt-6" label="Đang tải chương trình" />
        ) : visiblePrograms.length ? (
          <div className="mt-6 overflow-hidden rounded-xl border border-[#c4c6d2]/40 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead className="bg-[#f2f4f7] text-[12px] font-semibold tracking-[0.05em] text-[#434651] uppercase">
                  <tr>
                    <th className="px-5 py-4">Chương trình</th>
                    <th className="px-5 py-4">Ngành / Khoa</th>
                    <th className="px-5 py-4">Khóa</th>
                    <th className="px-5 py-4">Thời lượng</th>
                    <th className="px-5 py-4">Bộ tiêu chí</th>
                    <th className="px-5 py-4">Trạng thái</th>
                    <th className="px-5 py-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e0e3e6]">
                  {visiblePrograms.map((program) => {
                    const hasManagePermission = canManageProgram(program);
                    const hasDeletePermission = canDeleteProgram(program);

                    return (
                      <tr key={program.id} className="hover:bg-[#f7f9fc]">
                        <td className="px-5 py-4">
                          <p className="text-sm font-semibold text-[#191c1e]">{program.name}</p>
                          <p className="mt-1 text-[12px] font-semibold text-[#002b6b]">
                            {program.code}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="text-sm font-medium">{program.majorName}</p>
                          <p className="mt-1 text-[12px] text-[#747782]">{program.facultyName}</p>
                        </td>
                        <td className="px-5 py-4 text-sm">{program.cohortYear ?? '—'}</td>
                        <td className="px-5 py-4 text-sm">
                          {program.totalKstnYears ? `${program.totalKstnYears} năm` : '—'}
                        </td>
                        <td className="px-5 py-4 text-sm font-semibold">
                          {program.scoringRuleSetCount}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={program.status} />
                        </td>
                        <td className="px-5 py-4 text-right">
                          {hasManagePermission ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <button
                                    type="button"
                                    className="inline-flex size-8 items-center justify-center rounded-lg text-[#747782] transition-colors hover:bg-[#f2f4f7] hover:text-[#191c1e]"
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
                          ) : (
                            <span className="text-xs text-[#747782]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#e0e3e6] md:hidden">
              {visiblePrograms.map((program) => {
                const hasManagePermission = canManageProgram(program);
                const hasDeletePermission = canDeleteProgram(program);

                return (
                  <article key={program.id} className="space-y-4 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">{program.name}</p>
                        <p className="mt-1 text-[12px] font-semibold text-[#002b6b]">
                          {program.code}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={program.status} />
                        {hasManagePermission ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <button
                                  type="button"
                                  className="inline-flex size-8 items-center justify-center rounded-lg text-[#747782] hover:bg-[#f2f4f7]"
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
                    </div>
                    <p className="text-[13px] leading-[18px] text-[#434651]">
                      {program.majorName} · {program.facultyName}
                    </p>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-[#f2f4f7] p-2">
                        <CalendarDays
                          aria-hidden="true"
                          className="mx-auto size-4 text-[#747782]"
                        />
                        <p className="mt-1 text-[12px] font-semibold">
                          {program.cohortYear ?? '—'}
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#f2f4f7] p-2">
                        <GraduationCap
                          aria-hidden="true"
                          className="mx-auto size-4 text-[#747782]"
                        />
                        <p className="mt-1 text-[12px] font-semibold">
                          {program.totalKstnYears ? `${program.totalKstnYears} năm` : '—'}
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#f2f4f7] p-2">
                        <BookOpenCheck aria-hidden="true" className="mx-auto size-4 text-[#747782]" />
                        <p className="mt-1 text-[12px] font-semibold">
                          {program.scoringRuleSetCount} bộ
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <section className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white p-6 text-center">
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
            {hasCreateProgram && programs.length === 0 ? (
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

        {!isLoading && visiblePrograms.length ? (
          <p className="mt-3 text-right text-[12px] text-[#747782]">
            Hiển thị {visiblePrograms.length} / {programs.length} chương trình
          </p>
        ) : null}
      </div>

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
