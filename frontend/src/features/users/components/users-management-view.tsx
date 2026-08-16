'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Filter,
  Plus,
  Power,
  Search,
  Shield,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ROLE_CODES, type RoleCode } from '@/features/auth/types/auth.types';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { updateUser } from '../api/users.api';
import {
  userCreationOptionsQueryOptions,
  usersQueryKeys,
  usersQueryOptions,
} from '../hooks/users.queries';
import type { User } from '../types/users.types';
import { CreateUserDialog } from './create-user-dialog';
import { EditUserDialog } from './edit-user-dialog';
import { notification, notifyApiError } from '@/lib/notification';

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

const ROLE_BADGE_STYLES: Record<RoleCode, string> = {
  STUDENT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MAJOR_HEAD: 'bg-blue-50 text-blue-700 border-blue-200',
  KSTN_PROGRAM_COORDINATOR: 'bg-purple-50 text-purple-700 border-purple-200',
  FACULTY_ADMINISTRATOR: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'bg-amber-50 text-amber-700 border-amber-200',
  SCHOOL_LEADERSHIP: 'bg-rose-50 text-rose-700 border-rose-200',
  SYSTEM_ADMINISTRATOR: 'bg-red-50 text-red-700 border-red-200',
};

export function UsersManagementView() {
  const { user: currentUser } = useAuthSession();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState<RoleCode | undefined>(undefined);
  const [selectedMajor, setSelectedMajor] = useState<string | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<'ACTIVE' | 'DISABLED' | undefined>(undefined);
  const [page, setPage] = useState(1);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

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

  const isSystemAdmin = currentUser?.roleCodes.includes('SYSTEM_ADMINISTRATOR');

  if (!isSystemAdmin) {
    return (
      <div className="mx-auto my-12 max-w-lg rounded-2xl border border-red-200 bg-red-50/50 p-8 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-xl bg-red-100 text-red-600">
          <Shield className="size-6" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-red-950">Không có quyền truy cập</h2>
        <p className="mt-2 text-sm text-red-700">
          Chức năng Quản lý tài khoản và phân quyền chỉ dành riêng cho Quản trị viên hệ thống.
        </p>
      </div>
    );
  }

  const { items = [], pagination } = usersQuery.data ?? {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="grid size-10 place-items-center rounded-xl bg-[#002b6b] text-white shadow-md shadow-[#002b6b]/20">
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
        </div>

        <Button
          onClick={() => setIsCreateOpen(true)}
          className="h-10 bg-[#002b6b] px-4 font-semibold text-white shadow-md hover:bg-[#1a428a]"
        >
          <Plus className="mr-2 size-4" />
          Tạo tài khoản mới
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e0e3e6] bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#728287]" />
          <input
            type="text"
            placeholder="Tìm kiếm theo tên, MSSV/MSG hoặc email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="h-10 w-full rounded-xl border border-[#c4c6d2] bg-white pr-4 pl-9 text-sm outline-none transition-colors focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-[#728287]">
            <Filter className="size-3.5" />
            <span>Lọc:</span>
          </div>

          <select
            value={selectedRole ?? ''}
            onChange={(e) => {
              setSelectedRole((e.target.value as RoleCode) || undefined);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#c4c6d2] bg-white px-3 text-xs outline-none focus:border-[#002b6b]"
          >
            <option value="">Tất cả vai trò</option>
            {ROLE_CODES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>

          <select
            value={selectedMajor ?? ''}
            onChange={(e) => {
              setSelectedMajor(e.target.value || undefined);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#c4c6d2] bg-white px-3 text-xs outline-none focus:border-[#002b6b]"
          >
            <option value="">Tất cả ngành</option>
            {options?.majors.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name} ({m.code})
              </option>
            ))}
          </select>

          <select
            value={selectedStatus ?? ''}
            onChange={(e) => {
              setSelectedStatus((e.target.value as 'ACTIVE' | 'DISABLED') || undefined);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#c4c6d2] bg-white px-3 text-xs outline-none focus:border-[#002b6b]"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="DISABLED">Vô hiệu hóa</option>
          </select>
        </div>
      </div>

      {/* Table & Content */}
      <div className="overflow-hidden rounded-2xl border border-[#e0e3e6] bg-white shadow-xs">
        {usersQuery.isLoading ? (
          <div className="space-y-4 p-6">
            <div className="h-8 w-1/4 animate-pulse rounded-lg bg-gray-200" />
            <div className="space-y-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="flex h-12 w-full animate-pulse items-center gap-4 rounded-lg bg-gray-100 px-4">
                  <div className="h-4 w-24 rounded-sm bg-gray-200" />
                  <div className="h-4 w-40 rounded-sm bg-gray-200" />
                  <div className="h-4 w-28 rounded-sm bg-gray-200" />
                  <div className="h-4 w-20 rounded-sm bg-gray-200" />
                </div>
              ))}
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-xl bg-gray-100 text-gray-400">
              <Users className="size-6" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-gray-900">Không tìm thấy tài khoản</h3>
            <p className="mt-1 text-xs text-gray-500">
              Thử thay đổi bộ lọc tìm kiếm hoặc tạo tài khoản mới.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#e0e3e6] bg-[#f7f9fc] text-xs font-bold tracking-wider text-[#42474e] uppercase">
                <tr>
                  <th className="px-6 py-4">Mã định danh</th>
                  <th className="px-6 py-4">Họ và tên & Email</th>
                  <th className="px-6 py-4">Vai trò</th>
                  <th className="px-6 py-4">Phạm vi gán</th>
                  <th className="px-6 py-4">Trạng thái</th>
                  <th className="px-6 py-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e0e3e6]">
                {items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-[#fbfcfe]">
                    <td className="px-6 py-4 font-mono font-medium text-[#002b6b]">
                      {item.institutionalCode}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-[#191c1e]">{item.name}</div>
                      <div className="text-xs text-[#728287]">{item.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${
                          ROLE_BADGE_STYLES[item.role] ?? 'border-gray-200 bg-gray-50 text-gray-700'
                        }`}
                      >
                        {ROLE_LABELS[item.role] ?? item.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {item.facultyCodes?.map((f) => (
                          <Badge key={f} variant="outline" className="text-[10px]">
                            Khoa {f}
                          </Badge>
                        ))}
                        {item.majorCodes?.map((m) => (
                          <Badge key={m} variant="secondary" className="text-[10px]">
                            Ngành {m}
                          </Badge>
                        ))}
                        {item.programCodes?.map((p) => (
                          <Badge key={p} className="bg-purple-100 text-[10px] text-purple-800">
                            {p}
                          </Badge>
                        ))}
                        {!item.facultyCodes?.length &&
                          !item.majorCodes?.length &&
                          !item.programCodes?.length && (
                            <span className="text-xs text-gray-400">Toàn trường / Mặc định</span>
                          )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {item.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                          <CheckCircle2 className="size-3.5" />
                          Hoạt động
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-500">
                          <XCircle className="size-3.5" />
                          Vô hiệu hóa
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingUser(item)}
                          className="h-8 px-2 text-[#002b6b] hover:bg-[#d9e2ff]/30"
                        >
                          <Edit2 className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            toggleStatusMutation.mutate({
                              id: item.id,
                              status: item.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
                            })
                          }
                          title={item.status === 'ACTIVE' ? 'Vô hiệu hóa' : 'Kích hoạt'}
                          className={`h-8 px-2 ${
                            item.status === 'ACTIVE'
                              ? 'text-red-600 hover:bg-red-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          <Power className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#e0e3e6] px-6 py-3">
            <div className="text-xs text-[#728287]">
              Hiển thị {items.length} trên tổng số {pagination.total} tài khoản
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 gap-1 text-xs"
              >
                <ChevronLeft className="size-3.5" /> Trước
              </Button>
              <span className="text-xs font-medium text-[#191c1e]">
                Trang {pagination.page} / {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 gap-1 text-xs"
              >
                Sau <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <CreateUserDialog isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
      <EditUserDialog
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        user={editingUser}
      />
    </div>
  );
}
