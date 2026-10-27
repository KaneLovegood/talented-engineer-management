'use client';

import {
  Award,
  Calendar,
  ChevronDown,
  Filter,
  GraduationCap,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { DateInput, isoToDisplay } from '@/components/ui/date-input';
import { cn } from '@/lib/utils';

export interface AchievementsFiltersProps {
  activeFiltersCount: number;
  allAchievementTypes: Array<{ id: string; name: string }>;
  evidenceFilter: string;
  isFetching: boolean;
  isFilterOpen: boolean;
  issuedFrom: string;
  issuedTo: string;
  onRefetchAll: () => void;
  onResetFilters: () => void;
  searchQuery: string;
  setEvidenceFilter: (val: string) => void;
  setIsFilterOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIssuedFrom: (val: string) => void;
  setIssuedTo: (val: string) => void;
  setSearchQuery: (val: string) => void;
  setTypeFilter: (val: string) => void;
  setYearFilter: (val: string) => void;
  typeFilter: string;
  yearFilter: string;
}

export function AchievementsFilters({
  activeFiltersCount,
  allAchievementTypes,
  evidenceFilter,
  isFetching,
  isFilterOpen,
  issuedFrom,
  issuedTo,
  onRefetchAll,
  onResetFilters,
  searchQuery,
  setEvidenceFilter,
  setIsFilterOpen,
  setIssuedFrom,
  setIssuedTo,
  setSearchQuery,
  setTypeFilter,
  setYearFilter,
  typeFilter,
  yearFilter,
}: AchievementsFiltersProps) {
  return (
    <>
      {/* Header row: Search, Filter & Refresh in one responsive row */}
      <div className="mb-3 flex items-center gap-2">
        {/* Search input: flex-1 to occupy all available space */}
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm thành tích, đơn vị..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-white pr-7 pl-8.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors outline-none placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:text-slate-600"
              title="Xóa tìm kiếm"
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        {/* Filter button */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsFilterOpen((prev) => !prev)}
          className={cn(
            'h-9 shrink-0 gap-1.5 rounded-xl border-slate-200 px-3 text-xs font-semibold shadow-2xs transition-colors',
            isFilterOpen || activeFiltersCount > 0
              ? 'border-blue-500/40 bg-blue-50 text-blue-600 hover:bg-blue-100/60'
              : 'bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
          )}
        >
          <Filter className="size-3.5" />
          <span>Bộ lọc</span>
          {activeFiltersCount > 0 && (
            <span className="flex size-4.5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
              {activeFiltersCount}
            </span>
          )}
        </Button>

        {/* Refresh button: icon-only on mobile, icon + text on sm+ */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isFetching}
          onClick={onRefetchAll}
          title="Làm mới dữ liệu"
          aria-label="Làm mới dữ liệu"
          className="h-9 shrink-0 gap-1.5 rounded-xl border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50 sm:px-3"
        >
          <RefreshCw
            aria-hidden="true"
            className={cn('size-3.5', isFetching && 'animate-spin text-blue-600')}
          />
          <span className="hidden sm:inline">Làm mới</span>
        </Button>
      </div>

      {/* Active Filter Chips */}
      {activeFiltersCount > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Đang lọc theo:</span>
          {searchQuery.trim() && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
              <span>Từ khóa:</span>
              <strong className="font-semibold text-blue-900">
                &quot;{searchQuery.trim()}&quot;
              </strong>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="ml-0.5 grid size-3.5 place-items-center rounded-full text-blue-600 hover:bg-blue-200"
                title="Bỏ tìm kiếm"
              >
                <X className="size-2.5" />
              </button>
            </span>
          )}
          {typeFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
              <span>Loại:</span>
              <strong className="font-semibold text-blue-900">
                {allAchievementTypes.find((t) => t.id === typeFilter)?.name || typeFilter}
              </strong>
              <button
                type="button"
                onClick={() => setTypeFilter('ALL')}
                className="ml-0.5 grid size-3.5 place-items-center rounded-full text-blue-600 hover:bg-blue-200"
                title="Bỏ lọc loại thành tích"
              >
                <X className="size-2.5" />
              </button>
            </span>
          )}
          {yearFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
              <span>Năm KSTN:</span>
              <strong className="font-semibold text-blue-900">Năm {yearFilter}</strong>
              <button
                type="button"
                onClick={() => setYearFilter('ALL')}
                className="ml-0.5 grid size-3.5 place-items-center rounded-full text-blue-600 hover:bg-blue-200"
                title="Bỏ lọc năm KSTN"
              >
                <X className="size-2.5" />
              </button>
            </span>
          )}
          {evidenceFilter !== 'ALL' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
              <span>Minh chứng:</span>
              <strong className="font-semibold text-blue-900">
                {evidenceFilter === 'HAS_EVIDENCE' ? 'Có minh chứng' : 'Chưa có minh chứng'}
              </strong>
              <button
                type="button"
                onClick={() => setEvidenceFilter('ALL')}
                className="ml-0.5 grid size-3.5 place-items-center rounded-full text-blue-600 hover:bg-blue-200"
                title="Bỏ lọc minh chứng"
              >
                <X className="size-2.5" />
              </button>
            </span>
          )}
          {(issuedFrom || issuedTo) && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
              <span>Thời gian:</span>
              <strong className="font-semibold text-blue-900">
                {issuedFrom ? isoToDisplay(issuedFrom) : '...'} —{' '}
                {issuedTo ? isoToDisplay(issuedTo) : '...'}
              </strong>
              <button
                type="button"
                onClick={() => {
                  setIssuedFrom('');
                  setIssuedTo('');
                }}
                className="ml-0.5 grid size-3.5 place-items-center rounded-full text-blue-600 hover:bg-blue-200"
                title="Bỏ lọc thời gian"
              >
                <X className="size-2.5" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={onResetFilters}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline"
          >
            Xóa tất cả bộ lọc
          </button>
        </div>
      )}

      {/* Collapsible Modern Filter Panel */}
      {isFilterOpen && (
        <div className="animate-in fade-in mb-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs duration-150 sm:p-4">
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {/* 1. Loại thành tích */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Award className="size-3.5 text-slate-400" />
                <span>Loại thành tích</span>
              </label>
              <div className="relative">
                <select
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                  className="h-10 w-full cursor-pointer appearance-none truncate rounded-xl border border-slate-200 bg-slate-50/80 pr-8 pl-3 text-xs font-medium text-slate-700 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 sm:text-sm"
                >
                  <option value="ALL">Tất cả loại thành tích</option>
                  {allAchievementTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            {/* 2. Năm KSTN */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <GraduationCap className="size-3.5 text-slate-400" />
                <span>Năm KSTN</span>
              </label>
              <div className="relative">
                <select
                  value={yearFilter}
                  onChange={(event) => setYearFilter(event.target.value)}
                  className="h-10 w-full cursor-pointer appearance-none truncate rounded-xl border border-slate-200 bg-slate-50/80 pr-8 pl-3 text-xs font-medium text-slate-700 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 sm:text-sm"
                >
                  <option value="ALL">Tất cả các năm</option>
                  <option value="1">Năm 1</option>
                  <option value="2">Năm 2</option>
                  <option value="3">Năm 3</option>
                  <option value="4">Năm 4</option>
                  <option value="5">Năm 5</option>
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            {/* 3. Tệp minh chứng */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Paperclip className="size-3.5 text-slate-400" />
                <span>Minh chứng</span>
              </label>
              <div className="relative">
                <select
                  value={evidenceFilter}
                  onChange={(event) => setEvidenceFilter(event.target.value)}
                  className="h-10 w-full cursor-pointer appearance-none truncate rounded-xl border border-slate-200 bg-slate-50/80 pr-8 pl-3 text-xs font-medium text-slate-700 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 sm:text-sm"
                >
                  <option value="ALL">Tất cả</option>
                  <option value="HAS_EVIDENCE">Có tệp đính kèm</option>
                  <option value="NO_EVIDENCE">Chưa có tệp</option>
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            {/* 4. Từ ngày */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Calendar className="size-3.5 text-slate-400" />
                <span>Từ ngày cấp</span>
              </label>
              <DateInput
                value={issuedFrom}
                onChange={(val) => setIssuedFrom(val)}
                placeholder="dd/mm/yyyy"
                className="!h-10 !rounded-xl !border-slate-200 !bg-slate-50/80 !pl-3 text-xs font-medium !text-slate-700 hover:!border-slate-300 focus:!border-blue-500 focus:!bg-white focus:!ring-2 focus:!ring-blue-500/20 sm:text-sm"
              />
            </div>

            {/* 5. Đến ngày */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Calendar className="size-3.5 text-slate-400" />
                <span>Đến ngày cấp</span>
              </label>
              <DateInput
                value={issuedTo}
                onChange={(val) => setIssuedTo(val)}
                placeholder="dd/mm/yyyy"
                className="!h-10 !rounded-xl !border-slate-200 !bg-slate-50/80 !pl-3 text-xs font-medium !text-slate-700 hover:!border-slate-300 focus:!border-blue-500 focus:!bg-white focus:!ring-2 focus:!ring-blue-500/20 sm:text-sm"
              />
            </div>
          </div>

          {/* Reset button inside panel if active */}
          {activeFiltersCount > 0 && (
            <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-xs text-slate-500">
                Đang áp dụng{' '}
                <strong className="font-semibold text-slate-700">{activeFiltersCount}</strong> bộ
                lọc
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onResetFilters}
                className="h-8 gap-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <RotateCcw className="size-3.5" />
                <span>Đặt lại bộ lọc</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
