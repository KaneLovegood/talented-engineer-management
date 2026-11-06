'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  Building2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { rolesQueryOptions } from '@/features/roles/hooks/roles.queries';
import { CoordinatorAssignmentDialog } from '@/features/users/components/coordinator-assignment-dialog';
import { coordinatorsQueryOptions } from '@/features/users/hooks/users.queries';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';

import {
  facultiesQueryOptions,
  lecturersQueryOptions,
  majorsQueryOptions,
} from '../hooks/departments.queries';
import type { Lecturer } from '../types/departments.types';
import { AccountPermissionsDialog } from './account-permissions-dialog';

interface FacultyLecturersViewProps {
  groupByMajor?: boolean;
  isAllScope: boolean;
  isFacultyScope?: boolean;
  isMajorScope?: boolean;
  userFacultyCodes?: readonly string[];
  userMajorCodes?: readonly string[];
}

const DEFAULT_ROLE_LABELS: Record<string, string> = {
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  FACULTY_ADMINISTRATOR: 'Giáo vụ Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Lãnh đạo Khoa',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách chương trình',
  MAJOR_HEAD: 'Trưởng Ngành',
  SCHOOL_LEADERSHIP: 'Ban giám hiệu',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

type LecturerSortField = 'code' | 'name' | 'email' | 'faculty' | 'major' | 'role' | 'status';

export function FacultyLecturersView({
  groupByMajor = false,
  isAllScope,
  isFacultyScope = false,
  isMajorScope = false,
  userFacultyCodes = [],
  userMajorCodes = [],
}: FacultyLecturersViewProps) {
  const { canRead, canUpdate } = useRbac();
  const canReadRoles = canRead('ROLE');
  const canUpdateAccountPermissions = canUpdate('USER');
  const canUpdateCoordinator = canUpdate('COORDINATOR');
  const hasActionColumn = canUpdateAccountPermissions || canUpdateCoordinator;
  const coordinatorsQuery = useQuery({
    ...coordinatorsQueryOptions(),
    enabled: canUpdateCoordinator,
  });
  const coordinatorsById = useMemo(
    () =>
      new Map((coordinatorsQuery.data ?? []).map((coordinator) => [coordinator.id, coordinator])),
    [coordinatorsQuery.data],
  );
  const [assigningCoordinator, setAssigningCoordinator] = useState<CoordinatorDelegation | null>(
    null,
  );
  const rolesQuery = useQuery({ ...rolesQueryOptions(), enabled: canReadRoles });
  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);

  const roleLabelMap = useMemo(() => {
    const map: Record<string, string> = { ...DEFAULT_ROLE_LABELS };
    for (const r of roles) {
      if (r.code && r.name) {
        map[r.code] = r.name;
      }
    }
    return map;
  }, [roles]);

  const getRoleLabel = useCallback(
    (roleCode: string) => roleLabelMap[roleCode] ?? roleCode,
    [roleLabelMap],
  );

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = useMemo(() => facultiesQuery.data ?? [], [facultiesQuery.data]);

  const availableFaculties = useMemo(() => {
    if (isAllScope) {
      return faculties;
    }
    if (userFacultyCodes && userFacultyCodes.length > 0) {
      const filtered = faculties.filter((f) => userFacultyCodes.includes(f.code));
      if (filtered.length > 0) {
        return filtered;
      }
      return userFacultyCodes.map((code) => ({ code, name: code, isActive: true }));
    }
    return faculties;
  }, [faculties, isAllScope, userFacultyCodes]);

  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>(() => {
    if (!isAllScope && userFacultyCodes && userFacultyCodes.length > 0) {
      return userFacultyCodes[0];
    }
    if (isAllScope && userFacultyCodes && userFacultyCodes.length > 0) {
      return userFacultyCodes[0];
    }
    return 'ALL';
  });

  const [hasInitializedScope, setHasInitializedScope] = useState(false);

  useEffect(() => {
    if (hasInitializedScope) {
      return;
    }
    if (!isAllScope && userFacultyCodes?.length) {
      setSelectedFacultyCode(userFacultyCodes[0]);
      setHasInitializedScope(true);
    } else if (isAllScope && userFacultyCodes?.length && selectedFacultyCode === 'ALL') {
      setSelectedFacultyCode(userFacultyCodes[0]);
      setHasInitializedScope(true);
    }
  }, [isAllScope, userFacultyCodes, hasInitializedScope, selectedFacultyCode]);

  const isFacultyLocked = !isAllScope && availableFaculties.length <= 1;

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<LecturerSortField>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [roleEditingLecturer, setRoleEditingLecturer] = useState<Lecturer | null>(null);
  const tableScrollerRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startScrollLeft: number;
  } | null>(null);

  // Compute effective filter code
  const effectiveFacultyCode = useMemo(() => {
    if (selectedFacultyCode !== 'ALL') {
      return selectedFacultyCode;
    }
    if (isAllScope) {
      return undefined;
    }
    return userFacultyCodes?.[0] ?? faculties[0]?.code;
  }, [selectedFacultyCode, isAllScope, userFacultyCodes, faculties]);

  const majorsQuery = useQuery(majorsQueryOptions(effectiveFacultyCode));
  const availableMajors = useMemo(() => {
    const majors = majorsQuery.data ?? [];
    if (isAllScope || isFacultyScope) {
      return majors;
    }
    return majors.filter((major) => userMajorCodes.includes(major.code));
  }, [isAllScope, isFacultyScope, majorsQuery.data, userMajorCodes]);

  const [selectedMajorCode, setSelectedMajorCode] = useState<string>(() =>
    !isAllScope && userMajorCodes.length === 1 ? userMajorCodes[0] : 'ALL',
  );

  const effectiveSelectedMajorCode = availableMajors.some(
    (major) => major.code === selectedMajorCode,
  )
    ? selectedMajorCode
    : !isAllScope && availableMajors.length === 1
      ? availableMajors[0].code
      : 'ALL';

  const effectiveMajorCode = useMemo(() => {
    if (groupByMajor && effectiveSelectedMajorCode !== 'ALL') {
      return effectiveSelectedMajorCode;
    }
    if (isMajorScope && userMajorCodes && userMajorCodes.length > 0) {
      return userMajorCodes[0];
    }
    return undefined;
  }, [effectiveSelectedMajorCode, groupByMajor, isMajorScope, userMajorCodes]);

  const lecturersQuery = useQuery(
    lecturersQueryOptions({
      facultyCode: effectiveFacultyCode,
      limit: pageSize,
      majorCode: effectiveMajorCode,
      page,
      search: search.trim() || undefined,
    }),
  );

  const lecturersData = lecturersQuery.data;
  const lecturers = useMemo(() => lecturersData?.items ?? [], [lecturersData?.items]);
  const pagination = lecturersData?.pagination;

  const handleSort = (field: LecturerSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: LecturerSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="text-fg-subtle group-hover:text-fg-muted ml-1 inline size-3" />
      );
    }
    return sortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  const sortedLecturers = useMemo(() => {
    return [...lecturers].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'code') {
        cmp = (a.institutionalCode || '').localeCompare(b.institutionalCode || '', 'vi');
      } else if (sortField === 'name') {
        cmp = (a.name || '').localeCompare(b.name || '', 'vi');
      } else if (sortField === 'email') {
        cmp = (a.email || '').localeCompare(b.email || '');
      } else if (sortField === 'faculty') {
        const fA = (a.facultyCodes || []).join(', ');
        const fB = (b.facultyCodes || []).join(', ');
        cmp = fA.localeCompare(fB, 'vi');
      } else if (sortField === 'major') {
        const mA = (a.majorCodes || []).join(', ');
        const mB = (b.majorCodes || []).join(', ');
        cmp = mA.localeCompare(mB, 'vi');
      } else if (sortField === 'role') {
        const rA = getRoleLabel(a.role);
        const rB = getRoleLabel(b.role);
        cmp = rA.localeCompare(rB, 'vi');
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [lecturers, sortField, sortDirection, getRoleLabel]);

  return (
    <div className="space-y-4">
      {/* Top Filter & Action Bar */}
      <div className="border-line bg-surface flex flex-col gap-3 rounded-xl border p-3 sm:p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <label className="text-fg flex min-w-0 items-center gap-2 text-xs font-semibold">
            <span className="text-fg-muted flex shrink-0 items-center gap-1.5">
              <Building2 className="size-4" aria-hidden="true" />
              Khoa
            </span>
            <select
              disabled={isFacultyLocked}
              value={selectedFacultyCode}
              onChange={(e) => {
                setSelectedFacultyCode(e.target.value);
                setSelectedMajorCode('ALL');
                setPage(1);
              }}
              className={`border-input bg-surface text-fg focus:border-accent focus:ring-accent/20 h-9 min-w-0 flex-1 rounded-lg border px-3 text-xs transition-colors outline-none focus:ring-2 sm:min-w-52 sm:flex-none ${
                isFacultyLocked ? 'bg-surface-2 cursor-not-allowed opacity-80' : ''
              }`}
              title={isFacultyLocked ? 'Phạm vi vai trò được cố định theo khoa của bạn' : undefined}
            >
              {isAllScope && <option value="ALL">Tất cả các khoa</option>}
              {availableFaculties.map((faculty) => (
                <option key={faculty.code} value={faculty.code}>
                  {faculty.name} ({faculty.code})
                </option>
              ))}
            </select>
          </label>

          {groupByMajor && (
            <label className="text-fg flex min-w-0 items-center gap-2 text-xs font-semibold">
              <span className="text-fg-muted flex shrink-0 items-center gap-1.5">
                <GraduationCap className="size-4" aria-hidden="true" />
                Ngành
              </span>
              <select
                value={effectiveSelectedMajorCode}
                onChange={(event) => {
                  setSelectedMajorCode(event.target.value);
                  setPage(1);
                }}
                className="border-input bg-surface text-fg focus:border-accent focus:ring-accent/20 h-9 min-w-0 flex-1 rounded-lg border px-3 text-xs transition-colors outline-none focus:ring-2 sm:min-w-52 sm:flex-none"
              >
                {availableMajors.length !== 1 && <option value="ALL">Tất cả các ngành</option>}
                {availableMajors.map((major) => (
                  <option key={major.code} value={major.code}>
                    {major.name} ({major.code})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full lg:w-72 lg:shrink-0">
            <Search className="text-fg-subtle absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo mã, tên hoặc email..."
              aria-label="Tìm kiếm tài khoản giảng viên"
              className="h-10 pl-8 text-sm"
            />
          </div>
        </div>
      </div>

      {!canUpdateAccountPermissions && (
        <p className="text-fg-muted text-sm">
          Bạn đang xem danh sách tài khoản. Quyền cập nhật tài khoản là điều kiện để phân công vai
          trò.
        </p>
      )}

      {/* Lecturer Table */}
      <div
        className={`border-line bg-surface relative overflow-hidden rounded-xl border transition-opacity duration-200 ${
          lecturersQuery.isFetching ? 'opacity-90' : 'opacity-100'
        }`}
      >
        {lecturersQuery.isFetching && (
          <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
        )}
        <div
          ref={tableScrollerRef}
          className="cursor-grab touch-pan-x overflow-x-auto active:cursor-grabbing"
          role="region"
          aria-label="Bảng cán bộ, giảng viên. Kéo để xem các cột bên phải."
          tabIndex={0}
          onPointerDown={(event) => {
            if (
              event.button !== 0 ||
              (event.target as HTMLElement).closest('button, a, input, select, th')
            ) {
              return;
            }
            dragStateRef.current = {
              pointerId: event.pointerId,
              startX: event.clientX,
              startScrollLeft: event.currentTarget.scrollLeft,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const drag = dragStateRef.current;
            if (!drag || drag.pointerId !== event.pointerId) {
              return;
            }
            if (Math.abs(event.clientX - drag.startX) > 3) {
              event.preventDefault();
              event.currentTarget.style.userSelect = 'none';
              event.currentTarget.scrollLeft = drag.startScrollLeft - (event.clientX - drag.startX);
            }
          }}
          onPointerUp={(event) => {
            if (dragStateRef.current?.pointerId === event.pointerId) {
              dragStateRef.current = null;
              event.currentTarget.style.userSelect = '';
              event.currentTarget.releasePointerCapture(event.pointerId);
            }
          }}
          onPointerCancel={() => {
            dragStateRef.current = null;
            if (tableScrollerRef.current) {
              tableScrollerRef.current.style.userSelect = '';
            }
          }}
          onKeyDown={(event) => {
            if (
              tableScrollerRef.current &&
              (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
            ) {
              event.preventDefault();
              tableScrollerRef.current.scrollLeft += event.key === 'ArrowRight' ? 96 : -96;
            }
          }}
        >
          <table className="w-full min-w-[1080px] border-collapse text-left text-[13px]">
            <thead className="border-line bg-surface-2 text-fg-muted border-b text-xs font-medium">
              <tr>
                <th className="w-12 px-4 py-3.5 text-center">STT</th>
                <th
                  scope="col"
                  onClick={() => handleSort('code')}
                  className="hover:bg-surface-3 group w-36 cursor-pointer px-4 py-3.5 select-none"
                >
                  Mã Giảng Viên {renderSortIcon('code')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('name')}
                  className="hover:bg-surface-3 group min-w-44 cursor-pointer px-4 py-3.5 select-none"
                >
                  Họ và Tên {renderSortIcon('name')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('email')}
                  className="hover:bg-surface-3 group min-w-52 cursor-pointer px-4 py-3.5 select-none"
                >
                  Email {renderSortIcon('email')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('major')}
                  className="hover:bg-surface-3 group min-w-40 cursor-pointer px-4 py-3.5 text-left select-none"
                >
                  Đơn vị {renderSortIcon('major')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('role')}
                  className="hover:bg-surface-3 group min-w-52 cursor-pointer px-4 py-3.5 select-none"
                >
                  Vai trò hệ thống {renderSortIcon('role')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('status')}
                  className="hover:bg-surface-3 group w-32 cursor-pointer px-4 py-3.5 text-center whitespace-nowrap select-none"
                >
                  Trạng thái {renderSortIcon('status')}
                </th>
                {hasActionColumn && (
                  <th className="w-24 min-w-[96px] px-4 py-3.5 text-right whitespace-nowrap">
                    Thao tác
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-line divide-y">
              {lecturersQuery.isLoading ? (
                <TableRowsSkeleton columns={hasActionColumn ? 8 : 7} rows={6} />
              ) : sortedLecturers.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasActionColumn ? 8 : 7}
                    className="text-fg-muted py-12 text-center text-sm"
                  >
                    Không tìm thấy cán bộ, giảng viên nào phù hợp
                  </td>
                </tr>
              ) : (
                sortedLecturers.map((lec, idx) => (
                  <tr key={lec.id} className="hover:bg-surface-2 transition-colors">
                    <td className="text-fg-muted px-4 py-3.5 text-center text-xs tabular-nums">
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    <td className="text-fg px-4 py-3.5 font-mono text-xs font-semibold">
                      {lec.institutionalCode || '-'}
                    </td>
                    <td className="text-fg px-4 py-3.5 text-[13px] font-semibold">{lec.name}</td>
                    <td className="text-fg-muted px-4 py-3.5 text-[13px]">{lec.email || '-'}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex min-w-32 items-center gap-3 text-xs">
                        <span
                          className="text-fg-muted inline-flex min-w-12 items-center gap-1.5"
                          title={`Khoa: ${lec.facultyCodes.join(', ') || 'Chưa gán'}`}
                        >
                          <Building2
                            className="text-fg-subtle size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-fg truncate font-mono font-medium">
                            <span className="sr-only">Khoa </span>
                            {lec.facultyCodes.length > 0 ? lec.facultyCodes.join(', ') : '—'}
                          </span>
                        </span>
                        <span className="bg-line h-4 w-px shrink-0" aria-hidden="true" />
                        <span
                          className="text-fg-muted inline-flex min-w-12 items-center gap-1.5"
                          title={`Ngành: ${lec.majorCodes.join(', ') || 'Chưa gán'}`}
                        >
                          <GraduationCap
                            className="text-fg-subtle size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-fg truncate font-mono font-medium">
                            <span className="sr-only">Ngành </span>
                            {lec.majorCodes.length > 0 ? lec.majorCodes.join(', ') : '—'}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className="border-line bg-surface-2/70 text-fg inline-flex max-w-56 items-center gap-2 rounded-lg border px-2 py-1 text-xs font-medium"
                        title={getRoleLabel(lec.role)}
                      >
                        <span className="bg-accent-soft text-accent grid size-6 shrink-0 place-items-center rounded-md">
                          <ShieldCheck className="size-3.5" aria-hidden="true" />
                        </span>
                        <span className="truncate">{getRoleLabel(lec.role)}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      {lec.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/30 dark:text-emerald-300">
                          <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                          Hoạt động
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-rose-700 dark:border-rose-800/40 dark:bg-rose-950/30 dark:text-rose-300">
                          <span className="size-1.5 shrink-0 rounded-full bg-rose-500" />
                          Đã khóa
                        </span>
                      )}
                    </td>
                    {(canUpdateAccountPermissions || canUpdateCoordinator) && (
                      <td className="w-24 min-w-[96px] px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {canUpdateCoordinator && lec.role === 'KSTN_PROGRAM_COORDINATOR' && (
                            <SimpleTooltip
                              content={`Phân công chương trình & tiêu chí (${lec.name})`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  const coordinator = coordinatorsById.get(lec.id);
                                  if (coordinator) {
                                    setAssigningCoordinator(coordinator);
                                  }
                                }}
                                disabled={!coordinatorsById.has(lec.id)}
                                title={`Phân công chương trình cho ${lec.name}`}
                                aria-label={`Phân công chương trình cho ${lec.name}`}
                                className="text-fg-muted hover:text-accent hover:bg-accent-soft focus-visible:ring-accent/40 grid size-8 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-35"
                              >
                                <SlidersHorizontal className="size-4" aria-hidden="true" />
                              </button>
                            </SimpleTooltip>
                          )}
                          {canUpdateAccountPermissions && (
                            <SimpleTooltip content={`Phân quyền trực tiếp (${lec.name})`}>
                              <button
                                type="button"
                                onClick={() => setRoleEditingLecturer(lec)}
                                title={`Phân quyền trực tiếp cho ${lec.name}`}
                                aria-label={`Phân quyền trực tiếp cho ${lec.name}`}
                                className="text-fg-muted hover:text-accent hover:bg-accent-soft focus-visible:ring-accent/40 grid size-8 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
                              >
                                <ShieldCheck className="size-4" aria-hidden="true" />
                              </button>
                            </SimpleTooltip>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination && (
          <Pagination
            page={page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            itemLabel="cán bộ, giảng viên"
            pageSize={pageSize}
            pageSizeOptions={[10, 20, 50]}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setPage(1);
            }}
            onPageChange={setPage}
            className="border-line border-t px-4 py-3"
          />
        )}
      </div>

      {roleEditingLecturer && (
        <AccountPermissionsDialog
          key={roleEditingLecturer.id}
          lecturer={roleEditingLecturer}
          onClose={() => setRoleEditingLecturer(null)}
        />
      )}
      <CoordinatorAssignmentDialog
        coordinator={assigningCoordinator}
        isOpen={Boolean(assigningCoordinator)}
        onClose={() => setAssigningCoordinator(null)}
      />
    </div>
  );
}
