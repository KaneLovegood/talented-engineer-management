'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Edit,
  ExternalLink,
  Eye,
  FileText,
  LayoutGrid,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  StopCircle,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  AdmissionCycleStatusBadge,
  IntakePausedBadge,
} from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { paginatedAdmissionCyclesQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycleStatus,
  type AdmissionCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { formatDateTime } from '@/lib/utils';

const cycleStatusTabs = [
  { icon: LayoutGrid, key: 'ALL', label: 'Tất cả' },
  { icon: FileText, key: 'DRAFT', label: 'Bản nháp' },
  { icon: PlayCircle, key: 'IN_PROGRESS', label: 'Đang diễn ra' },
  { icon: StopCircle, key: 'ENDED', label: 'Đã kết thúc' },
] as const;

export function AdmissionCyclesView() {
  const { canCreate, canRead, canUpdate } = useRbac();
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasCreatePermission = canCreate('PROGRAM_CYCLE') || canCreate('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');

  const [selectedCohort, setSelectedCohort] = useState<string>('ALL');
  const [selectedProgram, setSelectedProgram] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<AdmissionCycleStatus | 'ALL'>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const programsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: hasReadPermission,
  });
  const ITEMS_PER_PAGE = 20;
  const [page, setPage] = useState<number>(1);

  const cyclesQuery = useQuery(
    paginatedAdmissionCyclesQueryOptions(
      {
        cohort: selectedCohort === 'ALL' ? undefined : selectedCohort,
        limit: ITEMS_PER_PAGE,
        page,
        programId: selectedProgram === 'ALL' ? undefined : selectedProgram,
        q: searchQuery.trim() || undefined,
        status: activeTab === 'ALL' ? undefined : activeTab,
        type: selectedType === 'ALL' ? undefined : (selectedType as AdmissionCycleType),
      },
      hasReadPermission,
    ),
  );

  const programs = programsQuery.data ?? [];
  const programMap = useMemo(() => new Map(programs.map((p) => [p.id, p])), [programs]);

  const cycles = useMemo(() => cyclesQuery.data?.items ?? [], [cyclesQuery.data?.items]);
  const totalPages = cyclesQuery.data?.pagination?.totalPages ?? 1;

  const cohortOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of programs) {
      if (p.entryCohortCode) {
        const val = p.entryCohortCode.trim().toUpperCase();
        set.add(val.startsWith('K') ? val : `K${val}`);
      }
    }
    for (const c of cycles) {
      const match = c.name?.match(/K\d+/i);
      if (match) {
        set.add(match[0].toUpperCase());
      }
    }
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
  }, [programs, cycles]);

  React.useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedCohort, selectedProgram, activeTab, selectedType]);

  React.useEffect(() => {
    if (page > totalPages && totalPages > 0) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const isFilterActive =
    Boolean(searchQuery.trim()) ||
    selectedCohort !== 'ALL' ||
    selectedProgram !== 'ALL' ||
    selectedType !== 'ALL';

  const handleResetFilters = () => {
    setPage(1);
    setSearchQuery('');
    setSelectedCohort('ALL');
    setSelectedProgram('ALL');
    setSelectedType('ALL');
  };

  type CycleSortField = 'code' | 'name' | 'type' | 'cohort' | 'deadline' | 'status';
  const [sortField, setSortField] = useState<CycleSortField>('deadline');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const handleSort = (field: CycleSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: CycleSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  const sortedCycles = useMemo(() => {
    return [...cycles].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'code') {
        const codeA = programMap.get(a.programId)?.code ?? '';
        const codeB = programMap.get(b.programId)?.code ?? '';
        cmp = codeA.localeCompare(codeB, 'vi');
      } else if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, 'vi');
      } else if (sortField === 'type') {
        cmp = (REVIEW_CYCLE_TYPE_LABELS[a.type] || a.type).localeCompare(
          REVIEW_CYCLE_TYPE_LABELS[b.type] || b.type,
          'vi',
        );
      } else if (sortField === 'cohort') {
        const cA = programMap.get(a.programId)?.entryCohortCode ?? '';
        const cB = programMap.get(b.programId)?.entryCohortCode ?? '';
        cmp = cA.localeCompare(cB, 'vi');
      } else if (sortField === 'deadline') {
        const dateA = a.applicationEndAt ? new Date(a.applicationEndAt).getTime() : 0;
        const dateB = b.applicationEndAt ? new Date(b.applicationEndAt).getTime() : 0;
        cmp = dateA - dateB;
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [cycles, sortField, sortDirection, programMap]);

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  const isLoading = cyclesQuery.isPending || programsQuery.isPending;

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={CalendarDays}
          title="Đợt xét tuyển KSTN"
          subtitle="Quản lý kế hoạch, chỉ tiêu và thời hạn các đợt tuyển sinh Kỹ sư Tài năng"
          actions={
            hasCreatePermission ? (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/admission-cycles/new" />}
                title="Tạo đợt xét tuyển"
                aria-label="Tạo đợt xét tuyển"
                className="bg-accent hover:bg-accent-strong flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
              >
                <Plus className="size-3.5" />
                <span>Tạo đợt xét tuyển</span>
              </Button>
            ) : null
          }
        />

        {/* Unified Filter Card */}
        <section className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
              {cycleStatusTabs.map((statusTab) => {
                const Icon = statusTab.icon;
                const isSelected = activeTab === statusTab.key;
                return (
                  <button
                    key={statusTab.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setPage(1);
                      setActiveTab(statusTab.key);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    <span>{statusTab.label}</span>
                  </button>
                );
              })}
            </div>

            {isFilterActive && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-accent flex cursor-pointer items-center gap-1 text-xs font-medium hover:underline"
              >
                <RotateCcw className="size-3" /> Xóa bộ lọc
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-2.5 sm:grid-cols-2 lg:grid-cols-12">
            {/* Search Input */}
            <div className="relative sm:col-span-2 lg:col-span-3">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên đợt, năm học, mã CT..."
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
              />
            </div>

            {/* Program Select */}
            <div className="lg:col-span-3">
              <select
                value={selectedProgram}
                onChange={(e) => setSelectedProgram(e.target.value)}
                aria-label="Lọc theo chương trình"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả chương trình</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Cohort Select */}
            <div className="lg:col-span-3">
              <select
                value={selectedCohort}
                onChange={(e) => setSelectedCohort(e.target.value)}
                aria-label="Lọc theo khóa"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả khóa</option>
                {cohortOptions.map((c) => (
                  <option key={c} value={c}>
                    {c.startsWith('K') || c.startsWith('k') ? c.toUpperCase() : `K${c}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Cycle Type Select */}
            <div className="lg:col-span-3">
              <select
                id="cycle-type-filter"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                aria-label="Lọc theo loại đợt"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả loại đợt</option>
                {(Object.keys(REVIEW_CYCLE_TYPE_LABELS) as AdmissionCycleType[]).map((value) => (
                  <option key={value} value={value}>
                    {REVIEW_CYCLE_TYPE_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Data Table View (Minimalist Design Matching Programs) */}
        {isLoading && <TableSkeleton rows={5} label="Đang tải danh sách đợt xét duyệt..." />}

        {!isLoading && cycles.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="w-12 px-4 py-3 text-center">
                      STT
                    </th>
                    <th
                      scope="col"
                      onClick={() => handleSort('code')}
                      className="group w-36 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                    >
                      Mã {renderSortIcon('code')}
                    </th>
                    <th
                      scope="col"
                      onClick={() => handleSort('name')}
                      className="group min-w-[220px] cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                    >
                      Tên {renderSortIcon('name')}
                    </th>
                    <th
                      scope="col"
                      onClick={() => handleSort('type')}
                      className="group min-w-[140px] cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                    >
                      Loại đợt {renderSortIcon('type')}
                    </th>
                    <th
                      scope="col"
                      onClick={() => handleSort('cohort')}
                      className="group w-32 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                    >
                      Khóa {renderSortIcon('cohort')}
                    </th>
                    <th
                      scope="col"
                      onClick={() => handleSort('deadline')}
                      className="group w-40 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                    >
                      Hạn nhận hồ sơ {renderSortIcon('deadline')}
                    </th>
                    <th
                      scope="col"
                      onClick={() => handleSort('status')}
                      className="group w-36 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                    >
                      Trạng thái {renderSortIcon('status')}
                    </th>
                    <th scope="col" className="w-36 px-4 py-3 text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedCycles.map((cycle, index) => {
                    const program = programMap.get(cycle.programId);
                    const isSupplementary = cycle.roundNumber > 1;
                    const canEditCycle = hasUpdatePermission && cycle.status === 'DRAFT';
                    const cohortLabel = program?.entryCohortCode
                      ? program.entryCohortCode.startsWith('K') ||
                        program.entryCohortCode.startsWith('k')
                        ? program.entryCohortCode.toUpperCase()
                        : `K${program.entryCohortCode}`
                      : '—';

                    return (
                      <tr key={cycle.id} className="bg-surface">
                        {/* STT */}
                        <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                          {(page - 1) * ITEMS_PER_PAGE + index + 1}
                        </td>

                        {/* Mã chương trình */}
                        <td className="px-4 py-3.5">
                          {cycle.programId ? (
                            <Link
                              href={`/dashboard/programs/${cycle.programId}`}
                              className="hover:text-accent inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-900 hover:underline"
                              title="Xem chương trình KSTN"
                            >
                              <span>{program?.code ?? '—'}</span>
                              <ExternalLink className="size-2.5 text-slate-400" />
                            </Link>
                          ) : (
                            <span className="font-mono text-xs font-semibold text-slate-900">
                              {program?.code ?? '—'}
                            </span>
                          )}
                        </td>

                        {/* Tên đợt xét duyệt */}
                        <td className="px-4 py-3.5">
                          <Link
                            href={`/dashboard/admission-cycles/${cycle.id}/applications`}
                            className="hover:text-accent font-semibold text-slate-900 transition-colors hover:underline"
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
                          <div className="flex flex-col items-start gap-1">
                            <AdmissionCycleStatusBadge status={cycle.status} variant="dot" />
                            {cycle.status === 'IN_PROGRESS' && cycle.intakePaused && (
                              <IntakePausedBadge />
                            )}
                          </div>
                        </td>

                        {/* Thao tác */}
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/dashboard/admission-cycles/${cycle.id}/applications`}
                              title="Danh sách hồ sơ ứng tuyển"
                              aria-label={`Danh sách hồ sơ ứng tuyển đợt ${cycle.name}`}
                              className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                            >
                              <Users className="size-4" />
                            </Link>
                            {canEditCycle && (
                              <Link
                                href={`/dashboard/admission-cycles/${cycle.id}/edit`}
                                title="Chỉnh sửa đợt xét duyệt"
                                aria-label={`Chỉnh sửa đợt ${cycle.name}`}
                                className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                              >
                                <Edit className="size-4" />
                              </Link>
                            )}
                            <Link
                              href={`/dashboard/admission-cycles/${cycle.id}`}
                              title="Xem chi tiết đợt"
                              aria-label={`Xem chi tiết đợt ${cycle.name}`}
                              className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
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

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={(newPage) => setPage(newPage)}
                variant="bordered"
              />
            )}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && cycles.length === 0 && (
          <section className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center shadow-xs">
            <span className="bg-accent-soft text-accent grid size-12 place-items-center rounded-full">
              <CalendarDays aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {isFilterActive ? 'Không có đợt xét duyệt phù hợp' : 'Chưa có đợt xét duyệt nào'}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
              {isFilterActive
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
                  className="bg-accent hover:bg-accent-strong text-white"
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
