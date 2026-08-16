'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  CheckSquare,
  Mail,
  Search,
  Shield,
  Sliders,
  UserCheck,
  Users,
} from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { coordinatorsQueryOptions } from '../hooks/users.queries';
import type { CoordinatorDelegation } from '../types/users.types';
import { CoordinatorAssignmentDialog } from './coordinator-assignment-dialog';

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
      <div className="mx-auto my-12 max-w-lg rounded-2xl border border-red-200 bg-red-50/50 p-8 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-xl bg-red-100 text-red-600">
          <Shield className="size-6" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-red-950">Không có quyền truy cập</h2>
        <p className="mt-2 text-sm text-red-700">
          Chức năng Quản lý & Phân quyền Người phụ trách chỉ dành cho Chủ nhiệm ngành hoặc Quản trị hệ thống.
        </p>
      </div>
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="grid size-10 place-items-center rounded-xl bg-[#002b6b] text-white shadow-md shadow-[#002b6b]/20">
              <UserCheck className="size-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#191c1e]">
                Quản lý Người phụ trách KSTN
              </h1>
              <p className="text-xs text-[#728287]">
                Xem danh sách người phụ trách trong ngành và phân quyền quản lý chương trình học & bộ tiêu chí
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-3 rounded-2xl border border-[#e0e3e6] bg-white p-4 shadow-xs">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#728287]" />
          <input
            type="text"
            placeholder="Tìm kiếm người phụ trách theo tên, mã định danh hoặc email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#c4c6d2] bg-white pr-4 pl-9 text-sm outline-none transition-colors focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
          />
        </div>
      </div>

      {/* Grid of Coordinators */}
      {coordinatorsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="space-y-4 rounded-2xl border border-[#e0e3e6] bg-white p-6 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="size-12 animate-pulse rounded-full bg-gray-200" />
                <div className="space-y-2">
                  <div className="h-4 w-32 animate-pulse rounded-sm bg-gray-200" />
                  <div className="h-3 w-44 animate-pulse rounded-sm bg-gray-200" />
                </div>
              </div>
              <div className="h-16 animate-pulse rounded-xl bg-gray-100" />
              <div className="h-9 w-full animate-pulse rounded-lg bg-gray-200" />
            </div>
          ))}
        </div>
      ) : filteredCoordinators.length === 0 ? (
        <div className="rounded-2xl border border-[#e0e3e6] bg-white p-12 text-center shadow-xs">
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-gray-100 text-gray-400">
            <Users className="size-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-gray-900">
            Không tìm thấy Người phụ trách nào
          </h3>
          <p className="mt-1 text-xs text-gray-500">
            Chưa có tài khoản Người phụ trách KSTN trong ngành của bạn hoặc bộ lọc không khớp.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {filteredCoordinators.map((coordinator) => (
            <div
              key={coordinator.id}
              className="flex flex-col justify-between rounded-2xl border border-[#e0e3e6] bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
            >
              <div className="space-y-4">
                {/* User Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="grid size-12 place-items-center rounded-2xl bg-[#d9e2ff] font-bold text-[#002b6b]">
                      {coordinator.name
                        .split(' ')
                        .map((n) => n[0])
                        .slice(-2)
                        .join('')}
                    </div>
                    <div>
                      <h3 className="font-bold text-[#191c1e]">{coordinator.name}</h3>
                      <div className="flex items-center gap-1.5 text-xs text-[#728287]">
                        <Mail className="size-3" />
                        <span>{coordinator.email}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#002b6b]">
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
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      coordinator.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {coordinator.status === 'ACTIVE' ? 'Hoạt động' : 'Vô hiệu hóa'}
                  </span>
                </div>

                {/* Assigned Programs Section */}
                <div className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#002b6b]">
                    <BookOpen className="size-3.5" />
                    <span>Chương trình KSTN phụ trách:</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {coordinator.assignedPrograms.length ? (
                      coordinator.assignedPrograms.map((p) => (
                        <Badge
                          key={p.code}
                          className="bg-purple-100 text-xs font-medium text-purple-900 hover:bg-purple-200"
                        >
                          {p.name} ({p.code})
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-gray-400 italic">
                        Chưa được phân công chương trình
                      </span>
                    )}
                  </div>
                </div>

                {/* Delegated Criteria Sets Section */}
                <div className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#002b6b]">
                    <CheckSquare className="size-3.5" />
                    <span>Bộ tiêu chí được phân quyền:</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {coordinator.delegatedRuleSets.length ? (
                      coordinator.delegatedRuleSets.map((rs) => (
                        <Badge
                          key={rs.id}
                          variant="outline"
                          className="border-[#002b6b]/30 bg-blue-50/50 text-xs font-medium text-[#002b6b]"
                        >
                          {rs.name}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-gray-400 italic">
                        Chưa được ủy quyền bộ tiêu chí riêng
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-5 border-t border-[#e0e3e6] pt-4">
                <Button
                  onClick={() => setAssigningCoordinator(coordinator)}
                  className="w-full bg-[#002b6b] text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]"
                >
                  <Sliders className="mr-2 size-3.5" />
                  Phân quyền chương trình & tiêu chí
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Assignment Dialog */}
      <CoordinatorAssignmentDialog
        isOpen={Boolean(assigningCoordinator)}
        onClose={() => setAssigningCoordinator(null)}
        coordinator={assigningCoordinator}
      />
    </div>
  );
}
