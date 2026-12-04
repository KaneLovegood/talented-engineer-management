'use client';

import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  Plus,
  Upload,
} from 'lucide-react';
import { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import {
  DriveLockedFilterChip,
  DriveResetFilterButton,
  DriveSearchInput,
} from '@/components/ui/drive-toolbar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ViewModeSwitch } from '@/components/ui/view-mode-switch';

import type { MajorStudentsViewModel } from '../hooks/use-major-students-view';

const COMPACT_FILTER_CLASS =
  'xl:[&>span:first-child]:max-w-[110px] 2xl:[&>span:first-child]:max-w-[155px]';

export function MajorStudentsFilterBar({ vm }: { vm: MajorStudentsViewModel }) {
  const {
    availableFaculties,
    availableMajors,
    canManageStudents,
    cohortOptions,
    effectiveSelectedFacultyCode,
    effectiveSelectedMajorCode,
    exportableMajor,
    handleExportExcel,
    handleResetFilters,
    isExporting,
    isFacultyLocked,
    isFilterActive,
    isMajorLocked,
    manageableMajors,
    search,
    selectedCohort,
    setIsCreateModalOpen,
    setIsImportModalOpen,
    setSearch,
    setSelectedCohort,
    setSelectedFacultyCode,
    setSelectedMajorCode,
    setViewMode,
    viewMode,
  } = vm;

  const facultyFilterOptions = useMemo<DriveFilterOption[]>(
    () => availableFaculties.map((f) => ({ code: f.code, name: `${f.name} (${f.code})` })),
    [availableFaculties],
  );

  const majorFilterOptions = useMemo<DriveFilterOption[]>(
    () => availableMajors.map((m) => ({ code: m.code, name: `${m.name} (${m.code})` })),
    [availableMajors],
  );

  const cohortFilterOptions = useMemo<DriveFilterOption[]>(
    () => cohortOptions.map((cohort) => ({ code: cohort, name: cohort })),
    [cohortOptions],
  );

  const lockedFacultyLabel =
    availableFaculties.find((f) => f.code === effectiveSelectedFacultyCode)?.name ??
    availableFaculties[0]?.name ??
    effectiveSelectedFacultyCode;

  const lockedMajorLabel =
    availableMajors.find((m) => m.code === effectiveSelectedMajorCode)?.name ??
    availableMajors[0]?.name ??
    'Ngành của bạn';

  const canAddOrImport = canManageStudents && manageableMajors.length > 0;

  return (
    <section
      aria-label="Bộ lọc sinh viên theo ngành"
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2.5 xl:flex xl:flex-nowrap xl:items-center xl:gap-2.5"
    >
      {/* Ô tìm kiếm: Hàng 1 trái (< xl) | Khối đầu bên trái (>= xl) */}
      <div className="col-start-1 row-start-1 min-w-0 sm:max-w-sm xl:max-w-[270px] xl:min-w-[160px] xl:flex-1 2xl:max-w-[340px]">
        <DriveSearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo MSSV, họ tên, lớp hoặc email..."
          ariaLabel="Tìm kiếm sinh viên theo ngành"
          className="sm:max-w-none md:max-w-none"
        />
      </div>

      {/* Bộ lọc Khoa / Ngành / Khóa: Hàng 2 toàn chiều rộng (< xl) | Nối liền Search 1 hàng (>= xl) */}
      <div className="no-scrollbar col-span-2 row-start-2 flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible xl:shrink-0 xl:flex-nowrap xl:overflow-visible">
        {isFacultyLocked ? (
          <DriveLockedFilterChip
            title="Phạm vi vai trò được cố định theo khoa của bạn"
            className="xl:[&>span]:max-w-[120px] 2xl:[&>span]:max-w-[155px]"
          >
            {lockedFacultyLabel}
          </DriveLockedFilterChip>
        ) : (
          <DriveFilterDropdown
            label="Khoa"
            allLabel="Tất cả khoa"
            value={effectiveSelectedFacultyCode}
            options={facultyFilterOptions}
            onSelect={setSelectedFacultyCode}
            className={COMPACT_FILTER_CLASS}
          />
        )}

        {isMajorLocked ? (
          <DriveLockedFilterChip
            title="Phạm vi vai trò được cố định theo ngành của bạn"
            className="xl:[&>span]:max-w-[120px] 2xl:[&>span]:max-w-[155px]"
          >
            {lockedMajorLabel}
          </DriveLockedFilterChip>
        ) : (
          <DriveFilterDropdown
            label="Ngành"
            allLabel="Tất cả ngành"
            value={effectiveSelectedMajorCode}
            options={majorFilterOptions}
            onSelect={setSelectedMajorCode}
            className={COMPACT_FILTER_CLASS}
          />
        )}

        <DriveFilterDropdown
          label="Khóa"
          allLabel="Tất cả khóa"
          value={selectedCohort}
          options={cohortFilterOptions}
          onSelect={setSelectedCohort}
        />

        {isFilterActive ? (
          <DriveResetFilterButton
            label="Xóa lọc"
            onClick={handleResetFilters}
            className="px-2.5"
          />
        ) : null}
      </div>

      {/* Nhóm thao tác phải: Hàng 1 phải (< xl) | Đẩy sát mép phải (>= xl) */}
      <div className="col-start-2 row-start-1 flex shrink-0 items-center gap-2 justify-self-end xl:ml-auto">
        {canAddOrImport ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              disabled={isExporting}
              aria-label="Thao tác Excel"
              title="Nhập hoặc xuất danh sách Excel"
              className="border-line-strong/85 bg-drive-surface text-fg hover:bg-surface-2 focus-visible:ring-accent/35 inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap shadow-2xs transition-colors outline-none focus-visible:ring-2 disabled:opacity-60 sm:px-3.5 sm:text-sm"
            >
              {isExporting ? (
                <LoaderCircle className="size-4 animate-spin text-emerald-600" aria-hidden="true" />
              ) : (
                <FileSpreadsheet
                  className="size-4 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              )}
              <span className="hidden sm:inline">Excel</span>
              <ChevronDown className="hidden size-3.5 opacity-60 sm:inline" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="bottom"
              align="end"
              className="w-52 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl dark:border-neutral-700 dark:bg-[#1e1f20]"
            >
              <DropdownMenuItem
                onClick={() => setIsImportModalOpen(true)}
                className="rounded-xl px-3 py-2 text-xs sm:text-sm"
              >
                <Upload
                  className="size-4 shrink-0 text-slate-500 dark:text-neutral-400"
                  aria-hidden="true"
                />
                <span>Nhập từ Excel (.xlsx)</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isExporting}
                onClick={() => void handleExportExcel()}
                className="rounded-xl px-3 py-2 text-xs sm:text-sm"
              >
                <Download
                  className="size-4 shrink-0 text-slate-500 dark:text-neutral-400"
                  aria-hidden="true"
                />
                <span>Xuất danh sách Excel</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            disabled={isExporting}
            onClick={() => void handleExportExcel()}
            className="h-9 px-3 sm:px-3.5"
            title={
              exportableMajor
                ? `Xuất danh sách sinh viên ngành ${exportableMajor.name}`
                : 'Chọn 1 ngành cụ thể để xuất Excel'
            }
          >
            {isExporting ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="size-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Xuất Excel</span>
          </Button>
        )}

        {canAddOrImport ? (
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill-sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="h-9 px-3 shadow-2xs sm:px-4"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span className="sm:hidden">Thêm</span>
            <span className="hidden sm:inline">Thêm sinh viên</span>
          </Button>
        ) : null}

        <ViewModeSwitch
          label="Chế độ hiển thị sinh viên"
          value={viewMode}
          onChange={setViewMode}
          className="hidden sm:flex"
        />
      </div>
    </section>
  );
}
