'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Filter,
  GraduationCap,
  Lock,
  Plus,
  Power,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { ROLE_CODES, type RoleCode } from '@/features/auth/types/auth.types';
import { notification, notifyApiError } from '@/lib/notification';

import { updateUser } from '../api/users.api';
import {
  userCreationOptionsQueryOptions,
  usersQueryKeys,
  usersQueryOptions,
} from '../hooks/users.queries';
import type { User, UserStatus } from '../types/users.types';
import { CreateUserDialog } from './create-user-dialog';
import { EditUserDialog } from './edit-user-dialog';
import { EffectivePermissionsDialog } from './effective-permissions-dialog';

const ROLE_LABELS: Record<RoleCode, string> = {
  STUDENT: 'Sinh viên',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách KSTN',
  FACULTY_ADMINISTRATOR: 'Quản trị viên Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Ban Chủ nhiệm Khoa',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

const ROLE_BADGE_CONFIG: Record<RoleCode, { badgeStyle: string; dotStyle: string }> = {
  STUDENT: {
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dotStyle: 'bg-emerald-500',
  },
  MAJOR_HEAD: {
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200/80',
    dotStyle: 'bg-blue-500',
  },
  KSTN_PROGRAM_COORDINATOR: {
    badgeStyle: 'bg-purple-50 text-purple-700 border-purple-200/80',
    dotStyle: 'bg-purple-500',
  },
  FACULTY_ADMINISTRATOR: {
    badgeStyle: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    dotStyle: 'bg-indigo-500',
  },
  FACULTY_LEADERSHIP_REPRESENTATIVE: {
    badgeStyle: 'bg-cyan-50 text-cyan-700 border-cyan-200/80',
    dotStyle: 'bg-cyan-500',
  },
  ACADEMIC_AFFAIRS_REPRESENTATIVE: {
    badgeStyle: 'bg-amber-50 text-amber-800 border-amber-200/80',
    dotStyle: 'bg-amber-500',
  },
  SCHOOL_LEADERSHIP: {
    badgeStyle: 'bg-rose-50 text-rose-700 border-rose-200/80',
    dotStyle: 'bg-rose-500',
  },
  SYSTEM_ADMINISTRATOR: {
    badgeStyle: 'bg-red-50 text-red-700 border-red-200/80',
    dotStyle: 'bg-red-500',
  },
};

function getUserInitials(name: string): string {
  if (!name) {
    return 'U';
  }
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function UsersManagementView() {
  const { user: currentUser, isSystemAdmin, canRead, canCreate, canUpdate, canDelete } = useRbac();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState<RoleCode | undefined>(undefined);
  const [selectedMajor, setSelectedMajor] = useState<string | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<UserStatus | undefined>(undefined);
  const [page, setPage] = useState(1);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [viewingEffectiveUser, setViewingEffectiveUser] = useState<User | null>(null);

  const usersQuery = useQuery(
    usersQueryOptions({
      facultyCode: undefined,
      limit: 15,
      majorCode: selectedMajor,
      page,
      role: selectedRole,
      search: search.trim() || undefined,
      status: selectedStatus,
    }),
  );

  const optionsQuery = useQuery(userCreationOptionsQueryOptions());
  const options = optionsQuery.data;

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'DISABLED' }) =>
      updateUser(id, { status }),
    onSuccess: (_, variables) => {
      notification.success(
        variables.status === 'ACTIVE'
          ? 'Đã kích hoạt tài khoản thành công.'
          : 'Đã vô hiệu hóa tài khoản.',
      );
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cập nhật trạng thái tài khoản.' });
    },
  });

  const canReadUsers = canRead('USER');
  const canCreateUser = canCreate('USER');
  const canUpdateUser = canUpdate('USER');
  const canDeleteUser = canDelete('USER');
  const canReadRole = canRead('ROLE');
  const hasAnyRowAction = canUpdateUser || canDeleteUser || canReadRole;

  useEffect(() => {
    void getCurrentUser(true);
  }, []);

  const { items = [], pagination } = usersQuery.data ?? {};

  const hasActiveFilters = Boolean(
    search.trim() || selectedRole || selectedMajor || selectedStatus,
  );

  const resetFilters = () => {
    setSearch('');
    setSelectedRole(undefined);
    setSelectedMajor(undefined);
    setSelectedStatus(undefined);
    setPage(1);
  };

  if (!canReadUsers) {
    return <AccessDeniedView />;
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-6">
          {/* Page Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#002b6b] text-white shadow-md shadow-[#002b6b]/20">
                <Users className="size-5" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#191c1e]">
                  Quản lý tài khoản & Phân quyền
                </h1>
                <p className="text-xs text-[#728287]">
                  Tạo tài khoản mới, phân quyền vai trò và quản lý phạm vi toàn hệ thống KSTN
                </p>
              </div>
            </div>

            {canCreateUser ? (
              <Button
                onClick={() => setIsCreateOpen(true)}
                className="h-10 bg-[#002b6b] px-4 font-semibold text-white shadow-sm transition-all hover:bg-[#1a428a] hover:shadow-md active:scale-[0.98]"
              >
                <Plus className="mr-2 size-4" />
                Tạo tài khoản mới
              </Button>
            ) : null}
          </div>

          {/* Filter Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Search Input */}
              <div className="relative flex-1">
                <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm kiếm theo tên, MSSV/MSG hoặc email..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 pr-9 pl-9 text-sm text-slate-800 transition-all outline-none placeholder:text-slate-400 focus:border-[#002b6b] focus:bg-white focus:ring-3 focus:ring-[#002b6b]/10"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              {/* Select Filters Group */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="mr-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Filter className="size-3.5" />
                  <span>Bộ lọc:</span>
                </div>

                {/* Role Select */}
                <div className="relative">
                  <select
                    value={selectedRole ?? ''}
                    onChange={(e) => {
                      setSelectedRole((e.target.value as RoleCode) || undefined);
                      setPage(1);
                    }}
                    className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50/60 pr-8 pl-3 text-xs font-medium text-slate-700 transition-all outline-none hover:border-slate-300 hover:bg-white focus:border-[#002b6b] focus:bg-white focus:ring-3 focus:ring-[#002b6b]/10"
                  >
                    <option value="">Tất cả vai trò</option>
                    {ROLE_CODES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                </div>

                {/* Major Select */}
                <div className="relative">
                  <select
                    value={selectedMajor ?? ''}
                    onChange={(e) => {
                      setSelectedMajor(e.target.value || undefined);
                      setPage(1);
                    }}
                    className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50/60 pr-8 pl-3 text-xs font-medium text-slate-700 transition-all outline-none hover:border-slate-300 hover:bg-white focus:border-[#002b6b] focus:bg-white focus:ring-3 focus:ring-[#002b6b]/10"
                  >
                    <option value="">Tất cả ngành</option>
                    {options?.majors.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.name} ({m.code})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                </div>

                {/* Status Select */}
                <div className="relative">
                  <select
                    value={selectedStatus ?? ''}
                    onChange={(e) => {
                      setSelectedStatus((e.target.value as 'ACTIVE' | 'DISABLED') || undefined);
                      setPage(1);
                    }}
                    className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50/60 pr-8 pl-3 text-xs font-medium text-slate-700 transition-all outline-none hover:border-slate-300 hover:bg-white focus:border-[#002b6b] focus:bg-white focus:ring-3 focus:ring-[#002b6b]/10"
                  >
                    <option value="">Tất cả trạng thái</option>
                    <option value="ACTIVE">Hoạt động</option>
                    <option value="DISABLED">Vô hiệu hóa</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                </div>

                {/* Clear Filters Button */}
                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetFilters}
                    className="h-10 gap-1.5 rounded-xl px-3 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    title="Xóa bộ lọc"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Xóa lọc</span>
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Table & Data List */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            {usersQuery.isLoading ? (
              <TableSkeleton label="Đang tải danh sách tài khoản..." rows={6} />
            ) : items.length === 0 ? (
              <div className="p-12 text-center">
                <div className="mx-auto grid size-12 place-items-center rounded-xl bg-slate-100 text-slate-400">
                  <Users className="size-6" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-slate-900">Không tìm thấy tài khoản</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Thử thay đổi bộ lọc tìm kiếm hoặc tạo tài khoản mới.
                </p>
                {hasActiveFilters && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={resetFilters}
                    className="mt-4 h-8 gap-1.5 text-xs"
                  >
                    <RotateCcw className="size-3.5" /> Xóa bộ lọc
                  </Button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold tracking-wider whitespace-nowrap text-slate-500 uppercase">
                    <tr>
                      <th className="px-6 py-3.5 whitespace-nowrap">Mã định danh</th>
                      <th className="px-6 py-3.5 whitespace-nowrap">Người dùng</th>
                      <th className="px-6 py-3.5 whitespace-nowrap">Vai trò</th>
                      <th className="px-6 py-3.5 whitespace-nowrap">Phạm vi gán</th>
                      <th className="px-6 py-3.5 whitespace-nowrap">Trạng thái</th>
                      {hasAnyRowAction && (
                        <th className="px-6 py-3.5 text-right whitespace-nowrap">Thao tác</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => {
                      const roleConfig = ROLE_BADGE_CONFIG[item.role] ?? {
                        badgeStyle: 'bg-slate-100 text-slate-700 border-slate-200',
                        dotStyle: 'bg-slate-400',
                      };

                      return (
                        <tr
                          key={item.id}
                          className="transition-colors duration-150 hover:bg-slate-50/60"
                        >
                          {/* Institutional Code */}
                          <td className="px-6 py-4 align-middle whitespace-nowrap">
                            <span className="inline-flex items-center rounded-md border border-slate-200/70 bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-[#002b6b]">
                              {item.institutionalCode}
                            </span>
                          </td>

                          {/* User Avatar + Name & Email */}
                          <td className="px-6 py-4 align-middle whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#002b6b]/10 bg-gradient-to-br from-[#002b6b]/10 to-[#1a428a]/20 text-xs font-bold text-[#002b6b] shadow-2xs">
                                {getUserInitials(item.name)}
                              </div>
                              <div>
                                <div className="font-semibold text-slate-900 transition-colors group-hover:text-[#002b6b]">
                                  {item.name}
                                </div>
                                <div className="text-xs font-normal text-slate-500">
                                  {item.email}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Role Badge */}
                          <td className="px-6 py-4 align-middle whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap shadow-2xs ${roleConfig.badgeStyle}`}
                            >
                              <span
                                className={`mr-1.5 size-1.5 shrink-0 rounded-full ${roleConfig.dotStyle}`}
                              />
                              {ROLE_LABELS[item.role] ?? item.role}
                            </span>
                          </td>

                          {/* Assigned Scope Badges */}
                          <td className="px-6 py-4 align-middle">
                            <div className="flex flex-wrap gap-1.5">
                              {item.facultyCodes?.map((f) => (
                                <span
                                  key={f}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-slate-700"
                                >
                                  <Building2 className="size-3 shrink-0 text-slate-400" />
                                  <span>Khoa {f}</span>
                                </span>
                              ))}
                              {item.majorCodes?.map((m) => (
                                <span
                                  key={m}
                                  className="inline-flex items-center gap-1 rounded-md border border-blue-200/80 bg-blue-50/70 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-blue-800"
                                >
                                  <GraduationCap className="size-3 shrink-0 text-blue-600" />
                                  <span>Ngành {m}</span>
                                </span>
                              ))}
                              {!!item.programIds?.length && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-purple-200/60 bg-purple-50 px-2 py-0.5 text-[11px] font-medium text-purple-700">
                                  <GraduationCap className="size-3 text-purple-500" />
                                  {item.programIds.length} chương trình
                                </span>
                              )}
                              {!item.facultyCodes?.length &&
                                !item.majorCodes?.length &&
                                !item.programIds?.length && (
                                  <span className="text-xs whitespace-nowrap text-slate-400 italic">
                                    Toàn trường / Mặc định
                                  </span>
                                )}
                            </div>
                          </td>

                          {/* Status */}
                          <td className="px-6 py-4 align-middle whitespace-nowrap">
                            {item.status === 'ACTIVE' ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-emerald-700">
                                <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                                Hoạt động
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-slate-600">
                                <span className="size-1.5 shrink-0 rounded-full bg-slate-400" />
                                Vô hiệu hóa
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          {hasAnyRowAction && (
                            <td className="px-6 py-4 text-right align-middle whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {canReadRole && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setViewingEffectiveUser(item)}
                                    title="Xem quyền hiệu lực (Effective Permissions)"
                                    className="size-8 rounded-lg p-0 text-blue-700 transition-colors hover:bg-blue-50"
                                  >
                                    <Lock className="size-4" />
                                  </Button>
                                )}
                                {canUpdateUser && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingUser(item)}
                                    title="Chỉnh sửa tài khoản"
                                    className="size-8 rounded-lg p-0 text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#002b6b]"
                                  >
                                    <Edit2 className="size-4" />
                                  </Button>
                                )}
                                {canDeleteUser && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      toggleStatusMutation.mutate({
                                        id: item.id,
                                        status: item.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
                                      })
                                    }
                                    title={
                                      item.status === 'ACTIVE'
                                        ? 'Vô hiệu hóa tài khoản'
                                        : 'Kích hoạt tài khoản'
                                    }
                                    className={`size-8 rounded-lg p-0 transition-colors ${
                                      item.status === 'ACTIVE'
                                        ? 'text-rose-600 hover:bg-rose-50'
                                        : 'text-emerald-600 hover:bg-emerald-50'
                                    }`}
                                  >
                                    <Power className="size-4" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Footer */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-6 py-3.5 sm:flex-row">
                <div className="text-xs text-slate-500">
                  Hiển thị <span className="font-medium text-slate-700">{items.length}</span> trên
                  tổng số <span className="font-medium text-slate-700">{pagination.total}</span> tài
                  khoản
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasPreviousPage}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-8 gap-1 rounded-lg border-slate-200 text-xs hover:bg-white"
                  >
                    <ChevronLeft className="size-3.5" /> Trước
                  </Button>
                  <span className="text-xs font-semibold text-slate-700">
                    Trang {pagination.page} / {pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage((p) => p + 1)}
                    className="h-8 gap-1 rounded-lg border-slate-200 text-xs hover:bg-white"
                  >
                    Sau <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <CreateUserDialog isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
      <EditUserDialog
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        user={editingUser}
      />
      <EffectivePermissionsDialog
        isOpen={Boolean(viewingEffectiveUser)}
        onClose={() => setViewingEffectiveUser(null)}
        user={viewingEffectiveUser}
      />
    </main>
  );
}
