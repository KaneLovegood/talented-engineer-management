'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Plus, RotateCcw, Search } from 'lucide-react';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import {
  AdmissionCyclesTable,
  type CycleSortField,
} from '@/features/admission-cycles/components/admission-cycles-table';
import { paginatedAdmissionCyclesQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycleStatus,
  type AdmissionCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';

export type CycleTabKey = AdmissionCycleStatus | 'ALL' | 'PAUSED';

const cycleStatusTabs: Array<{
  dotColor: string | null;
  key: CycleTabKey;
  label: string;
}> = [
  { dotColor: null, key: 'ALL', label: 'Tất cả' },
  { dotColor: 'bg-amber-500', key: 'DRAFT', label: 'Bản nháp' },
  { dotColor: 'bg-emerald-500', key: 'IN_PROGRESS', label: 'Đang diễn ra' },
  { dotColor: 'bg-rose-500', key: 'PAUSED', label: 'Tạm dừng' },
  { dotColor: 'bg-slate-400', key: 'ENDED', label: 'Đã kết thúc' },
];

export function AdmissionCyclesView() {
  const { canCreate, canDelete, canRead, canUpdate, user } = useRbac();
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasCreatePermission = canCreate('PROGRAM_CYCLE') || canCreate('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');
  const hasDeletePermission =
    canDelete('PROGRAM_CYCLE') ||
    (user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false) ||
    (user?.roleCodes?.includes('MAJOR_HEAD') ?? false);

  const [selectedCohort, setSelectedCohort] = useState<string>('ALL');
  const [selectedProgram, setSelectedProgram] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<CycleTabKey>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const programsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: hasReadPermission,
  });
  const ITEMS_PER_PAGE = 20;
  const [page, setPage] = useState<number>(1);

  const queryStatus: AdmissionCycleStatus | undefined =
    activeTab === 'ALL' ? undefined : activeTab === 'PAUSED' ? 'IN_PROGRESS' : activeTab;

  const cyclesQuery = useQuery(
    paginatedAdmissionCyclesQueryOptions(
      {
        cohort: selectedCohort === 'ALL' ? undefined : selectedCohort,
        limit: ITEMS_PER_PAGE,
        page,
        programId: selectedProgram === 'ALL' ? undefined : selectedProgram,
        q: searchQuery.trim() || undefined,
        status: queryStatus,
        type: selectedType === 'ALL' ? undefined : (selectedType as AdmissionCycleType),
      },
      hasReadPermission,
    ),
  );

  const programs = programsQuery.data ?? [];
  const programMap = useMemo(() => new Map(programs.map((p) => [p.id, p])), [programs]);

  const rawCycles = useMemo(() => cyclesQuery.data?.items ?? [], [cyclesQuery.data?.items]);
  const cycles = useMemo(() => {
    if (activeTab === 'PAUSED') {
      return rawCycles.filter((c) => Boolean(c.intakePaused));
    }
    if (activeTab === 'IN_PROGRESS') {
      return rawCycles.filter((c) => !c.intakePaused);
    }
    return rawCycles;
  }, [rawCycles, activeTab]);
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
    selectedType !== 'ALL' ||
    activeTab !== 'ALL';

  const handleResetFilters = () => {
    setPage(1);
    setActiveTab('ALL');
    setSearchQuery('');
    setSelectedCohort('ALL');
    setSelectedProgram('ALL');
    setSelectedType('ALL');
  };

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
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-accent text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {statusTab.dotColor && (
                      <span
                        className={`size-1.5 rounded-full ${
                          isSelected ? 'bg-white' : statusTab.dotColor
                        }`}
                      />
                    )}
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

        {/* Data Table View */}
        <AdmissionCyclesTable
          canDeletePermission={hasDeletePermission}
          canUpdatePermission={hasUpdatePermission}
          cycles={sortedCycles}
          hasActiveFilters={isFilterActive}
          isFetching={cyclesQuery.isFetching}
          isLoading={isLoading}
          onPageChange={(newPage) => setPage(newPage)}
          onResetFilters={handleResetFilters}
          onSort={handleSort}
          page={page}
          pageSize={ITEMS_PER_PAGE}
          programMap={programMap}
          sortDirection={sortDirection}
          sortField={sortField}
          totalPages={totalPages}
        />
      </div>
    </main>
  );
}
