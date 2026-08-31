'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookOpen,
  CheckSquare,
  Edit2,
  Filter,
  LoaderCircle,
  Mail,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification, notifyApiError } from '@/lib/notification';
import { revokeCoordinatorDelegation } from '../api/users.api';
import { coordinatorsQueryOptions, usersQueryKeys } from '../hooks/users.queries';
import type { CoordinatorDelegation } from '../types/users.types';
import { AddCoordinatorDialog } from './add-coordinator-dialog';
import { CoordinatorAssignmentDialog } from './coordinator-assignment-dialog';

export function CoordinatorDelegationView() {
  const queryClient = useQueryClient();
  const { isSystemAdmin, canCreate, canUpdate, canDelete, canRead } = useRbac();
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [assigningCoordinator, setAssigningCoordinator] = useState<CoordinatorDelegation | null>(
    null,
  );
  const [revokingCoordinator, setRevokingCoordinator] = useState<CoordinatorDelegation | null>(
    null,
  );

  const canReadCoordinator = canRead('COORDINATOR');
  const canCreateCoordinator = canCreate('COORDINATOR');
  const canUpdateCoordinator = canUpdate('COORDINATOR');
  const canDeleteCoordinator = canDelete('COORDINATOR');

  const coordinatorsQuery = useQuery({
    ...coordinatorsQueryOptions(),
    enabled: canReadCoordinator,
  });
  const coordinators = coordinatorsQuery.data ?? [];

  const revokeMutation = useMutation({
    mutationFn: (coordinatorId: string) => revokeCoordinatorDelegation(coordinatorId),
    onSuccess: (data) => {
      notification.success(data?.message || 'Đã hủy phân công người phụ trách thành công.');
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      setRevokingCoordinator(null);
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể hủy phân công người phụ trách.' });
    },
  });

  const filteredCoordinators = useMemo(() => {
    return coordinators.filter((c) => {
      const matchSearch =
        !search.trim() ||
        c.name.toLowerCase().includes(search.toLowerCase().trim()) ||
        c.institutionalCode.toLowerCase().includes(search.toLowerCase().trim()) ||
        c.email.toLowerCase().includes(search.toLowerCase().trim());

      const matchStatus =
        selectedStatus === 'ALL' ||
        (selectedStatus === 'ACTIVE' && c.status === 'ACTIVE') ||
        (selectedStatus === 'BUSY' && c.status === 'BUSY') ||
        (selectedStatus === 'DISABLED' && (c.status === 'DISABLED' || c.status !== 'ACTIVE'));

      return matchSearch && matchStatus;
    });
  }, [coordinators, search, selectedStatus]);

  const hasActiveFilters = Boolean(search.trim() || selectedStatus !== 'ALL');

  const resetFilters = () => {
    setSearch('');
    setSelectedStatus('ALL');
  };

  if (!canReadCoordinator) {
    return <AccessDeniedView />;
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-[#002b6b] text-white shadow-md shadow-[#002b6b]/20 shrink-0">
                <UserCheck className="size-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-[#191c1e]">
                    Quản lý Người phụ trách
                  </h1>
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#002b6b] border border-blue-200/60">
                    {coordinators.length} người dùng
                  </span>
                </div>
                <p className="text-xs text-[#728287] mt-0.5">
                  Xem danh sách người phụ trách trong ngành và phân quyền quản lý chương trình học & bộ tiêu chí
                </p>
              </div>
            </div>

            {/* Create / Add Coordinator Button */}
            {canCreateCoordinator && (
              <Button
                onClick={() => setIsAddOpen(true)}
                className="gap-2 rounded-xl bg-[#002b6b] px-4 text-xs font-semibold text-white shadow-md hover:bg-[#002050] transition-colors"
              >
                <UserPlus className="size-4" />
                <span>Thêm người phụ trách</span>
              </Button>
            )}
          </div>

          {/* Search & Filter Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Search Input */}
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm kiếm người phụ trách theo tên, mã định danh hoặc email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-9 text-sm text-slate-800 outline-none transition-all focus:border-[#002b6b] focus:bg-white focus:ring-3 focus:ring-[#002b6b]/10 placeholder:text-slate-400"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              {/* Status Filter & Reset */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mr-1">
                  <Filter className="size-3.5" />
                  <span>Bộ lọc:</span>
                </div>

                <div className="relative">
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50/60 pl-3 pr-8 text-xs font-medium text-slate-700 outline-none transition-all hover:border-slate-300 hover:bg-white focus:border-[#002b6b] focus:bg-white focus:ring-3 focus:ring-[#002b6b]/10"
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="ACTIVE">Hoạt động (Xanh)</option>
                    <option value="BUSY">Đang bận (Đỏ)</option>
                    <option value="DISABLED">Ngưng hoạt động (Xám)</option>
                  </select>
                </div>

                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetFilters}
                    className="h-10 gap-1.5 rounded-xl px-3 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Đặt lại</span>
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Coordinator List / Table */}
          {coordinatorsQuery.isLoading ? (
            <TableSkeleton rows={6} />
          ) : filteredCoordinators.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
              <div className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-[#002b6b]">
                <Users className="size-6 text-[#002b6b]" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Không tìm thấy người phụ trách nào
              </h3>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                {hasActiveFilters
                  ? 'Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm để xem các kết quả khác.'
                  : 'Hiện tại chưa có người phụ trách nào được phân công trong ngành/khoa của bạn.'}
              </p>
              {hasActiveFilters ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                  className="mt-4 rounded-xl text-xs font-semibold"
                >
                  Xóa bộ lọc
                </Button>
              ) : canCreateCoordinator ? (
                <Button
                  onClick={() => setIsAddOpen(true)}
                  className="mt-4 gap-2 rounded-xl bg-[#002b6b] text-xs font-semibold text-white shadow-md hover:bg-[#002050]"
                >
                  <UserPlus className="size-4" />
                  <span>Phân công người phụ trách ngay</span>
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Mã định danh</th>
                      <th className="px-6 py-4">Người phụ trách</th>
                      <th className="px-6 py-4">Ngành trực thuộc</th>
                      <th className="px-6 py-4">Chương trình phụ trách</th>
                      <th className="px-6 py-4">Bộ tiêu chí ủy quyền</th>
                      {(canUpdateCoordinator || canDeleteCoordinator) && (
                        <th className="px-6 py-4 text-right">Thao tác</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-normal">
                    {filteredCoordinators.map((coordinator) => (
                      <tr
                        key={coordinator.id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        {/* Institutional Code */}
                        <td className="px-6 py-4 align-middle">
                          <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-[#002b6b]">
                            {coordinator.institutionalCode}
                          </span>
                        </td>

                        {/* Coordinator with Avatar */}
                        <td className="px-6 py-4 align-middle">
                          <div className="flex items-center gap-3">
                            <UserAvatar
                              name={coordinator.name}
                              status={coordinator.status}
                              size="md"
                              showStatus={true}
                            />
                            <div>
                              <div className="font-semibold text-slate-900">
                                {coordinator.name}
                              </div>
                              <div className="flex items-center gap-1 text-xs text-slate-500">
                                <Mail className="size-3 text-slate-400 shrink-0" />
                                <span>{coordinator.email}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Major Codes */}
                        <td className="px-6 py-4 align-middle">
                          <div className="flex flex-wrap gap-1">
                            {coordinator.majorCodes?.length ? (
                              coordinator.majorCodes.map((m) => (
                                <Badge
                                  key={m}
                                  variant="secondary"
                                  className="border border-slate-200 bg-slate-100 text-slate-700"
                                >
                                  Ngành {m}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs italic text-slate-400">
                                Chưa gán ngành
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Assigned Programs */}
                        <td className="px-6 py-4 align-middle">
                          <div className="flex flex-wrap gap-1.5 max-w-xs">
                            {coordinator.assignedPrograms.length ? (
                              coordinator.assignedPrograms.map((p) => (
                                <span
                                  key={p.code}
                                  className="inline-flex items-center gap-1 rounded-md border border-purple-200/60 bg-purple-50 px-2 py-1 text-xs font-medium text-purple-700"
                                >
                                  <BookOpen className="size-3 text-purple-500 shrink-0" />
                                  <span>{p.name}</span>
                                  <span className="font-mono text-[10px] text-purple-600">
                                    ({p.code})
                                  </span>
                                </span>
                              ))
                            ) : (
                              <span className="text-xs italic text-slate-400">
                                Chưa phân công chương trình
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Delegated Criteria Sets */}
                        <td className="px-6 py-4 align-middle">
                          <div className="flex flex-wrap gap-1.5 max-w-xs">
                            {coordinator.delegatedRuleSets.length ? (
                              coordinator.delegatedRuleSets.map((rs) => (
                                <span
                                  key={rs.id}
                                  className="inline-flex items-center gap-1 rounded-md border border-blue-200/80 bg-blue-50/70 px-2 py-1 text-xs font-medium text-[#002b6b]"
                                >
                                  <CheckSquare className="size-3 text-[#002b6b] shrink-0" />
                                  <span>{rs.name}</span>
                                </span>
                              ))
                            ) : (
                              <span className="text-xs italic text-slate-400">
                                Chưa ủy quyền tiêu chí riêng
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Actions (Update & Delete) */}
                        {(canUpdateCoordinator || canDeleteCoordinator) && (
                          <td className="px-6 py-4 align-middle text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {canUpdateCoordinator && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setAssigningCoordinator(coordinator)}
                                  title="Chỉnh sửa phân công chương trình & tiêu chí"
                                  className="size-8 p-0 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#002b6b] transition-colors"
                                >
                                  <Edit2 className="size-4" />
                                </Button>
                              )}
                              {canDeleteCoordinator && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setRevokingCoordinator(coordinator)}
                                  title="Hủy phân công người phụ trách"
                                  className="size-8 p-0 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile View (Card List) */}
              <div className="divide-y divide-slate-100 md:hidden">
                {filteredCoordinators.map((coordinator) => (
                  <div key={coordinator.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          name={coordinator.name}
                          status={coordinator.status}
                          size="md"
                          showStatus={true}
                        />
                        <div>
                          <div className="font-semibold text-slate-900">
                            {coordinator.name}
                          </div>
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <Mail className="size-3 text-slate-400 shrink-0" />
                            <span>{coordinator.email}</span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#002b6b]">
                              {coordinator.institutionalCode}
                            </span>
                            {coordinator.majorCodes?.map((m) => (
                              <Badge key={m} variant="secondary" className="text-[10px]">
                                Ngành {m}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {canUpdateCoordinator && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setAssigningCoordinator(coordinator)}
                            title="Chỉnh sửa phân công"
                            className="size-8 p-0 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#002b6b]"
                          >
                            <Edit2 className="size-4" />
                          </Button>
                        )}
                        {canDeleteCoordinator && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setRevokingCoordinator(coordinator)}
                            title="Hủy phân công"
                            className="size-8 p-0 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Programs & Criteria */}
                    <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-xs">
                      <div>
                        <span className="font-medium text-slate-700 flex items-center gap-1">
                          <BookOpen className="size-3 text-purple-600" />
                          Chương trình phụ trách:
                        </span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {coordinator.assignedPrograms.length ? (
                            coordinator.assignedPrograms.map((p) => (
                              <span
                                key={p.code}
                                className="rounded-md border border-purple-200 bg-purple-100/70 px-1.5 py-0.5 text-[11px] font-medium text-purple-900"
                              >
                                {p.name} ({p.code})
                              </span>
                            ))
                          ) : (
                            <span className="italic text-slate-400 text-[11px]">
                              Chưa phân công
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-1 border-t border-slate-200/60">
                        <span className="font-medium text-slate-700 flex items-center gap-1">
                          <CheckSquare className="size-3 text-[#002b6b]" />
                          Bộ tiêu chí ủy quyền:
                        </span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {coordinator.delegatedRuleSets.length ? (
                            coordinator.delegatedRuleSets.map((rs) => (
                              <span
                                key={rs.id}
                                className="rounded-md border border-blue-200 bg-blue-100/70 px-1.5 py-0.5 text-[11px] font-medium text-[#002b6b]"
                              >
                                {rs.name}
                              </span>
                            ))
                          ) : (
                            <span className="italic text-slate-400 text-[11px]">
                              Chưa có
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add / Appoint Coordinator Dialog */}
      <AddCoordinatorDialog
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
      />

      {/* Assignment / Update Dialog */}
      <CoordinatorAssignmentDialog
        isOpen={Boolean(assigningCoordinator)}
        onClose={() => setAssigningCoordinator(null)}
        coordinator={assigningCoordinator}
      />

      {/* Revoke / Delete Confirmation Modal */}
      {revokingCoordinator && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
          <div className="relative my-8 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-red-100 text-red-600">
                <AlertTriangle className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Xác nhận hủy phân công
                </h3>
                <p className="text-xs text-slate-500">
                  Thu hồi quyền quản lý người phụ trách
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600">
              Bạn có chắc chắn muốn hủy phân công người phụ trách{' '}
              <span className="font-semibold text-slate-900">{revokingCoordinator.name}</span> (
              {revokingCoordinator.institutionalCode})? Tất cả các chương trình và bộ tiêu chí đã ủy quyền cho người này sẽ được thu hồi.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRevokingCoordinator(null)}
                className="rounded-xl text-xs font-semibold text-slate-600"
              >
                Không, giữ lại
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={revokeMutation.isPending}
                onClick={() => revokeMutation.mutate(revokingCoordinator.id)}
                className="gap-1.5 rounded-xl bg-red-600 text-xs font-semibold text-white shadow-md hover:bg-red-700"
              >
                {revokeMutation.isPending ? (
                  <>
                    <LoaderCircle className="size-3.5 animate-spin" />
                    Đang xử lý...
                  </>
                ) : (
                  <>
                    <Trash2 className="size-3.5" />
                    Xác nhận hủy phân công
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
