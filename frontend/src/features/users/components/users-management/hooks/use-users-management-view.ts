'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { rolesQueryOptions } from '@/features/roles/hooks/roles.queries';
import { resetUserPassword, updateUser } from '@/features/users/api/users.api';
import {
  userCreationOptionsQueryOptions,
  usersQueryKeys,
  usersQueryOptions,
} from '@/features/users/hooks/users.queries';
import {
  isFacultyLevelRole,
  isUniversityLevelRole,
  ROLE_LABELS,
} from '@/features/users/lib/profile-role-meta';
import type { User } from '@/features/users/types/users.types';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

import { ORDERED_ROLES, type UserSortField, type UserStatusTab } from '../lib/users-view-constants';

export interface UserStatusConfirmTarget {
  nextStatus: 'ACTIVE' | 'DISABLED';
  user: User;
}

export function useUsersManagementView() {
  const queryClient = useQueryClient();
  const { user, canRead, canCreate, canUpdate, isSystemAdmin } = useRbac();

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

  const searchParams = useSearchParams();
  const rawStatus = searchParams.get('status') as UserStatusTab | null;
  const [search, setSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState<RoleCode | 'ALL'>(defaultRole);
  const [selectedFaculty, setSelectedFaculty] = useState<string>(defaultFaculty);
  const [selectedMajor, setSelectedMajor] = useState<string>(defaultMajor);
  const [selectedStatus, setSelectedStatus] = useState<UserStatusTab>(
    rawStatus && ['ALL', 'ACTIVE', 'DISABLED'].includes(rawStatus) ? rawStatus : 'ALL',
  );

  useEffect(() => {
    syncWorkspaceQueryParam('status', selectedStatus, 'ALL');
  }, [selectedStatus]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [sortField, setSortField] = useState<UserSortField>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_users', 'list');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [viewingEffectiveUser, setViewingEffectiveUser] = useState<User | null>(null);
  const [permissionOverridesUser, setPermissionOverridesUser] = useState<User | null>(null);
  const [statusConfirmTarget, setStatusConfirmTarget] = useState<UserStatusConfirmTarget | null>(
    null,
  );
  const [resetPasswordTarget, setResetPasswordTarget] = useState<User | null>(null);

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

  const facultyNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const faculty of availableFaculties) {
      map.set(faculty.code, faculty.name);
    }
    for (const faculty of options?.faculties ?? []) {
      if (!map.has(faculty.code)) {
        map.set(faculty.code, faculty.name);
      }
    }
    return map;
  }, [availableFaculties, options?.faculties]);

  const majorNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const major of options?.majors ?? []) {
      map.set(major.code, major.name);
    }
    for (const major of availableMajors) {
      if (!map.has(major.code)) {
        map.set(major.code, major.name);
      }
    }
    return map;
  }, [availableMajors, options?.majors]);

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

  const majorLockFallbackLabel = isUniversityLevelRole(currentRole) ? 'Toàn trường' : 'Toàn khoa';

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

  const canModifyUser = (target: User) =>
    canUpdateUser && (isSystemAdmin || target.role !== 'SYSTEM_ADMINISTRATOR');

  useEffect(() => {
    void getCurrentUser(true);
  }, []);

  const statusMutation = useMutation({
    mutationFn: ({ nextStatus, userId }: { nextStatus: 'ACTIVE' | 'DISABLED'; userId: string }) =>
      updateUser(userId, { status: nextStatus }),
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cập nhật trạng thái tài khoản.' });
    },
    onSuccess: (_, variables) => {
      notification.success(
        variables.nextStatus === 'DISABLED'
          ? 'Đã khóa tài khoản thành công. Email thông báo đã được gửi.'
          : 'Đã mở khóa tài khoản thành công. Email thông báo đã được gửi.',
      );
      setStatusConfirmTarget(null);
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (userId: string) => resetUserPassword(userId),
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cấp lại mật khẩu.' });
    },
    onSuccess: (data) => {
      notification.success(
        data.message ||
          'Đã cấp lại mật khẩu thành công. Thông tin mật khẩu mới đã được gửi về email của người dùng.',
      );
      setResetPasswordTarget(null);
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
    },
  });

  const items = useMemo(() => usersQuery.data?.items ?? [], [usersQuery.data?.items]);
  const pagination = usersQuery.data?.pagination;
  const error = usersQuery.error ? getApiErrorMessage(usersQuery.error) : null;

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

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleSelectFaculty = (nextFaculty: string) => {
    setSelectedFaculty(nextFaculty);
    const nextMajors = (options?.majors ?? []).filter((m) => m.facultyCode === nextFaculty);
    if (nextFaculty === 'ALL') {
      setSelectedMajor('ALL');
    } else if (nextMajors.length > 0) {
      setSelectedMajor(nextMajors[0].code);
    }
    setPage(1);
  };

  const handleSelectMajor = (nextMajor: string) => {
    setSelectedMajor(nextMajor);
    setPage(1);
  };

  const handleSelectRole = (nextRole: RoleCode | 'ALL') => {
    setSelectedRole(nextRole);
    setPage(1);
  };

  const handleSelectStatus = (nextStatus: UserStatusTab) => {
    setSelectedStatus(nextStatus);
    setPage(1);
  };

  const handlePageSizeChange = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  return {
    allowedRoles,
    availableFaculties,
    availableMajors,
    canCreateUser,
    canModifyUser,
    canReadRole,
    canReadUsers,
    canUpdateUser,
    currentFaculty,
    currentMajor,
    currentUserId: user?.id ?? null,
    editingUser,
    error,
    facultyNameMap,
    facultySelectTitle,
    handlePageSizeChange,
    handleResetFilters,
    handleSearchChange,
    handleSelectFaculty,
    handleSelectMajor,
    handleSelectRole,
    handleSelectStatus,
    handleSort,
    isAllScopeUser,
    isCreateOpen,
    isFacultyNotApplicable,
    isFacultySelectDisabled,
    isFetching: usersQuery.isFetching,
    isFilterActive,
    isLoading: usersQuery.isLoading,
    isMajorNotApplicable,
    isMajorSelectDisabled,
    items,
    limit,
    majorLockFallbackLabel,
    majorNameMap,
    majorSelectTitle,
    page,
    pagination,
    permissionOverridesUser,
    resetPasswordMutation,
    resetPasswordTarget,
    roleLabelMap,
    rolesList,
    search,
    selectedRole,
    selectedStatus,
    setEditingUser,
    setIsCreateOpen,
    setPage,
    setPermissionOverridesUser,
    setResetPasswordTarget,
    setStatusConfirmTarget,
    setViewMode,
    setViewingEffectiveUser,
    sortDirection,
    sortField,
    sortedItems,
    statusConfirmTarget,
    statusMutation,
    usersQuery,
    viewMode,
    viewingEffectiveUser,
  };
}

export type UsersManagementViewModel = ReturnType<typeof useUsersManagementView>;
