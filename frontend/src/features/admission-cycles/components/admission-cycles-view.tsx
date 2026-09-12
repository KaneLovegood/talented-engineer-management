'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  ExternalLink,
  GraduationCap,
  PenTool,
  Plus,
  RefreshCw,
  Search,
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
import {
  type AdmissionCycleStatus,
  type AdmissionCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';

function formatDateTime(isoString?: string | null): string {
  if (!isoString) {
    return '—';
  }
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoString));
}

export function AdmissionCyclesView() {
  const queryClient = useQueryClient();
  const { canCreate, canRead, canUpdate } = useRbac();
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasCreatePermission = canCreate('PROGRAM_CYCLE') || canCreate('PROGRAM');

  const [selectedProgramId, setSelectedProgramId] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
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
        type: selectedType === 'ALL' ? undefined : (selectedType as AdmissionCycleType),
      },
      hasReadPermission,
    ),
  );

  const programs = programsQuery.data ?? [];
  const programMap = useMemo(() => new Map(programs.map((p) => [p.id, p])), [programs]);

  const rawCycles = cyclesQuery.data ?? [];
  const filteredCycles = useMemo(() => {
    return rawCycles.filter((c) => {
      if (c.status === 'CANCELLED') {
        return false;
      }
      const prog = programMap.get(c.programId);
      const q = searchQuery.toLowerCase().trim();
      if (!q) {
        return true;
      }
      return (
        c.name.toLowerCase().includes(q) ||
        c.academicYear.toLowerCase().includes(q) ||
        prog?.name.toLowerCase().includes(q) ||
        prog?.code.toLowerCase().includes(q)
      );
    });
  }, [rawCycles, searchQuery, programMap]);

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  const isLoading = cyclesQuery.isPending || programsQuery.isPending;
  const isFetching = cyclesQuery.isFetching;

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-[#002b6b]/10 text-[#002b6b]">
              <CalendarDays className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#002b6b] sm:text-2xl">
                Xét duyệt hồ sơ sinh viên
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Quản lý các đợt tuyển đầu vào, xét lên lớp và hoàn thành chương trình theo từng bộ
                tiêu chí
              </p>
            </div>
          </div>

          {hasCreatePermission && (
            <Button
              type="button"
              onClick={() => setIsCreateDialogOpen(true)}
              className="h-10 shrink-0 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
            >
              <Plus className="mr-1.5 size-4" /> Tạo đợt xét duyệt
            </Button>
          )}
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:flex-row md:items-end">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-[#434651]">TÌM KIẾM</label>
            <div className="relative mt-1.5">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tên đợt, năm học, mã CT..."
                className="h-10 w-full rounded-lg border border-[#c4c6d2] bg-white pr-3 pl-9 text-sm focus:border-[#002b6b] focus:outline-none"
              />
            </div>
          </div>

          <div className="w-full md:w-64">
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

          <div className="w-full md:w-52">
            <label
              className="block text-xs font-semibold text-[#434651]"
              htmlFor="cycle-type-filter"
            >
              LOẠI ĐỢT
            </label>
            <select
              id="cycle-type-filter"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
            >
              <option value="ALL">Tất cả loại đợt</option>
              {(Object.keys(REVIEW_CYCLE_TYPE_LABELS) as AdmissionCycleType[]).map((value) => (
                <option key={value} value={value}>
                  {REVIEW_CYCLE_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full md:w-56">
            <label className="block text-xs font-semibold text-[#434651]">TRẠNG THÁI</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
            >
              <option value="ALL">Tất cả đợt hiện hành</option>
              <option value="OPEN">Đang nhận hồ sơ</option>
              <option value="SCHEDULED">Đã lên lịch</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="CLOSED">Đã kết thúc nhận hồ sơ</option>
              <option value="UNDER_REVIEW">Đang xét duyệt</option>
              <option value="RESULT_READY">Đã có kết quả</option>
              <option value="PUBLISHED">Đã công bố</option>
            </select>
          </div>

          <div className="shrink-0">
            <Button
              type="button"
              variant="outline"
              disabled={isFetching}
              onClick={() =>
                void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all })
              }
              className="h-10 border-[#c4c6d2] px-3.5 text-xs font-semibold text-slate-700 hover:border-[#002b6b] hover:text-[#002b6b]"
            >
              <RefreshCw className={`mr-1.5 size-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Làm mới
            </Button>
          </div>
        </div>

        {/* Content List */}
        {isLoading ? (
          <CardGridSkeleton count={4} label="Đang tải danh sách đợt xét duyệt" />
        ) : filteredCycles.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-12 text-center shadow-xs">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-500">
              <CalendarDays className="size-7" />
            </div>
            <h2 className="mt-3 text-base font-bold text-slate-900">Chưa có đợt xét duyệt nào</h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              Chủ nhiệm ngành hoặc Người phụ trách KSTN có thể nhấn &quot;Tạo đợt xét duyệt&quot; để
              tạo đợt mới gắn với bộ tiêu chí đã công bố.
            </p>
            {hasCreatePermission && (
              <div className="mt-4">
                <Button
                  type="button"
                  onClick={() => setIsCreateDialogOpen(true)}
                  className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                >
                  <CalendarPlus className="mr-1.5 size-4" /> Tạo đợt xét duyệt ngay
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCycles.map((cycle) => {
              const program = programMap.get(cycle.programId);
              const isSupplementary = cycle.roundNumber > 1;

              return (
                <div
                  key={cycle.id}
                  className="group flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all hover:border-[#395ca5]/50 hover:shadow-sm sm:p-5 lg:flex-row lg:items-center lg:justify-between"
                >
                  {/* Left: Icon, Title & Badges */}
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <div className="hidden size-11 shrink-0 place-items-center rounded-xl border border-[#395ca5]/20 bg-[#e9efff] text-[#002b6b] shadow-2xs sm:grid">
                      <GraduationCap className="size-5" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-base font-bold text-slate-900 transition-colors group-hover:text-[#002b6b]">
                        {cycle.name}
                      </h2>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff] px-2 py-0.5 font-mono text-[11px] font-bold text-[#002b6b]">
                          {program?.code ?? 'PROGRAM'}
                        </span>
                        <span className="rounded-md bg-[#eef2ff] px-2 py-0.5 text-[11px] font-bold text-[#3730a3]">
                          {REVIEW_CYCLE_TYPE_LABELS[cycle.type]}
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
                        <AdmissionCycleStatusBadge status={cycle.status} />
                        <span className="text-xs text-slate-300">•</span>
                        <span className="text-xs font-medium text-slate-500">
                          Năm học:{' '}
                          <strong className="font-semibold text-slate-700">
                            {cycle.academicYear}
                          </strong>
                        </span>
                      </div>

                      {cycle.description && (
                        <p className="line-clamp-1 pt-0.5 text-xs text-slate-500">
                          {cycle.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Key Info + Action Button */}
                  <div className="flex shrink-0 flex-col gap-4 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:gap-6 lg:border-t-0 lg:pt-0">
                    <div className="grid grid-cols-2 gap-3 text-xs text-slate-600 sm:flex sm:items-center sm:gap-5">
                      <div className="space-y-0.5">
                        <span className="block text-[11px] font-medium text-slate-400">
                          Hạn nhận hồ sơ
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-slate-800">
                          <Clock className="size-3.5 text-slate-400" />
                          {formatDateTime(cycle.applicationEndAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Link
                        href={`/dashboard/admission-cycles/${cycle.id}?tab=template`}
                        className="shrink-0"
                      >
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9.5 w-full cursor-pointer border-slate-300 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:w-auto"
                        >
                          <PenTool className="mr-1.5 size-3.5 text-[#002b6b]" /> Mẫu đơn xét duyệt
                        </Button>
                      </Link>

                      <Link href={`/dashboard/admission-cycles/${cycle.id}`} className="shrink-0">
                        <Button
                          type="button"
                          className="h-9.5 w-full cursor-pointer bg-[#002b6b] px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1a428a] sm:w-auto"
                        >
                          <ExternalLink className="mr-1.5 size-3.5" /> Xem chi tiết
                        </Button>
                      </Link>
                    </div>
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
