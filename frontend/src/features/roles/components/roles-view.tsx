'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Edit2,
  Lock,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification, notifyApiError } from '@/lib/notification';
import { deleteRole } from '../api/roles.api';
import { rolesQueryKeys, rolesQueryOptions } from '../hooks/roles.queries';
import type { RoleItem } from '../types/roles.types';
import { CloneRoleDialog } from './clone-role-dialog';
import { CreateRoleDialog } from './create-role-dialog';
import { EditRoleDialog } from './edit-role-dialog';

export function RolesView() {
  const queryClient = useQueryClient();
  const { canRead, canCreate, canUpdate, canDelete } = useRbac();
  const canReadRoles = canRead('ROLE');
  const canCreateRole = canCreate('ROLE');
  const canUpdateRole = canUpdate('ROLE');
  const canDeleteRole = canDelete('ROLE');

  const { data: roles = [], isLoading, isError } = useQuery({
    ...rolesQueryOptions(),
    enabled: canReadRoles,
  });

  const [search, setSearch] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [cloningRole, setCloningRole] = useState<RoleItem | null>(null);
  const [deletingRole, setDeletingRole] = useState<RoleItem | null>(null);

  const filteredRoles = useMemo(() => {
    if (!search.trim()) return roles;
    const term = search.toLowerCase().trim();
    return roles.filter(
      (r) =>
        r.name.toLowerCase().includes(term) ||
        r.code.toLowerCase().includes(term) ||
        r.description.toLowerCase().includes(term),
    );
  }, [roles, search]);

  const deleteMutation = useMutation({
    mutationFn: (code: string) => deleteRole(code),
    onSuccess: (res) => {
      notification.success(res.message || 'Xóa vai trò thành công');
      void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.lists() });
      setDeletingRole(null);
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể xóa vai trò.' });
    },
  });

  if (!canReadRoles) {
    return <AccessDeniedView />;
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="grid size-10 place-items-center rounded-xl bg-[#002b6b]/10 text-[#002b6b]">
                  <Shield className="size-5" />
                </div>
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-[#002b6b] sm:text-2xl">
                    Quản lý vai trò
                  </h1>
                  <p className="text-sm text-slate-500">
                    Định nghĩa các vai trò hệ thống, gán quyền hạn và cấu hình ma trận truy cập dữ liệu
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link href="/dashboard/permissions">
                <Button variant="outline" className="gap-2 border-slate-300 hover:bg-slate-100">
                  <Lock className="size-4 text-blue-700" />
                  <span>Ma trận phân quyền</span>
                </Button>
              </Link>
              {canCreateRole ? (
                <Button
                  onClick={() => setIsCreateOpen(true)}
                  className="gap-2 bg-[#002b6b] hover:bg-[#1a428a] text-white shadow-sm"
                >
                  <Plus className="size-4" />
                  <span>Thêm vai trò</span>
                </Button>
              ) : null}
            </div>
          </div>

          {/* Search bar & Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm theo tên vai trò, mã code hoặc mô tả..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 shadow-sm"
              />
            </div>
            <div className="flex items-center justify-between sm:justify-end gap-3 px-4 py-2 bg-white rounded-xl border border-slate-200 text-xs text-slate-600 shadow-sm">
              <span>Tổng số: <strong className="text-slate-900 font-semibold">{roles.length}</strong> vai trò</span>
              <span className="text-slate-300">|</span>
              <span>Hệ thống: <strong className="text-blue-700 font-semibold">{roles.filter((r) => r.isSystem).length}</strong></span>
            </div>
          </div>

          {/* Roles Table */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {isLoading ? (
              <div className="p-6">
                <TableSkeleton rows={6} />
              </div>
            ) : isError ? (
              <div className="p-12 text-center">
                <ShieldAlert className="size-10 text-red-500 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-900">Không thể tải danh sách vai trò</p>
                <p className="text-xs text-slate-500 mt-1">Vui lòng kiểm tra lại kết nối máy chủ</p>
              </div>
            ) : filteredRoles.length === 0 ? (
              <div className="p-12 text-center">
                <Shield className="size-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-900">Không tìm thấy vai trò nào</p>
                <p className="text-xs text-slate-500 mt-1">Thử thay đổi từ khóa tìm kiếm</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-600">
                      <th className="py-3.5 px-4 sm:px-6">Vai trò</th>
                      <th className="py-3.5 px-4">Loại</th>
                      <th className="py-3.5 px-4 text-center">Số tài khoản</th>
                      <th className="py-3.5 px-4 text-center">Quyền hạn</th>
                      <th className="py-3.5 px-4">Trạng thái</th>
                      <th className="py-3.5 px-4 sm:px-6 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRoles.map((role) => (
                      <tr key={role.code} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-4 px-4 sm:px-6">
                          <div className="flex items-start gap-3">
                            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700 font-bold text-xs">
                              {role.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 leading-5">{role.name}</p>
                              <p className="font-mono text-xs text-slate-500 mt-0.5">{role.code}</p>
                              {role.description && (
                                <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                                  {role.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          {role.isSystem ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200/60">
                              <ShieldCheck className="size-3.5" />
                              Hệ thống
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200/60">
                              Tùy chỉnh
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium text-xs">
                            <Users className="size-3.5 text-slate-500" />
                            <span>{role.userCount}</span>
                          </div>
                        </td>

                        <td className="py-4 px-4 text-center whitespace-nowrap">
                          <Link
                            href={`/dashboard/permissions?role=${role.code}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium text-xs transition-colors"
                          >
                            <Lock className="size-3.5" />
                            <span>{role.permissionCount} quyền</span>
                          </Link>
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          {role.status === 'ACTIVE' ? (
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                              Hoạt động
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-slate-100 text-slate-500 border-slate-200">
                              Vô hiệu
                            </Badge>
                          )}
                        </td>

                        <td className="py-4 px-4 sm:px-6 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/dashboard/permissions?role=${role.code}`}
                              title="Cấu hình ma trận quyền"
                              className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 transition-colors"
                            >
                              <Lock className="size-4" />
                            </Link>

                            {canCreateRole && (
                              <button
                                type="button"
                                onClick={() => setCloningRole(role)}
                                title="Nhân bản vai trò"
                                className="p-1.5 rounded-lg text-purple-700 hover:bg-purple-50 transition-colors"
                              >
                                <Copy className="size-4" />
                              </button>
                            )}

                            {canUpdateRole && (
                              <button
                                type="button"
                                onClick={() => setEditingRole(role)}
                                title="Chỉnh sửa vai trò"
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                              >
                                <Edit2 className="size-4" />
                              </button>
                            )}

                            {canDeleteRole && !role.isSystem && (
                              <button
                                type="button"
                                onClick={() => setDeletingRole(role)}
                                title="Xóa vai trò"
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <CreateRoleDialog isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
      <EditRoleDialog
        isOpen={Boolean(editingRole)}
        onClose={() => setEditingRole(null)}
        role={editingRole}
      />
      <CloneRoleDialog
        isOpen={Boolean(cloningRole)}
        onClose={() => setCloningRole(null)}
        role={cloningRole}
      />

      {/* Delete confirmation dialog */}
      {deletingRole && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-red-600 mb-3">
              <div className="grid size-10 place-items-center rounded-xl bg-red-50">
                <Trash2 className="size-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Xóa vai trò</h3>
            </div>
            <p className="text-sm text-slate-600 mb-6">
              Bạn có chắc chắn muốn xóa vai trò <strong className="text-slate-900">{deletingRole.name}</strong> ({deletingRole.code})? Hành động này không thể hoàn tác.
            </p>
            <div className="flex items-center justify-end gap-3">
              <Button variant="outline" onClick={() => setDeletingRole(null)}>
                Hủy
              </Button>
              <Button
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deletingRole.code)}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {deleteMutation.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
