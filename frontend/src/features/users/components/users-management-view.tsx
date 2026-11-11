'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  Building2,
  ChevronDown,
  ChevronUp,
  Edit2,
  GraduationCap,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { rolesQueryOptions } from '@/features/roles/hooks/roles.queries';

import { userCreationOptionsQueryOptions, usersQueryOptions } from '../hooks/users.queries';
import { ROLE_LABELS } from '../lib/profile-role-meta';
import type { User, UserStatus } from '../types/users.types';
import { CreateUserDialog } from './create-user-dialog';
import { EditUserDialog } from './edit-user-dialog';
import { EffectivePermissionsDialog } from './effective-permissions-dialog';

const ROLE_BADGE_CONFIG: Record<string, { badgeStyle: string; dotStyle: string }> = {
  STUDENT: {
    badgeStyle: 'bg-slate-100 text-slate-700 border-slate-200',
    dotStyle: 'bg-slate-500',
  },
  MAJOR_HEAD: {
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dotStyle: 'bg-emerald-500',
  },
  KSTN_PROGRAM_COORDINATOR: {
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dotStyle: 'bg-emerald-500',
  },
  FACULTY_ADMINISTRATOR: {
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200/80',
    dotStyle: 'bg-blue-500',
  },
  FACULTY_LEADERSHIP_REPRESENTATIVE: {
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200/80',
    dotStyle: 'bg-blue-500',
  },
  ACADEMIC_AFFAIRS_REPRESENTATIVE: {
    badgeStyle: 'bg-purple-50 text-purple-700 border-purple-200/80',
    dotStyle: 'bg-purple-500',
  },
  SCHOOL_LEADERSHIP: {
    badgeStyle: 'bg-purple-50 text-purple-700 border-purple-200/80',
    dotStyle: 'bg-purple-500',
  },
  SYSTEM_ADMINISTRATOR: {
    badgeStyle: 'bg-rose-50 text-rose-700 border-rose-200/80',
    dotStyle: 'bg-rose-500',
  },
};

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

export const isUniversityLevelRole = (role: RoleCode) =>
  role === 'SYSTEM_ADMINISTRATOR' ||
  role === 'SCHOOL_LEADERSHIP' ||
  role === 'ACADEMIC_AFFAIRS_REPRESENTATIVE';

export const isFacultyLevelRole = (role: RoleCode) =>
  role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE';

export function UsersManagementView() {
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

  const [search, setSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState<RoleCode | 'ALL'>(defaultRole);
  const [selectedFaculty, setSelectedFaculty] = useState<string>(defaultFaculty);
  const [selectedMajor, setSelectedMajor] = useState<string>(defaultMajor);
  const [selectedStatus, setSelectedStatus] = useState<UserStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [viewingEffectiveUser, setViewingEffectiveUser] = useState<User | null>(null);

  const optionsQuery = useQuery(userCreationOptionsQueryOptions());
  const options = optionsQuery.data;

  const rolesQuery = useQuery(rolesQueryOptions());
  const rolesList = rolesQuery.data ?? [];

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

  type UserSortField = 'code' | 'name' | 'role' | 'status';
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

  const renderSortIcon = (field: UserSortField) => {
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
  }, [items, sortField, sortDirection]);

  if (!canReadUsers) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-5">
          {/* Page Header */}
          <PageHeader
            icon={Users}
            title="Quản lý tài khoản"
            subtitle="Quản lý người dùng, gán vai trò và phân quyền hoạt động trong hệ thống"
            actions={
              canCreateUser ? (
                <Button
                  onClick={() => setIsCreateOpen(true)}
                  title="Thêm tài khoản mới"
                  aria-label="Thêm tài khoản mới"
                  className="bg-accent hover:bg-accent-strong flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
                >
                  <Plus className="size-3.5" />
                  <span>Thêm tài khoản</span>
                </Button>
              ) : null
            }
          />

          {/* Filter Bar: Unified card layout */}
          <section className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
            {/* Status Pills & Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatus('ALL');
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    selectedStatus === 'ALL'
                      ? 'bg-accent text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>Tất cả</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatus('ACTIVE');
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    selectedStatus === 'ACTIVE'
                      ? 'bg-accent text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      selectedStatus === 'ACTIVE' ? 'bg-white' : 'bg-emerald-500'
                    }`}
                  />
                  <span>Đang hoạt động</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatus('DISABLED');
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    selectedStatus === 'DISABLED'
                      ? 'bg-accent text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      selectedStatus === 'DISABLED' ? 'bg-white' : 'bg-slate-400'
                    }`}
                  />
                  <span>Đã khóa</span>
                </button>
              </div>

              {isFilterActive && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-800"
                >
                  <RotateCcw className="size-3" />
                  <span>Đặt lại</span>
                </button>
              )}
            </div>

            {/* Search & Scoped Selects */}
            <div className="grid grid-cols-1 items-center gap-2.5 border-t border-slate-100 pt-2.5 sm:grid-cols-2 lg:grid-cols-12">
              {/* Search Input: spans 6 cols on desktop */}
              <div className="relative min-w-0 sm:col-span-2 lg:col-span-6">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm kiếm theo tên, mã định danh hoặc email..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-8 text-xs text-slate-800 transition-colors outline-none placeholder:text-slate-400 hover:border-slate-300"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setPage(1);
                    }}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              {/* Role Select: 2 cols */}
              <div className="relative min-w-0 sm:col-span-1 lg:col-span-2">
                <Shield className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                <select
                  value={selectedRole}
                  onChange={(e) => {
                    setSelectedRole(e.target.value as RoleCode | 'ALL');
                    setPage(1);
                  }}
                  className="focus:border-accent h-9 w-full cursor-pointer appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-8 text-xs font-medium text-slate-700 transition-colors outline-none hover:border-slate-300"
                >
                  <option value="ALL">Tất cả vai trò</option>
                  {allowedRoles.map((r) => (
                    <option key={r} value={r}>
                      {roleLabelMap[r] ?? ROLE_LABELS[r] ?? r}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
              </div>

              {/* Faculty Select: 2 cols */}
              <div className="relative min-w-0 sm:col-span-1 lg:col-span-2">
                <Building2
                  className={`pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 ${
                    isFacultySelectDisabled ? 'text-slate-300' : 'text-slate-400'
                  }`}
                />
                <select
                  disabled={isFacultySelectDisabled}
                  value={isFacultyNotApplicable ? '' : currentFaculty}
                  onChange={(e) => {
                    const nextFaculty = e.target.value;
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
                  className={`h-9 w-full appearance-none rounded-lg border border-slate-200 pr-8 pl-8 text-xs font-medium transition-colors outline-none ${
                    isFacultySelectDisabled
                      ? 'cursor-not-allowed bg-slate-100/80 text-slate-400'
                      : 'focus:border-accent cursor-pointer bg-white text-slate-700 hover:border-slate-300'
                  }`}
                  title={facultySelectTitle}
                >
                  {isFacultyNotApplicable ? (
                    <option value="">Toàn trường</option>
                  ) : (
                    <>
                      {isAllScopeUser && <option value="ALL">Tất cả khoa</option>}
                      {availableFaculties.map((f) => (
                        <option key={f.code} value={f.code}>
                          {f.name.startsWith('Khoa') ? f.name : `Khoa ${f.name}`}
                        </option>
                      ))}
                    </>
                  )}
                </select>
                <ChevronDown
                  className={`pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 ${
                    isFacultySelectDisabled ? 'text-slate-300' : 'text-slate-400'
                  }`}
                />
              </div>

              {/* Major Select: 2 cols */}
              <div className="relative min-w-0 sm:col-span-1 lg:col-span-2">
                <GraduationCap
                  className={`pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 ${
                    isMajorSelectDisabled ? 'text-slate-300' : 'text-slate-400'
                  }`}
                />
                <select
                  disabled={isMajorSelectDisabled}
                  value={isMajorNotApplicable ? '' : currentMajor}
                  onChange={(e) => {
                    setSelectedMajor(e.target.value);
                    setPage(1);
                  }}
                  className={`h-9 w-full appearance-none rounded-lg border border-slate-200 pr-8 pl-8 text-xs font-medium transition-colors outline-none ${
                    isMajorSelectDisabled
                      ? 'cursor-not-allowed bg-slate-100/80 text-slate-400'
                      : 'focus:border-accent cursor-pointer bg-white text-slate-700 hover:border-slate-300'
                  }`}
                  title={majorSelectTitle}
                >
                  {isMajorNotApplicable ? (
                    <option value="">
                      {isUniversityLevelRole(currentRole) ? 'Toàn trường' : 'Toàn khoa'}
                    </option>
                  ) : (
                    <>
                      {isAllScopeUser && <option value="ALL">Tất cả ngành</option>}
                      {availableMajors.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
                <ChevronDown
                  className={`pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 ${
                    isMajorSelectDisabled ? 'text-slate-300' : 'text-slate-400'
                  }`}
                />
              </div>
            </div>
          </section>

          {/* Table Card: Rounded 14px, fixed max-height (560px), sticky header */}
          <div className="relative overflow-hidden rounded-[14px] border border-[#E4E8EF] bg-white shadow-xs">
            <div className="max-h-[560px] overflow-auto">
              <table
                aria-busy={usersQuery.isFetching}
                className="w-full min-w-[860px] text-left text-sm"
              >
                <thead className="table-header-brand sticky top-0 z-10 border-b border-[#E4E8EF] bg-slate-50/95 text-[11px] font-bold tracking-wider whitespace-nowrap text-slate-500 uppercase backdrop-blur-xs">
                  <tr>
                    <th className="px-6 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('code')}
                        className="group inline-flex items-center gap-1 font-bold transition-colors hover:text-slate-800"
                      >
                        <span>Mã định danh</span>
                        {renderSortIcon('code')}
                      </button>
                    </th>
                    <th className="px-6 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('name')}
                        className="group inline-flex items-center gap-1 font-bold transition-colors hover:text-slate-800"
                      >
                        <span>Người dùng</span>
                        {renderSortIcon('name')}
                      </button>
                    </th>
                    <th className="px-6 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('role')}
                        className="group inline-flex items-center gap-1 font-bold transition-colors hover:text-slate-800"
                      >
                        <span>Vai trò</span>
                        {renderSortIcon('role')}
                      </button>
                    </th>
                    <th className="px-6 py-3.5 whitespace-nowrap">Phạm vi gán</th>
                    <th className="px-6 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('status')}
                        className="group inline-flex items-center gap-1 font-bold transition-colors hover:text-slate-800"
                      >
                        <span>Trạng thái</span>
                        {renderSortIcon('status')}
                      </button>
                    </th>
                    <th className="px-6 py-3.5 text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersQuery.isLoading && items.length === 0 ? (
                    <TableRowsSkeleton columns={6} rows={limit} />
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        <EmptyState
                          icon={<Users className="size-6" />}
                          title="Không tìm thấy tài khoản"
                          description="Thử thay đổi bộ lọc tìm kiếm hoặc tạo tài khoản mới."
                        />
                      </td>
                    </tr>
                  ) : (
                    sortedItems.map((item) => {
                      const matchedRole = rolesList.find((r) => r.code === item.role);
                      const roleConfig =
                        ROLE_BADGE_CONFIG[item.role] ??
                        (matchedRole?.scopeType === 'ALL'
                          ? {
                              badgeStyle: 'bg-purple-50 text-purple-700 border-purple-200/80',
                              dotStyle: 'bg-purple-500',
                            }
                          : matchedRole?.scopeType === 'FACULTY'
                            ? {
                                badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200/80',
                                dotStyle: 'bg-blue-500',
                              }
                            : matchedRole?.scopeType === 'MAJOR' ||
                                matchedRole?.scopeType === 'PROGRAM'
                              ? {
                                  badgeStyle:
                                    'bg-emerald-50 text-emerald-700 border-emerald-200/80',
                                  dotStyle: 'bg-emerald-500',
                                }
                              : {
                                  badgeStyle: 'bg-slate-100 text-slate-700 border-slate-200',
                                  dotStyle: 'bg-slate-400',
                                });

                      const scopes: string[] = [
                        ...(item.facultyCodes?.map((f) => `Khoa ${f}`) ?? []),
                        ...(item.majorCodes?.map((m) => `Ngành ${m}`) ?? []),
                        ...(item.programIds?.length ? [`${item.programIds.length} CT KSTN`] : []),
                      ];

                      return (
                        <tr key={item.id} className="bg-surface">
                          {/* Institutional Code */}
                          <td className="px-6 py-3.5 align-middle whitespace-nowrap">
                            <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                              {item.institutionalCode}
                            </span>
                          </td>

                          {/* User: Name (bold) + Email (subtle), 2 lines without avatar */}
                          <td className="px-6 py-3.5 align-middle whitespace-nowrap">
                            <div className="font-semibold text-slate-900">{item.name}</div>
                            <div className="text-xs text-slate-500">{item.email}</div>
                          </td>

                          {/* Role Pill */}
                          <td className="px-6 py-3.5 align-middle whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap shadow-2xs ${roleConfig.badgeStyle}`}
                            >
                              <span
                                className={`mr-1.5 size-1.5 shrink-0 rounded-full ${roleConfig.dotStyle}`}
                              />
                              {roleLabelMap[item.role] ?? ROLE_LABELS[item.role] ?? item.role}
                            </span>
                          </td>

                          {/* Assigned Scope: 1 main badge + "+N" badge with tooltip */}
                          <td className="px-6 py-3.5 align-middle">
                            {(() => {
                              if (scopes.length === 0) {
                                return (
                                  <span className="text-xs whitespace-nowrap text-slate-400 italic">
                                    Toàn trường
                                  </span>
                                );
                              }
                              if (scopes.length === 1) {
                                return (
                                  <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-slate-700">
                                    {scopes[0]}
                                  </span>
                                );
                              }
                              return (
                                <div className="flex items-center gap-1.5 whitespace-nowrap">
                                  <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                                    {scopes[0]}
                                  </span>
                                  <span
                                    className="inline-flex cursor-help items-center rounded-md border border-blue-200/80 bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700"
                                    title={scopes.join(', ')}
                                  >
                                    +{scopes.length - 1}
                                  </span>
                                </div>
                              );
                            })()}
                          </td>

                          {/* Status Pill with Dot */}
                          <td className="px-6 py-3.5 align-middle whitespace-nowrap">
                            {item.status === 'ACTIVE' ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-emerald-700">
                                <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                                Hoạt động
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-slate-600">
                                <span className="size-1.5 shrink-0 rounded-full bg-slate-400" />
                                Đã khóa
                              </span>
                            )}
                          </td>

                          {/* Action Column: ONLY 1 BUTTON "Sửa" or "Không có quyền" */}
                          <td className="px-6 py-3.5 text-right align-middle whitespace-nowrap">
                            {canUpdateUser ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setEditingUser(item)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                              >
                                <Edit2 className="size-3.5" />
                                <span>Sửa</span>
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-400">Không có quyền</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer: Rows per page (10, 20, 50) + Pagination */}
            <div className="flex flex-col gap-3 border-t border-[#E4E8EF] bg-slate-50/50 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <span>Hiển thị:</span>
                  <select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                    className="h-8 rounded-[9px] border border-[#E4E8EF] bg-white px-2.5 text-xs font-medium text-slate-700 outline-none hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                  >
                    <option value={10}>10 dòng / trang</option>
                    <option value={20}>20 dòng / trang</option>
                    <option value={50}>50 dòng / trang</option>
                  </select>
                </div>
                {pagination && (
                  <span>
                    Tổng{' '}
                    <strong className="font-semibold text-slate-800">{pagination.total}</strong> tài
                    khoản
                  </span>
                )}
              </div>

              {pagination && pagination.total > 0 && (
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasPreviousPage}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-8 rounded-[9px] border-[#E4E8EF] bg-white text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Trước
                  </Button>
                  <span className="px-2 text-xs font-semibold text-slate-700">
                    Trang {pagination.page} / {Math.max(1, pagination.totalPages)}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage((p) => p + 1)}
                    className="h-8 rounded-[9px] border-[#E4E8EF] bg-white text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Sau
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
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
