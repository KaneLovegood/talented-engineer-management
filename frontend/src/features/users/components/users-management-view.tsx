'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { rolesQueryOptions } from '@/features/roles/hooks/roles.queries';
import { cn } from '@/lib/utils';

import { userCreationOptionsQueryOptions, usersQueryOptions } from '../hooks/users.queries';
import { isFacultyLevelRole, isUniversityLevelRole, ROLE_LABELS } from '../lib/profile-role-meta';
import type { User } from '../types/users.types';
import { CreateUserDialog } from './create-user-dialog';
import { EditUserDialog } from './edit-user-dialog';
import { EffectivePermissionsDialog } from './effective-permissions-dialog';
import {
  UsersFilterBar,
  type UserSortField,
  UsersTable,
  type UserStatusTab,
} from './users-management/index';

const ORDERED_ROLES: RoleCode[] = [
  'SYSTEM_ADMINISTRATOR',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'FACULTY_ADMINISTRATOR',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'KSTN_PROGRAM_COORDINATOR',
  'MAJOR_HEAD',
  'STUDENT',
];

export { isFacultyLevelRole, isUniversityLevelRole };

export function UsersManagementView() {
  const { user, canRead, canCreate, canUpdate, isSystemAdmin } = useRbac();

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  const isAllScopeUser = isSystemAdmin || Boolean(user?.roleCodes?.some(isUniversityLevelRole));
  const isFacultyScopeUser = !isAllScopeUser && Boolean(user?.roleCodes?.some(isFacultyLevelRole));
  const isMajorScopeUser =
    !isAllScopeUser &&
    !isFacultyScopeUser &&
    Boolean(user?.roleCodes?.some((r) => r === 'MAJOR_HEAD' || r === 'KSTN_PROGRAM_COORDINATOR'));

  const allowedRoles = useMemo<RoleCode[]>(() => {
    if (isAllScopeUser) {
      return ORDERED_ROLES;
    }
    if (isFacultyScopeUser) {
      return ORDERED_ROLES.filter((r) => !isUniversityLevelRole(r));
    }
    if (isMajorScopeUser) {
      if (user?.roleCodes?.includes('MAJOR_HEAD')) {
        return ['STUDENT', 'KSTN_PROGRAM_COORDINATOR', 'MAJOR_HEAD'];
      }
      return ['STUDENT', 'KSTN_PROGRAM_COORDINATOR'];
    }
    return ['STUDENT'];
  }, [isAllScopeUser, isFacultyScopeUser, isMajorScopeUser, user?.roleCodes]);

  const defaultRole: RoleCode | 'ALL' = 'ALL';
  const defaultFaculty = isAllScopeUser ? 'ALL' : (user?.facultyCodes?.[0] ?? 'FIT');
  const defaultMajor = isAllScopeUser ? 'ALL' : (user?.majorCodes?.[0] ?? 'SE');

  const [search, setSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState<RoleCode | 'ALL'>(defaultRole);
  const [selectedFaculty, setSelectedFaculty] = useState<string>(defaultFaculty);
  const [selectedMajor, setSelectedMajor] = useState<string>(defaultMajor);
  const [selectedStatus, setSelectedStatus] = useState<UserStatusTab>('ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [viewingEffectiveUser, setViewingEffectiveUser] = useState<User | null>(null);

  const optionsQuery = useQuery(userCreationOptionsQueryOptions());
  const options = optionsQuery.data;

  const rolesQuery = useQuery(rolesQueryOptions());
  const rolesList = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);

  const roleLabelMap = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = { ...ROLE_LABELS };
    for (const r of rolesList) {
      if (r.code && r.name) {
        map[r.code] = r.name;
      }
    }
    return map;
  }, [rolesList]);

  const [hasInitializedScope, setHasInitializedScope] = useState(false);

  useEffect(() => {
    if (!user || hasInitializedScope) {
      return;
    }
    if (!isAllScopeUser) {
      if (user.facultyCodes?.[0]) {
        setSelectedFaculty(user.facultyCodes[0]);
      }
      if (user.majorCodes?.[0]) {
        setSelectedMajor(user.majorCodes[0]);
      }
    }
    setHasInitializedScope(true);
  }, [user, isAllScopeUser, hasInitializedScope]);

  const availableFaculties = useMemo(() => {
    const allFaculties = options?.faculties?.length
      ? options.faculties
      : [{ code: 'FIT', name: 'Công nghệ thông tin' }];

    if (!isAllScopeUser && user?.facultyCodes?.length) {
      const scoped = allFaculties.filter((f) => user.facultyCodes.includes(f.code));
      if (scoped.length > 0) {
        return scoped;
      }
      return user.facultyCodes.map((code) => ({
        code,
        name: code,
      }));
    }
    return allFaculties;
  }, [options?.faculties, isAllScopeUser, user?.facultyCodes]);

  const availableMajors = useMemo(() => {
    const allMajors = options?.majors ?? [
      { code: 'SE', facultyCode: 'FIT', name: 'Kỹ thuật Phần mềm' },
    ];
    let filtered =
      selectedFaculty === 'ALL'
        ? allMajors
        : allMajors.filter((m) => m.facultyCode === selectedFaculty);
    if (filtered.length === 0) {
      filtered = allMajors;
    }
    if (isMajorScopeUser && user?.majorCodes?.length) {
      const scoped = filtered.filter((m) => user.majorCodes.includes(m.code));
      if (scoped.length > 0) {
        return scoped;
      }
      return user.majorCodes.map((code) => ({
        code,
        facultyCode: selectedFaculty === 'ALL' ? '' : selectedFaculty,
        name: code,
      }));
    }
    return filtered;
  }, [options?.majors, selectedFaculty, isMajorScopeUser, user?.majorCodes]);

  const currentRole: RoleCode =
    selectedRole !== 'ALL' && allowedRoles.includes(selectedRole)
      ? selectedRole
      : (allowedRoles[0] ?? 'STUDENT');

  const currentFaculty =
    selectedFaculty === 'ALL'
      ? 'ALL'
      : availableFaculties.some((f) => f.code === selectedFaculty)
        ? selectedFaculty
        : (availableFaculties[0]?.code ?? selectedFaculty);

  const currentMajor =
    selectedMajor === 'ALL'
      ? 'ALL'
      : availableMajors.some((m) => m.code === selectedMajor)
        ? selectedMajor
        : (availableMajors[0]?.code ?? selectedMajor);

  const isFacultyNotApplicable = selectedRole !== 'ALL' && isUniversityLevelRole(currentRole);
  const isFacultyLocked =
    (isFacultyScopeUser || isMajorScopeUser) && availableFaculties.length <= 1;
  const isFacultySelectDisabled = isFacultyNotApplicable || isFacultyLocked;

  const isMajorNotApplicable =
    selectedRole !== 'ALL' &&
    (isUniversityLevelRole(currentRole) || isFacultyLevelRole(currentRole));
  const isMajorLocked = isMajorScopeUser && availableMajors.length <= 1;
  const isMajorSelectDisabled = isMajorNotApplicable || isMajorLocked;

  const effectiveFacultyCode =
    currentFaculty === 'ALL' || isFacultyNotApplicable ? undefined : currentFaculty;
  const effectiveMajorCode =
    currentMajor === 'ALL' || isMajorNotApplicable ? undefined : currentMajor;

  const facultySelectTitle = useMemo(() => {
    if (!isFacultySelectDisabled) {
      return undefined;
    }
    if (isFacultyNotApplicable) {
      return 'Vai trò áp dụng toàn trường, không phân theo Khoa';
    }
    return 'Phạm vi tài khoản được cố định theo Khoa của bạn';
  }, [isFacultySelectDisabled, isFacultyNotApplicable]);

  const majorSelectTitle = useMemo(() => {
    if (!isMajorSelectDisabled) {
      return undefined;
    }
    if (isUniversityLevelRole(currentRole)) {
      return 'Vai trò áp dụng toàn trường, không phân theo Ngành';
    }
    if (isFacultyLevelRole(currentRole)) {
      return 'Vai trò cấp Khoa quản lý toàn bộ các ngành trong khoa';
    }
    return 'Phạm vi tài khoản được cố định theo Chuyên ngành của bạn';
  }, [isMajorSelectDisabled, currentRole]);

  const usersQuery = useQuery(
    usersQueryOptions({
      facultyCode: effectiveFacultyCode,
      limit,
      majorCode: effectiveMajorCode,
      page,
      role: selectedRole === 'ALL' ? undefined : currentRole,
      search: search.trim() || undefined,
      status: selectedStatus === 'ALL' ? undefined : selectedStatus,
    }),
  );

  const canReadUsers = canRead('USER');
  const canCreateUser = canCreate('USER');
  const canUpdateUser = canUpdate('USER');
  const canReadRole = canRead('ROLE');

  useEffect(() => {
    void getCurrentUser(true);
  }, []);

  const { items = [], pagination } = usersQuery.data ?? {};

  const isFilterActive =
    Boolean(search.trim()) ||
    selectedStatus !== 'ALL' ||
    selectedRole !== defaultRole ||
    (isAllScopeUser && selectedFaculty !== defaultFaculty) ||
    (isAllScopeUser && selectedMajor !== defaultMajor);

  const handleResetFilters = () => {
    setSearch('');
    setSelectedRole(defaultRole);
    setSelectedFaculty(defaultFaculty);
    setSelectedMajor(defaultMajor);
    setSelectedStatus('ALL');
    setPage(1);
  };

  const [sortField, setSortField] = useState<UserSortField>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (field: UserSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedItems = useMemo(() => {
    if (!items.length) {
      return [];
    }
    const list = [...items];
    list.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'code':
          comparison = (a.institutionalCode || '').localeCompare(b.institutionalCode || '', 'vi');
          break;
        case 'name':
          comparison = (a.name || '').localeCompare(b.name || '', 'vi');
          break;
        case 'role': {
          const labelA = roleLabelMap[a.role] || ROLE_LABELS[a.role] || a.role;
          const labelB = roleLabelMap[b.role] || ROLE_LABELS[b.role] || b.role;
          comparison = labelA.localeCompare(labelB, 'vi');
          break;
        }
        case 'status':
          comparison = (a.status || '').localeCompare(b.status || '', 'vi');
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [items, sortField, sortDirection, roleLabelMap]);

  if (!canReadUsers) {
    return <AccessDeniedView />;
  }

  const showPagination = Boolean(pagination && pagination.total > 0);

  return (
    <main
      className={cn(
        'bg-bg text-fg flex h-dvh max-h-dvh flex-col overflow-hidden pt-18 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)',
        showPagination ? 'pb-0' : 'pb-4 sm:pb-6 lg:pb-6',
      )}
    >
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">Tài khoản</h1>
        <div className="shrink-0">
          <UsersFilterBar
            allowedRoles={allowedRoles}
            availableFaculties={availableFaculties}
            availableMajors={availableMajors}
            canCreateUser={canCreateUser}
            currentFaculty={currentFaculty}
            currentMajor={currentMajor}
            facultySelectTitle={facultySelectTitle}
            isAllScopeUser={isAllScopeUser}
            isFacultyNotApplicable={isFacultyNotApplicable}
            isFacultySelectDisabled={isFacultySelectDisabled}
            isFilterActive={isFilterActive}
            isMajorNotApplicable={isMajorNotApplicable}
            isMajorSelectDisabled={isMajorSelectDisabled}
            majorLockFallbackLabel={
              isUniversityLevelRole(currentRole) ? 'Toàn trường' : 'Toàn khoa'
            }
            majorSelectTitle={majorSelectTitle}
            onOpenCreate={() => setIsCreateOpen(true)}
            onResetFilters={handleResetFilters}
            onSearchChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            onSelectFaculty={(nextFaculty) => {
              setSelectedFaculty(nextFaculty);
              const nextMajors = (options?.majors ?? []).filter(
                (m) => m.facultyCode === nextFaculty,
              );
              if (nextFaculty === 'ALL') {
                setSelectedMajor('ALL');
              } else if (nextMajors.length > 0) {
                setSelectedMajor(nextMajors[0].code);
              }
              setPage(1);
            }}
            onSelectMajor={(nextMajor) => {
              setSelectedMajor(nextMajor);
              setPage(1);
            }}
            onSelectRole={(nextRole) => {
              setSelectedRole(nextRole);
              setPage(1);
            }}
            onSelectStatus={(nextStatus) => {
              setSelectedStatus(nextStatus);
              setPage(1);
            }}
            roleLabelMap={roleLabelMap}
            search={search}
            selectedRole={selectedRole}
            selectedStatus={selectedStatus}
          />
        </div>

        <UsersTable
          canUpdateUser={canUpdateUser}
          isFetching={usersQuery.isFetching}
          isLoading={usersQuery.isLoading}
          itemsCount={items.length}
          limit={limit}
          onEditUser={setEditingUser}
          onSort={handleSort}
          roleLabelMap={roleLabelMap}
          rolesList={rolesList}
          sortDirection={sortDirection}
          sortField={sortField}
          sortedItems={sortedItems}
        />
      </div>

      {showPagination && pagination && (
        <PinnedPaginationFooter
          page={page}
          totalPages={Math.max(1, pagination.totalPages)}
          totalItems={pagination.total}
          hasPreviousPage={pagination.hasPreviousPage}
          hasNextPage={pagination.hasNextPage}
          onPageChange={setPage}
          pageSize={limit}
          pageSizeOptions={[10, 20, 50]}
          onPageSizeChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          disabled={usersQuery.isFetching}
          itemLabel="tài khoản"
        />
      )}

      <CreateUserDialog isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
      <EditUserDialog
        key={editingUser?.id ?? 'empty'}
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        user={editingUser}
        onViewPermissions={
          canReadRole
            ? (u) => {
                setViewingEffectiveUser(u);
              }
            : undefined
        }
      />
      <EffectivePermissionsDialog
        isOpen={Boolean(viewingEffectiveUser)}
        onClose={() => setViewingEffectiveUser(null)}
        user={viewingEffectiveUser}
      />
    </main>
  );
}
