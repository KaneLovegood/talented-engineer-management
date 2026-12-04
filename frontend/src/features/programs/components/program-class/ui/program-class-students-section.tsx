'use client';

import { Button } from '@/components/ui/button';
import { DriveFilterDropdown } from '@/components/ui/drive-filter-dropdown';
import {
  MaterialDownloadIcon,
  MaterialGroupIcon,
  MaterialRefreshIcon,
  MaterialReplayIcon,
  MaterialSearchIcon,
} from '@/components/ui/material-icons';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { usePersistentViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';
import type { CycleProposalCandidate } from '@/features/admission-cycles/types/admission-cycle.types';
import type { ClassStudent } from '@/features/programs/types/programs.types';
import { cn } from '@/lib/utils';

import {
  type ClassStudentSortColumn,
  CONTACT_FILTER_OPTIONS,
  type ContactFilter,
  type SortDirection,
} from '../lib/program-class-helpers';
import { ProgramClassStudentCards } from './program-class-student-cards';
import { ProgramClassStudentTable } from './program-class-student-table';

interface ProgramClassStudentsSectionProps {
  candidateByStudentCodeMap: Map<string, CycleProposalCandidate>;
  canExport?: boolean;
  canManageStudents: boolean;
  contactFilter: ContactFilter;
  hasOtherClasses: boolean;
  isFetching: boolean;
  isLoading: boolean;
  isPreparingExport?: boolean;
  isSearching: boolean;
  onContactFilterChange: (value: ContactFilter) => void;
  onEditStudent: (student: ClassStudent) => void;
  onInspectStudent: (student: ClassStudent) => void;
  onMoveStudent: (student: ClassStudent) => void;
  onOpenExportPdf?: () => void | Promise<void>;
  onRefresh: () => void;
  onRemoveStudent: (student: ClassStudent) => void;
  onResetFilters: () => void;
  onSearchChange: (value: string) => void;
  onSort: (column: ClassStudentSortColumn) => void;
  page: number;
  pageLimit: number;
  rawStudentsCount: number;
  searchQuery: string;
  sortColumn: ClassStudentSortColumn | null;
  sortDirection: SortDirection;
  students: ClassStudent[];
  totalCount: number;
}

/**
 * Class student roster section designed with Google Drive M3 layered containers,
 * single-row search/filter toolbar, list/grid switcher, and mobile-first cards.
 */
export function ProgramClassStudentsSection({
  candidateByStudentCodeMap,
  canExport = false,
  canManageStudents,
  contactFilter,
  hasOtherClasses,
  isFetching,
  isLoading,
  isPreparingExport = false,
  isSearching,
  onContactFilterChange,
  onEditStudent,
  onInspectStudent,
  onMoveStudent,
  onOpenExportPdf,
  onRefresh,
  onRemoveStudent,
  onResetFilters,
  onSearchChange,
  onSort,
  page,
  pageLimit,
  rawStudentsCount,
  searchQuery,
  sortColumn,
  sortDirection,
  students,
  totalCount,
}: ProgramClassStudentsSectionProps) {
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_class_students', 'list');
  const hasActiveFilters = searchQuery.trim() !== '' || contactFilter !== 'ALL';

  return (
    <section
      aria-labelledby="class-students-heading"
      className="space-y-4 border-t border-slate-200/80 pt-5 dark:border-neutral-800"
    >
      {/* Section Header + Refresh + List/Grid View Switcher */}
      <div className="flex items-center justify-between gap-3">
        <h2
          id="class-students-heading"
          className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-neutral-100"
        >
          <span>Danh sách sinh viên</span>
          <span
            title={`${totalCount} sinh viên`}
            className="bg-accent-soft text-accent inline-flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-xs font-bold tabular-nums"
          >
            {totalCount}
          </span>
        </h2>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {canExport && onOpenExportPdf ? (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={() => void onOpenExportPdf()}
              disabled={isPreparingExport || totalCount === 0}
              title="Xuất danh sách sinh viên lớp ra PDF"
              className="h-8.5 px-2.5 sm:px-3.5"
            >
              <MaterialDownloadIcon className="text-drive-blue size-4 dark:text-blue-300" />
              <span>{isPreparingExport ? 'Đang tải...' : 'Xuất PDF'}</span>
            </Button>
          ) : null}

          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            onClick={onRefresh}
            disabled={isFetching}
            title="Làm mới danh sách"
            aria-label="Làm mới danh sách sinh viên"
            className="size-8.5 px-0 sm:h-8.5 sm:w-auto sm:px-3.5"
          >
            <MaterialRefreshIcon className={cn('size-4', isFetching && 'animate-spin')} />
            <span className="hidden sm:inline">Làm mới</span>
          </Button>

          <ViewModeSwitch
            compact
            label="Chế độ hiển thị danh sách sinh viên"
            value={viewMode}
            onChange={setViewMode}
            className="hidden sm:flex"
          />
        </div>
      </div>

      {/* Single-Row Google Drive Command Bar: Tonal Search Pill + Contact Filter + Reset */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:max-w-xs sm:min-w-[220px] sm:flex-1 md:max-w-sm">
            <MaterialSearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500 dark:text-neutral-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Tìm theo MSSV hoặc họ tên..."
              aria-label="Tìm kiếm sinh viên trong lớp"
              className="bg-drive-card/85 hover:bg-drive-card focus:border-accent/40 focus:ring-accent/15 h-9 w-full rounded-full border border-transparent pr-4 pl-9.5 text-xs text-slate-900 transition-all outline-none placeholder:text-slate-500 focus:bg-white focus:shadow-xs focus:ring-2 sm:h-8.5 sm:text-sm dark:bg-neutral-800/75 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:focus:border-blue-500/40 dark:focus:bg-neutral-900"
            />
          </div>

          <div className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible">
            <DriveFilterDropdown
              label="Thông tin liên lạc"
              allLabel="Tất cả thông tin liên lạc"
              value={contactFilter}
              options={CONTACT_FILTER_OPTIONS}
              onSelect={(value) => onContactFilterChange(value as ContactFilter)}
              className="min-w-0 flex-1 justify-between sm:min-w-[180px] sm:flex-none"
            />

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={onResetFilters}
                aria-label="Xóa bộ lọc"
                title="Xóa bộ lọc"
                className="text-accent hover:text-accent-strong hover:bg-accent-soft/40 inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3"
              >
                <MaterialReplayIcon className="size-3.5" />
                <span className="hidden sm:inline">Xóa bộ lọc</span>
              </button>
            ) : null}

            {hasActiveFilters ? (
              <span className="ml-auto shrink-0 text-xs font-medium whitespace-nowrap text-slate-500 tabular-nums sm:hidden dark:text-neutral-400">
                {students.length}/{rawStudentsCount}
              </span>
            ) : null}
          </div>
        </div>

        {hasActiveFilters ? (
          <span className="hidden shrink-0 text-xs font-medium text-slate-500 tabular-nums sm:inline dark:text-neutral-400">
            {students.length} / {rawStudentsCount} sinh viên
          </span>
        ) : null}
      </div>

      {isSearching ? (
        <div className="bg-accent/10 h-0.5 w-full overflow-hidden rounded-full">
          <div className="bg-accent h-full w-1/3 animate-[pulse_1s_ease-in-out_infinite]" />
        </div>
      ) : null}

      {/* Content Area: Loading -> Empty -> Cards / Desktop Table */}
      {isLoading ? (
        <>
          <div className="space-y-2.5 sm:hidden">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-drive-card animate-pulse space-y-3 rounded-2xl p-4 dark:bg-neutral-800/60"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-full bg-slate-200 dark:bg-neutral-700" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-36 rounded bg-slate-200 dark:bg-neutral-700" />
                    <div className="h-3 w-20 rounded bg-slate-200/80 dark:bg-neutral-700/80" />
                  </div>
                </div>
                <div className="h-3 w-48 rounded bg-slate-200/80 dark:bg-neutral-700/80" />
              </div>
            ))}
          </div>
          <div className="hidden overflow-hidden rounded-t-2xl sm:block">
            <table className="w-full border-collapse">
              <tbody>
                <TableRowsSkeleton columns={7} rows={5} />
              </tbody>
            </table>
          </div>
        </>
      ) : students.length === 0 ? (
        <div className="bg-drive-card/55 flex flex-col items-center justify-center rounded-2xl p-8 text-center sm:p-12 dark:bg-neutral-800/40">
          <div
            aria-hidden="true"
            className="bg-drive-blue-container text-drive-blue mb-3 flex size-14 items-center justify-center rounded-2xl shadow-2xs"
          >
            <MaterialGroupIcon className="size-7" />
          </div>
          <h3 className="text-fg text-base font-bold">
            {hasActiveFilters
              ? 'Không tìm thấy sinh viên phù hợp'
              : 'Chưa có sinh viên nào trong lớp'}
          </h3>
          <p className="text-fg-muted mt-1 max-w-md text-xs leading-relaxed sm:text-sm">
            {hasActiveFilters
              ? 'Thử thay đổi từ khóa hoặc xóa bộ lọc để xem toàn bộ danh sách sinh viên.'
              : 'Lớp hiện tại chưa có sinh viên trúng tuyển nào được xếp vào.'}
          </p>
          {hasActiveFilters ? (
            <div className="mt-4">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={onResetFilters}
              >
                <MaterialReplayIcon className="size-3.5" />
                <span>Xóa bộ lọc</span>
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <ProgramClassStudentCards
            candidateByStudentCodeMap={candidateByStudentCodeMap}
            canManageStudents={canManageStudents}
            hasOtherClasses={hasOtherClasses}
            onEdit={onEditStudent}
            onInspect={onInspectStudent}
            onMove={onMoveStudent}
            onRemove={onRemoveStudent}
            page={page}
            pageLimit={pageLimit}
            students={students}
            viewMode={viewMode}
          />

          {viewMode === 'list' ? (
            <ProgramClassStudentTable
              candidateByStudentCodeMap={candidateByStudentCodeMap}
              canManageStudents={canManageStudents}
              hasOtherClasses={hasOtherClasses}
              isFetching={isFetching}
              onEdit={onEditStudent}
              onInspect={onInspectStudent}
              onMove={onMoveStudent}
              onRemove={onRemoveStudent}
              onSort={onSort}
              page={page}
              pageLimit={pageLimit}
              sortColumn={sortColumn}
              sortDirection={sortDirection}
              students={students}
            />
          ) : null}
        </>
      )}
    </section>
  );
}
