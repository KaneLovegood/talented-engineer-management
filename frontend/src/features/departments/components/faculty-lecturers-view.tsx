'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowUpDown, Building2, ChevronDown, ChevronUp, Search, Settings2 } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { rolesQueryOptions } from '@/features/roles/hooks/roles.queries';

import { facultiesQueryOptions, lecturersQueryOptions } from '../hooks/departments.queries';
import type { Lecturer } from '../types/departments.types';
import { LecturerRoleDialog } from './lecturer-role-dialog';

interface FacultyLecturersViewProps {
  isAllScope: boolean;
  isFacultyScope?: boolean;
  isMajorScope?: boolean;
  queryClient?: any;
  userFacultyCodes?: readonly string[];
  userMajorCodes?: readonly string[];
  userRoleCodes: readonly string[];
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
  isAllScope,
  isFacultyScope = false,
  isMajorScope = false,
  userFacultyCodes = [],
  userMajorCodes = [],
}: FacultyLecturersViewProps) {
  const { isSystemAdmin } = useRbac();
  const rolesQuery = useQuery(rolesQueryOptions());
  const roles = rolesQuery.data ?? [];

  const roleLabelMap = useMemo(() => {
    const map: Record<string, string> = { ...DEFAULT_ROLE_LABELS };
    for (const r of roles) {
      if (r.code && r.name) {
        map[r.code] = r.name;
      }
    }
    return map;
  }, [roles]);

  const getRoleLabel = (roleCode: string) => roleLabelMap[roleCode] ?? roleCode;

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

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

  const effectiveMajorCode = useMemo(() => {
    if (isMajorScope && userMajorCodes && userMajorCodes.length > 0) {
      return userMajorCodes[0];
    }
    return undefined;
  }, [isMajorScope, userMajorCodes]);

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
  const lecturers = lecturersData?.items ?? [];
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
      <div className="border-line bg-surface flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-fg flex items-center gap-1.5 text-sm font-medium">
            <Building2 className="text-fg-muted size-4" />
            <span>Khoa:</span>
          </div>
          <select
            disabled={isFacultyLocked}
            value={selectedFacultyCode}
            onChange={(e) => {
              setSelectedFacultyCode(e.target.value);
              setPage(1);
            }}
            className={`border-input bg-surface text-fg focus:border-accent focus:ring-accent/20 h-10 rounded-lg border px-3 text-sm outline-none focus:ring-2 ${
              isFacultyLocked ? 'bg-surface-2 cursor-not-allowed opacity-80' : ''
            }`}
            title={isFacultyLocked ? 'Phạm vi vai trò được cố định theo khoa của bạn' : undefined}
          >
            {isAllScope && <option value="ALL">Tất cả các khoa</option>}
            {availableFaculties.map((f) => (
              <option key={f.code} value={f.code}>
                {f.name} ({f.code})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="text-fg-subtle absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm kiếm cán bộ, GV..."
              className="h-8.5 pl-8 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Lecturer Table */}
      <div
        className={`border-line bg-surface relative overflow-hidden rounded-lg border transition-opacity duration-200 ${
          lecturersQuery.isFetching ? 'opacity-90' : 'opacity-100'
        }`}
      >
        {lecturersQuery.isFetching && (
          <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs sm:text-sm">
            <thead className="border-line bg-surface-2 text-fg-muted border-b text-xs font-medium">
              <tr>
                <th className="w-12 px-4 py-3.5 text-center">STT</th>
                <th
                  scope="col"
                  onClick={() => handleSort('code')}
                  className="hover:bg-surface-3 group cursor-pointer px-4 py-3.5 select-none"
                >
                  Mã Giảng Viên {renderSortIcon('code')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('name')}
                  className="hover:bg-surface-3 group cursor-pointer px-4 py-3.5 select-none"
                >
                  Họ và Tên {renderSortIcon('name')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('email')}
                  className="hover:bg-surface-3 group cursor-pointer px-4 py-3.5 select-none"
                >
                  Email {renderSortIcon('email')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('faculty')}
                  className="hover:bg-surface-3 group cursor-pointer px-4 py-3.5 text-center select-none"
                >
                  Khoa {renderSortIcon('faculty')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('major')}
                  className="hover:bg-surface-3 group cursor-pointer px-4 py-3.5 text-center select-none"
                >
                  Ngành {renderSortIcon('major')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('role')}
                  className="hover:bg-surface-3 group cursor-pointer px-4 py-3.5 select-none"
                >
                  Vai trò hệ thống {renderSortIcon('role')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('status')}
                  className="hover:bg-surface-3 group cursor-pointer px-4 py-3.5 text-center select-none"
                >
                  Trạng thái {renderSortIcon('status')}
                </th>
                {isSystemAdmin && <th className="w-24 px-4 py-3.5 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-line divide-y">
              {lecturersQuery.isLoading ? (
                <TableRowsSkeleton columns={isSystemAdmin ? 9 : 8} rows={6} />
              ) : sortedLecturers.length === 0 ? (
                <tr>
                  <td
                    colSpan={isSystemAdmin ? 9 : 8}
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
                    <td className="text-fg px-4 py-3.5 font-semibold">{lec.name}</td>
                    <td className="text-fg-muted px-4 py-3.5">{lec.email || '-'}</td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="bg-surface-2 text-fg inline-flex items-center rounded px-2 py-0.5 text-xs font-medium">
                        {lec.facultyCodes && lec.facultyCodes.length > 0
                          ? lec.facultyCodes.join(', ')
                          : '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="bg-surface-2 text-fg inline-flex items-center rounded px-2 py-0.5 text-xs font-medium">
                        {lec.majorCodes && lec.majorCodes.length > 0
                          ? lec.majorCodes.join(', ')
                          : '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="bg-accent-soft text-accent inline-flex max-w-56 items-center rounded-full px-2.5 py-1 text-xs font-semibold">
                        <span className="truncate">{getRoleLabel(lec.role)}</span>
                      </span>
                    </td>
                    {isSystemAdmin && (
                      <td className="px-4 py-3.5 text-right">
                        {lec.role !== 'SYSTEM_ADMINISTRATOR' && (
                          <button
                            type="button"
                            onClick={() => setRoleEditingLecturer(lec)}
                            className="text-accent hover:bg-accent-soft focus-visible:ring-accent/40 inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2"
                            aria-label={`Đổi vai trò hệ thống của ${lec.name}`}
                          >
                            <Settings2 className="size-3.5" aria-hidden="true" />
                            Phân quyền
                          </button>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          lec.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                        }`}
                      >
                        {lec.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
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
        <LecturerRoleDialog
          key={roleEditingLecturer.id}
          lecturer={roleEditingLecturer}
          onClose={() => setRoleEditingLecturer(null)}
        />
      )}
    </div>
  );
}
