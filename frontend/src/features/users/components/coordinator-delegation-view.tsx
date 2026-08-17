'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  CheckSquare,
  Mail,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { coordinatorsQueryOptions } from '../hooks/users.queries';
import type { CoordinatorDelegation } from '../types/users.types';
import { CoordinatorAssignmentDialog } from './coordinator-assignment-dialog';

function getUserInitials(name: string): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function CoordinatorDelegationView() {
  const { user: currentUser } = useAuthSession();
  const [search, setSearch] = useState('');
  const [assigningCoordinator, setAssigningCoordinator] = useState<CoordinatorDelegation | null>(
    null,
  );

  const coordinatorsQuery = useQuery(coordinatorsQueryOptions());
  const coordinators = coordinatorsQuery.data ?? [];

  const isMajorHeadOrAdmin =
    currentUser?.roleCodes.includes('MAJOR_HEAD') ||
    currentUser?.roleCodes.includes('SYSTEM_ADMINISTRATOR');

  if (!isMajorHeadOrAdmin) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-16">
        <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
          <div className="mx-auto my-12 max-w-lg rounded-2xl border border-red-200 bg-red-50/50 p-8 text-center">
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

  const filteredCoordinators = coordinators.filter((c) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase().trim();
    return (
      c.name.toLowerCase().includes(term) ||
      c.institutionalCode.toLowerCase().includes(term) ||
      c.email.toLowerCase().includes(term)
    );
  });

  const activeCount = coordinators.filter((c) => c.status === 'ACTIVE').length;

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-16">
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-[#002b6b] to-[#1a428a] text-white shadow-md shadow-[#002b6b]/20">
                <UserCheck className="size-6" />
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
                <p className="mt-0.5 text-xs text-[#728287]">
                  Xem danh sách người phụ trách trong ngành và phân quyền quản lý chương trình học & bộ tiêu chí
                </p>
              </div>
            </div>

            {/* Quick Stat Summary Pills */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-2xs">
                <span className="size-2 rounded-full bg-emerald-500" />
                <span>Hoạt động:</span>
                <span className="font-bold text-slate-900">{activeCount}</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-2xs">
                <span className="size-2 rounded-full bg-[#002b6b]" />
                <span>Tổng số:</span>
                <span className="font-bold text-slate-900">{coordinators.length}</span>
              </div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#e0e3e6] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#728287]" />
              <input
                type="text"
                placeholder="Tìm kiếm người phụ trách theo tên, mã định danh hoặc email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#c4c6d2] bg-white pr-9 pl-10 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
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
            {search && (
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <span className="text-xs text-slate-500">
                  Hiển thị <strong className="text-slate-800">{filteredCoordinators.length}</strong> / {coordinators.length} người phụ trách
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSearch('')}
                  className="h-8 gap-1 px-2 text-xs text-[#002b6b]"
                >
                  <RotateCcw className="size-3" />
                  Xóa bộ lọc
                </Button>
              </div>
            )}
          </div>

          {/* Main List / Table Section */}
          {coordinatorsQuery.isLoading ? (
            <TableSkeleton rows={5} label="Đang tải danh sách Người phụ trách..." />
          ) : filteredCoordinators.length === 0 ? (
            <div className="rounded-2xl border border-[#e0e3e6] bg-white p-12 text-center shadow-xs">
              <div className="mx-auto grid size-12 place-items-center rounded-xl bg-slate-100 text-slate-400">
                <Users className="size-6" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-900">
                Không tìm thấy Người phụ trách nào
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {search
                  ? 'Không tìm thấy người phụ trách nào khớp với từ khóa tìm kiếm của bạn.'
                  : 'Chưa có tài khoản Người phụ trách KSTN trong ngành của bạn.'}
              </p>
              {search && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSearch('')}
                  className="mt-4 gap-1.5 text-xs text-[#002b6b]"
                >
                  <RotateCcw className="size-3.5" />
                  Xóa bộ lọc tìm kiếm
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Mã định danh</th>
                      <th className="px-6 py-4">Người phụ trách</th>
                      <th className="px-6 py-4">Ngành & Trạng thái</th>
                      <th className="px-6 py-4">Chương trình phụ trách</th>
                      <th className="px-6 py-4">Bộ tiêu chí ủy quyền</th>
                      <th className="px-6 py-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCoordinators.map((coordinator) => (
                      <tr
                        key={coordinator.id}
                        className="transition-colors duration-150 hover:bg-slate-50/70"
                      >
                        {/* Code */}
                        <td className="px-6 py-4 align-middle">
                          <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-[#002b6b]">
                            {coordinator.institutionalCode}
                          </span>
                        </td>

                        {/* User info */}
                        <td className="px-6 py-4 align-middle">
                          <div className="flex items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#002b6b]/15 bg-gradient-to-br from-[#002b6b]/10 to-[#1a428a]/20 font-bold text-xs text-[#002b6b] shadow-2xs">
                              {getUserInitials(coordinator.name)}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900">
                                {coordinator.name}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                <Mail className="size-3 text-slate-400" />
                                <span>{coordinator.email}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Major & Status */}
                        <td className="px-6 py-4 align-middle">
                          <div className="flex flex-col gap-1.5 items-start">
                            <div className="flex flex-wrap gap-1">
                              {coordinator.majorCodes?.map((m) => (
                                <Badge
                                  key={m}
                                  variant="secondary"
                                  className="border-blue-200/60 bg-blue-50 text-[11px] text-blue-700"
                                >
                                  Ngành {m}
                                </Badge>
                              ))}
                            </div>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                coordinator.status === 'ACTIVE'
                                  ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                                  : 'border-red-200/80 bg-red-50 text-red-700'
                              }`}
                            >
                              <span
                                className={`size-1.5 rounded-full ${
                                  coordinator.status === 'ACTIVE'
                                    ? 'bg-emerald-500 animate-pulse'
                                    : 'bg-red-500'
                                }`}
                              />
                              {coordinator.status === 'ACTIVE' ? 'Hoạt động' : 'Vô hiệu hóa'}
                            </span>
                          </div>
                        </td>

                        {/* Assigned Programs */}
                        <td className="px-6 py-4 align-middle">
                          <div className="flex flex-wrap gap-1.5 max-w-xs">
                            {coordinator.assignedPrograms.length ? (
                              coordinator.assignedPrograms.map((p) => (
                                <span
                                  key={p.code}
                                  className="inline-flex items-center gap-1 rounded-md border border-purple-200/80 bg-purple-50 px-2 py-1 text-xs font-medium text-purple-800"
                                >
                                  <BookOpen className="size-3 text-purple-600 shrink-0" />
                                  <span>{p.name}</span>
                                  <span className="font-mono text-[10px] text-purple-600">({p.code})</span>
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

                        {/* Actions */}
                        <td className="px-6 py-4 align-middle text-right">
                          <Button
                            onClick={() => setAssigningCoordinator(coordinator)}
                            size="sm"
                            className="bg-[#002b6b] text-xs font-medium text-white shadow-2xs hover:bg-[#1a428a] transition-all gap-1.5"
                          >
                            <Sliders className="size-3.5" />
                            <span>Phân quyền</span>
                          </Button>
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
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#002b6b]/15 bg-gradient-to-br from-[#002b6b]/10 to-[#1a428a]/20 font-bold text-xs text-[#002b6b]">
                          {getUserInitials(coordinator.name)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            {coordinator.name}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <Mail className="size-3 text-slate-400" />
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
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          coordinator.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {coordinator.status === 'ACTIVE' ? 'Hoạt động' : 'Vô hiệu hóa'}
                      </span>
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
                            <span className="italic text-slate-400 text-[11px]">Chưa có</span>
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
                            <span className="italic text-slate-400 text-[11px]">Chưa có</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <Button
                      onClick={() => setAssigningCoordinator(coordinator)}
                      size="sm"
                      className="w-full bg-[#002b6b] text-xs font-medium text-white shadow-2xs hover:bg-[#1a428a] gap-1.5"
                    >
                      <Sliders className="size-3.5" />
                      <span>Phân quyền chương trình & tiêu chí</span>
                    </Button>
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

