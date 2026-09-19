'use client';

import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  CalendarPlus,
  Edit,
  Eye,
  PenTool,
  Plus,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { admissionCyclesQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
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
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function AdmissionCyclesView() {
  const { canCreate, canRead, canUpdate } = useRbac();
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasCreatePermission = canCreate('PROGRAM_CYCLE') || canCreate('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');

  const [selectedProgramId, setSelectedProgramId] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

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
        Boolean(c.name?.toLowerCase().includes(q)) ||
        Boolean(c.academicYear?.toLowerCase().includes(q)) ||
        Boolean(prog?.name?.toLowerCase().includes(q)) ||
        Boolean(prog?.code?.toLowerCase().includes(q))
      );
    });
  }, [rawCycles, searchQuery, programMap]);

  const isFilterActive =
    Boolean(searchQuery.trim()) ||
    selectedProgramId !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    selectedType !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedProgramId('ALL');
    setSelectedStatus('ALL');
    setSelectedType('ALL');
  };

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  const isLoading = cyclesQuery.isPending || programsQuery.isPending;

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
                Đợt xét duyệt
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Quản lý các đợt xét duyệt và xét duyệt hồ sơ sinh viên
              </p>
            </div>
          </div>

          {hasCreatePermission && (
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/admission-cycles/new" />}
              className="h-10 shrink-0 bg-[#002b6b] px-4 text-white shadow-xs transition-all hover:bg-[#1a428a]"
            >
              <Plus className="mr-1.5 size-4" /> Tạo đợt xét duyệt
            </Button>
          )}
        </div>

        {/* Filter Card */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Bộ lọc tìm kiếm
            </span>
            {isFilterActive && (
              <Button
                type="button"
                variant="ghost"
                onClick={handleResetFilters}
                className="h-7 cursor-pointer gap-1 px-2 text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
              >
                <RotateCcw className="size-3" />
                Xóa bộ lọc
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {/* Search Input */}
            <div className="relative sm:col-span-2 lg:col-span-4">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên đợt, năm học, mã CT..."
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-[#002b6b]"
              />
            </div>

            {/* Program Select */}
            <div className="lg:col-span-3">
              <select
                value={selectedProgramId}
                onChange={(e) => setSelectedProgramId(e.target.value)}
                aria-label="Lọc theo chương trình"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#002b6b]"
              >
                <option value="ALL">Tất cả chương trình</option>
                {programs.map((prog) => (
                  <option key={prog.id} value={prog.id}>
                    {prog.name} ({prog.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Cycle Type Select */}
            <div className="lg:col-span-2">
              <select
                id="cycle-type-filter"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                aria-label="Lọc theo loại đợt"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#002b6b]"
              >
                <option value="ALL">Tất cả loại đợt</option>
                {(Object.keys(REVIEW_CYCLE_TYPE_LABELS) as AdmissionCycleType[]).map((value) => (
                  <option key={value} value={value}>
                    {REVIEW_CYCLE_TYPE_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Select */}
            <div className="lg:col-span-3">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                aria-label="Lọc theo trạng thái"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#002b6b]"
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
          </div>
        </section>

        {/* Data Table View (Minimalist Design Matching Programs) */}
        {isLoading && <TableSkeleton rows={5} label="Đang tải danh sách đợt xét duyệt..." />}

        {!isLoading && filteredCycles.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="w-12 px-4 py-3 text-center">
                      STT
                    </th>
                    <th scope="col" className="w-36 px-4 py-3">
                      Mã
                    </th>
                    <th scope="col" className="min-w-[220px] px-4 py-3">
                      Tên
                    </th>
                    <th scope="col" className="min-w-[140px] px-4 py-3">
                      Loại đợt
                    </th>
                    <th scope="col" className="w-32 px-4 py-3">
                      Khóa
                    </th>
                    <th scope="col" className="w-40 px-4 py-3">
                      Hạn nhận hồ sơ
                    </th>
                    <th scope="col" className="w-36 px-4 py-3">
                      Trạng thái
                    </th>
                    <th scope="col" className="w-36 px-4 py-3 text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCycles.map((cycle, index) => {
                    const program = programMap.get(cycle.programId);
                    const isSupplementary = cycle.roundNumber > 1;
                    const isOpen = cycle.status === 'OPEN';
                    const isDraft = cycle.status === 'DRAFT';
                    const isUnderReview =
                      cycle.status === 'UNDER_REVIEW' || cycle.status === 'SCHEDULED';
                    const canEditCycle =
                      hasUpdatePermission &&
                      cycle.status !== 'CANCELLED' &&
                      cycle.status !== 'PUBLISHED' &&
                      cycle.status !== 'RESULT_READY';

                    const rowBgClass = isOpen
                      ? 'bg-emerald-50/30 hover:bg-emerald-50/60'
                      : isDraft
                        ? 'bg-amber-50/30 hover:bg-amber-50/60'
                        : isUnderReview
                          ? 'bg-blue-50/30 hover:bg-blue-50/60'
                          : 'bg-slate-50/30 hover:bg-slate-50/60';

                    const cohortLabel = program?.entryCohortCode
                      ? program.entryCohortCode.startsWith('K') ||
                        program.entryCohortCode.startsWith('k')
                        ? program.entryCohortCode.toUpperCase()
                        : `K${program.entryCohortCode}`
                      : '—';

                    return (
                      <tr key={cycle.id} className={`transition-colors ${rowBgClass}`}>
                        {/* STT */}
                        <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                          {index + 1}
                        </td>

                        {/* Mã chương trình */}
                        <td className="px-4 py-3.5">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {program?.code ?? '—'}
                          </span>
                        </td>

                        {/* Tên đợt xét duyệt */}
                        <td className="px-4 py-3.5">
                          <Link
                            href={`/dashboard/admission-cycles/${cycle.id}`}
                            className="font-semibold text-slate-900 transition-colors hover:text-[#002b6b] hover:underline"
                          >
                            {cycle.name}
                          </Link>
                        </td>

                        {/* Loại đợt */}
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">
                            {REVIEW_CYCLE_TYPE_LABELS[cycle.type]}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Đợt {cycle.roundNumber} {isSupplementary ? '(Bổ sung)' : ''}
                          </div>
                        </td>

                        {/* Khóa / Năm học */}
                        <td className="px-4 py-3.5">
                          <span className="font-medium text-slate-900">{cohortLabel}</span>
                          <div className="text-[11px] text-slate-500">{cycle.academicYear}</div>
                        </td>

                        {/* Hạn nhận hồ sơ */}
                        <td className="px-4 py-3.5">
                          <div className="text-xs font-medium text-slate-700">
                            {formatDateTime(cycle.applicationEndAt)}
                          </div>
                        </td>

                        {/* Trạng thái */}
                        <td className="px-4 py-3.5">
                          <AdmissionCycleStatusBadge status={cycle.status} variant="dot" />
                        </td>

                        {/* Thao tác */}
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/dashboard/admission-cycles/${cycle.id}/applications`}
                              title="Danh sách hồ sơ ứng tuyển"
                              aria-label={`Danh sách hồ sơ ứng tuyển đợt ${cycle.name}`}
                              className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#002b6b]"
                            >
                              <Users className="size-4" />
                            </Link>
                            <Link
                              href={`/dashboard/admission-cycles/${cycle.id}/applications?tab=canvas`}
                              title="Mẫu đơn xét duyệt"
                              aria-label={`Mẫu đơn xét duyệt đợt ${cycle.name}`}
                              className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#002b6b]"
                            >
                              <PenTool className="size-4" />
                            </Link>
                            {canEditCycle && (
                              <Link
                                href={`/dashboard/admission-cycles/${cycle.id}/edit`}
                                title="Chỉnh sửa đợt xét duyệt"
                                aria-label={`Chỉnh sửa đợt ${cycle.name}`}
                                className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#002b6b]"
                              >
                                <Edit className="size-4" />
                              </Link>
                            )}
                            <Link
                              href={`/dashboard/admission-cycles/${cycle.id}`}
                              title="Xem chi tiết đợt"
                              aria-label={`Xem chi tiết đợt ${cycle.name}`}
                              className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#002b6b]"
                            >
                              <Eye className="size-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Table Bottom Summary */}
            <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-right text-xs text-slate-500">
              Hiển thị <span className="font-semibold text-slate-900">{filteredCycles.length}</span>{' '}
              / <span className="font-semibold text-slate-900">{rawCycles.length}</span> đợt xét
              duyệt
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && filteredCycles.length === 0 && (
          <section className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center shadow-xs">
            <span className="grid size-12 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <CalendarDays aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {rawCycles.length ? 'Không có đợt xét duyệt phù hợp' : 'Chưa có đợt xét duyệt nào'}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
              {rawCycles.length
                ? 'Thử thay đổi từ khóa hoặc bộ lọc để tìm kiếm lại.'
                : 'Chủ nhiệm ngành hoặc Người phụ trách KSTN có thể nhấn "Tạo đợt xét duyệt" để tạo đợt mới.'}
            </p>
            {isFilterActive ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleResetFilters}
                className="mt-4 h-9 gap-1.5 border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="size-3.5" />
                Xóa bộ lọc
              </Button>
            ) : hasCreatePermission ? (
              <div className="mt-4">
                <Button
                  nativeButton={false}
                  render={<Link href="/dashboard/admission-cycles/new" />}
                  className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                >
                  <CalendarPlus className="mr-1.5 size-4" /> Tạo đợt xét duyệt ngay
                </Button>
              </div>
            ) : null}
          </section>
        )}
      </div>
    </main>
  );
}
