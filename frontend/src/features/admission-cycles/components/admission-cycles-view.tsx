'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  ExternalLink,
  GraduationCap,
  Plus,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { AdmissionCycleCreateDialog } from '@/features/admission-cycles/components/admission-cycle-create-dialog';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import {
  admissionCycleQueryKeys,
  admissionCyclesQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type {
  AdmissionCycle,
  AdmissionCycleStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';

function formatDateTime(isoString?: string | null): string {
  if (!isoString) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoString));
}

export function AdmissionCyclesView() {
  const queryClient = useQueryClient();
  const { canCreate, canRead, canUpdate } = useRbac();
  const hasReadPermission = canRead('PROGRAM');
  const hasCreatePermission = canCreate('PROGRAM');

  const [selectedProgramId, setSelectedProgramId] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const programsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: hasReadPermission,
  });
  const cyclesQuery = useQuery(
    admissionCyclesQueryOptions(
      {
        programId: selectedProgramId === 'ALL' ? undefined : selectedProgramId,
        status: selectedStatus === 'ALL' ? undefined : (selectedStatus as AdmissionCycleStatus),
      },
      hasReadPermission,
    ),
  );

  const programs = programsQuery.data ?? [];
  const programMap = useMemo(() => new Map(programs.map((p) => [p.id, p])), [programs]);

  const rawCycles = cyclesQuery.data ?? [];
  const filteredCycles = useMemo(() => {
    return rawCycles.filter((c) => {
      const prog = programMap.get(c.programId);
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.academicYear.toLowerCase().includes(q) ||
        (prog && prog.name.toLowerCase().includes(q)) ||
        (prog && prog.code.toLowerCase().includes(q))
      );
    });
  }, [rawCycles, searchQuery, programMap]);

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  const isLoading = cyclesQuery.isPending || programsQuery.isPending;
  const isFetching = cyclesQuery.isFetching;

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider uppercase text-[#395ca5]">
              Chương trình & Tuyển sinh
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-2xl font-bold sm:text-3xl text-slate-900">
              Đợt xét tuyển KSTN
            </h1>
            <p className="mt-1 text-sm text-[#434651]">
              Quản lý các đợt xét tuyển, tiếp nhận hồ sơ trực tuyến và bản giấy theo từng phiên bản tiêu chí
            </p>
          </div>

          {hasCreatePermission && (
            <Button
              type="button"
              onClick={() => setIsCreateDialogOpen(true)}
              className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a] shrink-0"
            >
              <Plus className="mr-1.5 size-4" /> Mở đợt xét tuyển
            </Button>
          )}
        </div>

        {/* Filter Toolbar */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 shadow-3xs">
          <div>
            <label className="block text-xs font-semibold text-[#434651]">TÌM KIẾM</label>
            <div className="relative mt-1.5">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tên đợt, năm học, mã CT..."
                className="h-10 w-full rounded-lg border border-[#c4c6d2] bg-white pl-9 pr-3 text-sm focus:border-[#002b6b] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#434651]">CHƯƠNG TRÌNH</label>
            <select
              value={selectedProgramId}
              onChange={(e) => setSelectedProgramId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
            >
              <option value="ALL">Tất cả chương trình</option>
              {programs.map((prog) => (
                <option key={prog.id} value={prog.id}>
                  {prog.name} ({prog.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#434651]">TRẠNG THÁI</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="OPEN">Đang nhận hồ sơ</option>
              <option value="SCHEDULED">Đã lên lịch</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="CLOSED">Đã kết thúc nhận hồ sơ</option>
              <option value="UNDER_REVIEW">Đang xét duyệt</option>
              <option value="RESULT_READY">Đã có kết quả</option>
              <option value="PUBLISHED">Đã công bố</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
          </div>

          <div className="flex items-end">
            <Button
              type="button"
              variant="ghost"
              disabled={isFetching}
              onClick={() => void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all })}
              className="h-10 w-full"
            >
              <RefreshCw className={`mr-2 size-4 ${isFetching ? 'animate-spin' : ''}`} />
              Làm mới
            </Button>
          </div>
        </div>

        {/* Content List */}
        {isLoading ? (
          <CardGridSkeleton count={4} label="Đang tải danh sách đợt xét tuyển" />
        ) : filteredCycles.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-12 text-center shadow-xs">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-500">
              <CalendarDays className="size-7" />
            </div>
            <h2 className="mt-3 text-base font-bold text-slate-900">
              Chưa có đợt xét tuyển nào
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              Chủ nhiệm ngành hoặc Người phụ trách KSTN có thể nhấn &quot;Mở đợt xét tuyển&quot; để tạo đợt mới gắn với phiên bản tiêu chí đã công bố.
            </p>
            {hasCreatePermission && (
              <div className="mt-4">
                <Button
                  type="button"
                  onClick={() => setIsCreateDialogOpen(true)}
                  className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                >
                  <CalendarPlus className="mr-1.5 size-4" /> Mở đợt xét tuyển ngay
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCycles.map((cycle) => {
              const program = programMap.get(cycle.programId);
              const isSupplementary = cycle.roundNumber > 1;

              return (
                <div
                  key={cycle.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:border-[#395ca5]/50 hover:shadow-md"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff] px-2 py-0.5 font-mono text-[11px] font-bold text-[#002b6b]">
                          {program?.code ?? 'PROGRAM'}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            isSupplementary
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-blue-100 text-blue-900'
                          }`}
                        >
                          Đợt {cycle.roundNumber} {isSupplementary ? '(Bổ sung)' : ''}
                        </span>
                      </div>
                      <AdmissionCycleStatusBadge status={cycle.status} />
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-slate-900 line-clamp-2">
                        {cycle.name}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Năm học: <strong className="text-slate-800">{cycle.academicYear}</strong>
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-2 text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-slate-500">
                          <Clock className="size-3.5" /> Hạn nhận hồ sơ:
                        </span>
                        <span className="font-semibold text-slate-800">
                          {formatDateTime(cycle.applicationEndAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-slate-500">
                          <Users className="size-3.5" /> Chỉ tiêu:
                        </span>
                        <span className="font-semibold text-slate-800">
                          {cycle.quota ? `${cycle.quota} SV` : 'Không giới hạn'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Đơn giấy tại Khoa:</span>
                        <span className="font-semibold text-slate-800">
                          {cycle.allowPaperSubmission ? '✓ Cho phép' : '✕ Chỉ online'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end">
                    <Link href={`/dashboard/admission-cycles/${cycle.id}`} className="w-full">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full text-xs font-semibold text-[#002b6b] border-[#002b6b]/30 hover:bg-[#002b6b] hover:text-white transition-colors"
                      >
                        <ExternalLink className="mr-1.5 size-3.5" /> Xem chi tiết & Hồ sơ
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Create Dialog */}
        <AdmissionCycleCreateDialog
          isOpen={isCreateDialogOpen}
          onClose={() => setIsCreateDialogOpen(false)}
        />
      </div>
    </main>
  );
}

