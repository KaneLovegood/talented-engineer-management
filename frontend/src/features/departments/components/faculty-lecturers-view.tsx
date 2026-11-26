'use client';

import { useQuery } from '@tanstack/react-query';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { rolesQueryOptions } from '@/features/roles/hooks/roles.queries';
import { CoordinatorAssignmentDialog } from '@/features/users/components/coordinator-assignment-dialog';
import { coordinatorsQueryOptions } from '@/features/users/hooks/users.queries';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';
import { cn } from '@/lib/utils';

import {
  facultiesQueryOptions,
  lecturersQueryOptions,
  majorsQueryOptions,
} from '../hooks/departments.queries';
import type { Lecturer } from '../types/departments.types';
import { AccountPermissionsDialog } from './account-permissions-dialog';
import { FacultyLecturersFilterBar } from './faculty-lecturers-filter-bar';
import { FacultyLecturersTable, type LecturerSortField } from './faculty-lecturers-table';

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

  const defaultFacultyCode =
    userFacultyCodes && userFacultyCodes.length > 0 ? userFacultyCodes[0] : 'ALL';

  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>(defaultFacultyCode);
  const [hasInitializedScope, setHasInitializedScope] = useState(false);

  useEffect(() => {
    if (hasInitializedScope) {
      return;
    }
    if (userFacultyCodes?.length) {
      if (selectedFacultyCode === 'ALL' || !isAllScope) {
        setSelectedFacultyCode(userFacultyCodes[0]);
      }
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

  const effectiveFacultyCode = useMemo(() => {
    if (selectedFacultyCode !== 'ALL') {
      return selectedFacultyCode;
    }
    if (isAllScope || availableFaculties.length > 1) {
      return undefined;
    }
    return userFacultyCodes?.[0] ?? faculties[0]?.code;
  }, [selectedFacultyCode, isAllScope, availableFaculties.length, userFacultyCodes, faculties]);

  const majorsQuery = useQuery(majorsQueryOptions(effectiveFacultyCode));
  const availableMajors = useMemo(() => {
    const majors = majorsQuery.data ?? [];
    if (isAllScope || isFacultyScope) {
      return majors;
    }
    return majors.filter((major) => userMajorCodes.includes(major.code));
  }, [isAllScope, isFacultyScope, majorsQuery.data, userMajorCodes]);

  const defaultMajorCode = !isAllScope && userMajorCodes.length === 1 ? userMajorCodes[0] : 'ALL';
  const [selectedMajorCode, setSelectedMajorCode] = useState<string>(defaultMajorCode);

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
        cmp = (a.facultyCodes || [])
          .join(', ')
          .localeCompare((b.facultyCodes || []).join(', '), 'vi');
      } else if (sortField === 'major') {
        cmp = (a.majorCodes || []).join(', ').localeCompare((b.majorCodes || []).join(', '), 'vi');
      } else if (sortField === 'role') {
        cmp = getRoleLabel(a.role).localeCompare(getRoleLabel(b.role), 'vi');
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [lecturers, sortField, sortDirection, getRoleLabel]);

  const isFilterActive =
    Boolean(search.trim()) ||
    (!isFacultyLocked && selectedFacultyCode !== 'ALL') ||
    (groupByMajor && availableMajors.length !== 1 && effectiveSelectedMajorCode !== 'ALL');

  const handleResetFilters = () => {
    setSearch('');
    if (!isFacultyLocked) {
      setSelectedFacultyCode('ALL');
    }
    setSelectedMajorCode(defaultMajorCode);
    setPage(1);
  };

  const showPagination = Boolean(pagination && pagination.total > 0);

  return (
    <>
      <div
        className={cn(
          'mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 sm:px-6 lg:px-8',
          !showPagination && 'pb-4 sm:pb-6 lg:pb-0',
        )}
      >
        <div className="shrink-0 space-y-3">
          <FacultyLecturersFilterBar
            availableFaculties={availableFaculties}
            availableMajors={availableMajors}
            effectiveSelectedMajorCode={effectiveSelectedMajorCode}
            groupByMajor={groupByMajor}
            isFacultyLocked={isFacultyLocked}
            isFilterActive={isFilterActive}
            onResetFilters={handleResetFilters}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            onSelectFaculty={(code) => {
              setSelectedFacultyCode(code);
              setSelectedMajorCode('ALL');
              setPage(1);
            }}
            onSelectMajor={(code) => {
              setSelectedMajorCode(code);
              setPage(1);
            }}
            search={search}
            selectedFacultyCode={selectedFacultyCode}
          />

          {!canUpdateAccountPermissions && (
            <p className="text-fg-muted text-sm">
              Bạn đang xem danh sách tài khoản. Quyền cập nhật tài khoản là điều kiện để phân công
              vai trò.
            </p>
          )}
        </div>

        <FacultyLecturersTable
          canUpdateAccountPermissions={canUpdateAccountPermissions}
          canUpdateCoordinator={canUpdateCoordinator}
          coordinatorsById={coordinatorsById}
          getRoleLabel={getRoleLabel}
          hasActionColumn={hasActionColumn}
          isFetching={lecturersQuery.isFetching}
          isLoading={lecturersQuery.isLoading}
          onAssignCoordinator={setAssigningCoordinator}
          onEditRole={setRoleEditingLecturer}
          onSort={handleSort}
          page={page}
          pageSize={pageSize}
          sortDirection={sortDirection}
          sortField={sortField}
          sortedLecturers={sortedLecturers}
        />
      </div>

      {showPagination && pagination && (
        <PinnedPaginationFooter
          page={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemLabel="cán bộ, giảng viên"
          pageSize={pageSize}
          pageSizeOptions={[5, 10]}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setPage(1);
          }}
          onPageChange={setPage}
          disabled={lecturersQuery.isFetching}
        />
      )}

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
    </>
  );
}
