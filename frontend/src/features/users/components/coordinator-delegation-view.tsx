'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckSquare,
  Edit2,
  Mail,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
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
  const { canCreate, canUpdate, canDelete, canRead } = useRbac();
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

  const isLoading = coordinatorsQuery.isPending;

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
              <UserCheck className="size-5" />
            </div>
            <div>
              <h1 className="text-accent text-xl font-bold tracking-tight sm:text-2xl">
                Quản lý Người phụ trách
              </h1>
            </div>
          </div>

          {canCreateCoordinator && (
            <Button
              type="button"
              onClick={() => setIsAddOpen(true)}
              title="Thêm người phụ trách"
              aria-label="Thêm người phụ trách"
              className="bg-accent hover:bg-accent-strong grid size-10 place-items-center rounded-xl p-0 text-white shadow-xs transition-all"
            >
              <UserPlus className="size-5" />
            </Button>
          )}
        </div>

        {/* Filter Card */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Bộ lọc tìm kiếm
            </span>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                onClick={resetFilters}
                className="text-accent hover:bg-accent/5 h-7 cursor-pointer gap-1 px-2 text-xs font-semibold"
              >
                <RotateCcw className="size-3" />
                Xóa bộ lọc
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {/* Search Input */}
            <div className="relative sm:col-span-2 lg:col-span-8">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm người phụ trách theo tên, mã định danh hoặc email..."
                aria-label="Tìm kiếm người phụ trách"
                className="bg-bg focus:border-accent h-10 w-full rounded-lg border border-slate-200 pr-4 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            {/* Status Select */}
            <div className="lg:col-span-4">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                aria-label="Lọc theo trạng thái"
                className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="ACTIVE">Hoạt động (Xanh)</option>
                <option value="BUSY">Đang bận (Đỏ)</option>
                <option value="DISABLED">Ngưng hoạt động (Xám)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Data Table View */}
        {isLoading && <TableSkeleton rows={6} label="Đang tải danh sách người phụ trách..." />}

        {!isLoading && filteredCoordinators.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Mã định danh
                    </th>
                    <th scope="col" className="min-w-[220px] px-4 py-3">
                      Người phụ trách
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Ngành trực thuộc
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Chương trình phụ trách
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Bộ tiêu chí ủy quyền
                    </th>
                    {(canUpdateCoordinator || canDeleteCoordinator) && (
                      <th scope="col" className="w-36 px-4 py-3 text-right">
                        Thao tác
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCoordinators.map((coordinator) => (
                    <tr key={coordinator.id} className="bg-surface">
                      {/* Institutional Code */}
                      <td className="px-4 py-3.5">
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {coordinator.institutionalCode}
                        </span>
                      </td>

                      {/* Coordinator with Avatar */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            name={coordinator.name}
                            status={coordinator.status}
                            size="md"
                            showStatus={true}
                          />
                          <div>
                            <div className="font-semibold text-slate-900">{coordinator.name}</div>
                            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                              <Mail className="size-3 shrink-0 text-slate-400" />
                              <span>{coordinator.email}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Major Codes */}
                      <td className="px-4 py-3.5">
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
                            <span className="text-xs text-slate-400 italic">Chưa gán ngành</span>
                          )}
                        </div>
                      </td>

                      {/* Assigned Programs */}
                      <td className="px-4 py-3.5">
                        <div className="flex max-w-xs flex-wrap gap-1.5">
                          {coordinator.assignedPrograms.length ? (
                            coordinator.assignedPrograms.map((p) => (
                              <span
                                key={p.code}
                                className="inline-flex items-center gap-1 rounded-md border border-purple-200/60 bg-purple-50 px-2 py-1 text-xs font-medium text-purple-700"
                              >
                                <BookOpen className="size-3 shrink-0 text-purple-500" />
                                <span>{p.name}</span>
                                <span className="font-mono text-[10px] text-purple-600">
                                  ({p.code})
                                </span>
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400 italic">
                              Chưa phân công chương trình
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Delegated Criteria Sets */}
                      <td className="px-4 py-3.5">
                        <div className="flex max-w-xs flex-wrap gap-1.5">
                          {coordinator.delegatedRuleSets.length ? (
                            coordinator.delegatedRuleSets.map((rs) => (
                              <span
                                key={rs.id}
                                className="text-accent inline-flex items-center gap-1 rounded-md border border-blue-200/80 bg-blue-50/70 px-2 py-1 text-xs font-medium"
                              >
                                <CheckSquare className="text-accent size-3 shrink-0" />
                                <span>{rs.name}</span>
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400 italic">
                              Chưa ủy quyền tiêu chí riêng
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions (Update & Delete) */}
                      {(canUpdateCoordinator || canDeleteCoordinator) && (
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {canUpdateCoordinator && (
                              <button
                                type="button"
                                onClick={() => setAssigningCoordinator(coordinator)}
                                title="Chỉnh sửa phân công chương trình & tiêu chí"
                                aria-label={`Chỉnh sửa phân công của ${coordinator.name}`}
                                className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                              >
                                <Edit2 className="size-4" />
                              </button>
                            )}
                            {canDeleteCoordinator && (
                              <button
                                type="button"
                                onClick={() => setRevokingCoordinator(coordinator)}
                                title="Hủy phân công người phụ trách"
                                aria-label={`Hủy phân công của ${coordinator.name}`}
                                className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && filteredCoordinators.length === 0 && (
          <section className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center shadow-xs">
            <span className="bg-accent-soft text-accent grid size-12 place-items-center rounded-full">
              <Users aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {coordinators.length > 0
                ? 'Không tìm thấy người phụ trách phù hợp'
                : 'Chưa có người phụ trách nào'}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
              {coordinators.length > 0
                ? 'Thử thay đổi từ khóa hoặc bộ lọc để tìm kiếm lại.'
                : 'Hiện tại chưa có người phụ trách nào được phân công trong ngành/khoa của bạn.'}
            </p>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                onClick={resetFilters}
                className="mt-4 h-9 gap-1.5 border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="size-3.5" />
                Xóa bộ lọc
              </Button>
            ) : (
              canCreateCoordinator && (
                <div className="mt-4">
                  <Button
                    type="button"
                    onClick={() => setIsAddOpen(true)}
                    className="bg-accent hover:bg-accent-strong h-9 gap-1.5 text-xs font-semibold text-white"
                  >
                    <UserPlus className="size-4" /> Phân công người phụ trách ngay
                  </Button>
                </div>
              )
            )}
          </section>
        )}
      </div>

      {/* Add / Appoint Coordinator Dialog */}
      <AddCoordinatorDialog isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />

      {/* Assignment / Update Dialog */}
      <CoordinatorAssignmentDialog
        isOpen={Boolean(assigningCoordinator)}
        onClose={() => setAssigningCoordinator(null)}
        coordinator={assigningCoordinator}
      />

      {/* Revoke / Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(revokingCoordinator)}
        onClose={() => setRevokingCoordinator(null)}
        variant="destructive"
        title="Xác nhận hủy phân công"
        description={
          revokingCoordinator ? (
            <>
              Bạn có chắc chắn muốn hủy phân công người phụ trách{' '}
              <strong>{revokingCoordinator.name}</strong> ({revokingCoordinator.institutionalCode})?
              Tất cả các chương trình và bộ tiêu chí đã ủy quyền cho người này sẽ được thu hồi.
            </>
          ) : (
            ''
          )
        }
        confirmText="Xác nhận hủy phân công"
        cancelText="Không, giữ lại"
        isLoading={revokeMutation.isPending}
        onConfirm={() => {
          if (revokingCoordinator) {
            revokeMutation.mutate(revokingCoordinator.id);
          }
        }}
      />
    </main>
  );
}
