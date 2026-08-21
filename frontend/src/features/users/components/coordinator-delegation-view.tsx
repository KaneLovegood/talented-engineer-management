'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  CheckSquare,
  Edit2,
  Filter,
  Mail,
  RotateCcw,
  Search,
  Shield,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { coordinatorsQueryOptions } from '../hooks/users.queries';
import type { CoordinatorDelegation } from '../types/users.types';
import { CoordinatorAssignmentDialog } from './coordinator-assignment-dialog';

export function CoordinatorDelegationView() {
  const { user: currentUser } = useAuthSession();
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [assigningCoordinator, setAssigningCoordinator] = useState<CoordinatorDelegation | null>(
    null,
  );

  const coordinatorsQuery = useQuery(coordinatorsQueryOptions());
  const coordinators = coordinatorsQuery.data ?? [];

  const isMajorHeadOrAdmin =
    currentUser?.roleCodes.includes('MAJOR_HEAD') ||
    currentUser?.roleCodes.includes('SYSTEM_ADMINISTRATOR');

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

  if (!isMajorHeadOrAdmin) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-16">
        <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
          <div className="mx-auto my-12 max-w-lg rounded-2xl border border-red-200 bg-red-50/50 p-8 text-center shadow-sm">
            <div className="mx-auto grid size-12 place-items-center rounded-xl bg-red-100 text-red-600">
              <Shield className="size-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-red-950">Không có quyền truy cập</h2>
            <p className="mt-2 text-sm text-red-700">
              Chức năng Quản lý & Phân quyền Người phụ trách chỉ dành cho Chủ nhiệm ngành hoặc Quản trị hệ thống.
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-16">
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
                    Quản lý Người phụ trách KSTN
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
                    title="Xóa bộ lọc"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Xóa lọc</span>
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Main List / Table Section */}
          {coordinatorsQuery.isLoading ? (
            <TableSkeleton rows={5} label="Đang tải danh sách Người phụ trách..." />
          ) : filteredCoordinators.length === 0 ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-2xs">
              <div className="mx-auto grid size-12 place-items-center rounded-xl bg-slate-100 text-slate-400">
                <Users className="size-6" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-900">
                Không tìm thấy Người phụ trách nào
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {hasActiveFilters
                  ? 'Không tìm thấy người phụ trách nào khớp với bộ lọc tìm kiếm.'
                  : 'Chưa có tài khoản Người phụ trách KSTN trong phạm vi quản lý của bạn.'}
              </p>
              {hasActiveFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                  className="mt-4 gap-1.5 text-xs text-[#002b6b]"
                >
                  <RotateCcw className="size-3.5" />
                  Xóa bộ lọc
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-3.5">Mã định danh</th>
                      <th className="px-6 py-3.5">Người phụ trách</th>
                      <th className="px-6 py-3.5">Ngành phụ trách</th>
                      <th className="px-6 py-3.5">Chương trình phụ trách</th>
                      <th className="px-6 py-3.5">Bộ tiêu chí ủy quyền</th>
                      <th className="px-6 py-3.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCoordinators.map((coordinator) => (
                      <tr
                        key={coordinator.id}
                        className="transition-colors duration-150 hover:bg-slate-50/60"
                      >
                        {/* Institutional Code */}
                        <td className="px-6 py-4 align-middle">
                          <span className="inline-flex items-center rounded-md border border-slate-200/70 bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-[#002b6b]">
                            {coordinator.institutionalCode}
                          </span>
                        </td>

                        {/* Coordinator with Status Dot on Avatar */}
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
                              <div className="flex items-center gap-1 text-xs text-slate-500 font-normal">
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
                                <span
                                  key={m}
                                  className="inline-flex items-center gap-1 rounded-md border border-blue-200/60 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700"
                                >
                                  Ngành {m}
                                </span>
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

                        {/* Actions (Pencil Icon Button) */}
                        <td className="px-6 py-4 align-middle text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setAssigningCoordinator(coordinator)}
                              title="Phân quyền quản lý chương trình & bộ tiêu chí"
                              className="size-8 p-0 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#002b6b] transition-colors"
                            >
                              <Edit2 className="size-4" />
                            </Button>
                          </div>
                        </td>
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

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setAssigningCoordinator(coordinator)}
                        title="Phân quyền quản lý chương trình & bộ tiêu chí"
                        className="size-8 p-0 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#002b6b]"
                      >
                        <Edit2 className="size-4" />
                      </Button>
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

      {/* Assignment Dialog */}
      <CoordinatorAssignmentDialog
        isOpen={Boolean(assigningCoordinator)}
        onClose={() => setAssigningCoordinator(null)}
        coordinator={assigningCoordinator}
      />
    </main>
  );
}
