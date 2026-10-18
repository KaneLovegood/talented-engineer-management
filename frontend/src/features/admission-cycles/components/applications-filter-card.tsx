'use client';

import { Award, Check, FileCheck, Filter, RotateCcw, Search, Users, X } from 'lucide-react';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export type SortDimension = 'name' | 'score' | 'submittedAt' | 'criterion' | 'criterionAttr' | null;

export interface CriterionFilterItem {
  code: string;
  name: string;
  isMandatory?: boolean;
}

export interface ApplicationsFilterCardProps {
  activeCycleTab?: 'APPLICATIONS' | 'CRITERIA_APPRAISAL';
  appListTab?: 'PENDING' | 'DECIDED';
  pendingCount?: number;
  decidedCount?: number;
  onActiveCycleTabChange?: (tab: 'APPLICATIONS' | 'CRITERIA_APPRAISAL') => void;
  onAppListTabChange?: (tab: 'PENDING' | 'DECIDED') => void;

  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;

  methodFilter?: string;
  onMethodChange?: (method: string) => void;
  showMethodFilter?: boolean;

  sortDimension: SortDimension;
  onSelectSortDimension: (dimension: SortDimension) => void;

  criteria?: CriterionFilterItem[];
  isCriteriaLoading?: boolean;
  criterionFilterCode?: string;
  onCriterionFilterCodeChange?: (code: string) => void;
  onClearCriterionSelection?: () => void;

  isFilterActive: boolean;
  onResetFilters: () => void;
  activeFilterCount?: number;

  criterionScopeNotice?: string;
  className?: string;
}

export function ApplicationsFilterCard({
  activeCycleTab = 'APPLICATIONS',
  appListTab = 'PENDING',
  pendingCount,
  decidedCount,
  onActiveCycleTabChange,
  onAppListTabChange,
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Tìm theo MSSV, họ tên sinh viên...',
  methodFilter = 'ALL',
  onMethodChange,
  showMethodFilter = true,
  sortDimension,
  onSelectSortDimension,
  criteria = [],
  isCriteriaLoading = false,
  criterionFilterCode = 'ALL',
  onCriterionFilterCodeChange,
  onClearCriterionSelection,
  isFilterActive,
  onResetFilters,
  activeFilterCount,
  criterionScopeNotice = 'Lọc theo tiêu chí thực hiện ở máy chủ trên toàn bộ đợt.',
  className = '',
}: ApplicationsFilterCardProps) {
  const badgeCount = activeFilterCount ?? (sortDimension ? 1 : 0);
  const activeCriterion = criteria.find((c) => c.code === criterionFilterCode);
  const activeCriterionDisplayName = activeCriterion?.name ?? criterionFilterCode;
  const hasTabs = Boolean(onActiveCycleTabChange);

  return (
    <section
      className={`rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:p-4 ${className}`}
    >
      {hasTabs && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Tab 1: Chờ duyệt */}
            <button
              type="button"
              onClick={() => {
                onActiveCycleTabChange?.('APPLICATIONS');
                onAppListTabChange?.('PENDING');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING'
                  ? 'bg-accent text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Users className="size-3.5" aria-hidden="true" />
              <span>Chờ duyệt</span>
              <span
                className={`py-0.2 ml-1 rounded-full px-1.5 text-[10px] font-bold ${
                  activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {pendingCount ?? 0}
              </span>
            </button>

            {/* Tab 2: Đã duyệt */}
            <button
              type="button"
              onClick={() => {
                onActiveCycleTabChange?.('APPLICATIONS');
                onAppListTabChange?.('DECIDED');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED'
                  ? 'bg-accent text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <FileCheck className="size-3.5" aria-hidden="true" />
              <span>Đã duyệt</span>
              <span
                className={`py-0.2 ml-1 rounded-full px-1.5 text-[10px] font-bold ${
                  activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {decidedCount ?? 0}
              </span>
            </button>

            {/* Tab 3: Duyệt theo tiêu chí */}
            <button
              type="button"
              onClick={() => {
                onActiveCycleTabChange?.('CRITERIA_APPRAISAL');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                activeCycleTab === 'CRITERIA_APPRAISAL'
                  ? 'bg-accent text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Award className="size-3.5" aria-hidden="true" />
              <span>Duyệt theo tiêu chí</span>
            </button>
          </div>

          {isFilterActive && activeCycleTab === 'APPLICATIONS' && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-accent flex cursor-pointer items-center gap-1 text-xs font-medium hover:underline"
            >
              <RotateCcw className="size-3" /> Xóa bộ lọc
            </button>
          )}
        </div>
      )}

      {(!hasTabs || activeCycleTab === 'APPLICATIONS') && (
        <div
          className={`flex flex-col gap-3 sm:flex-row sm:items-center ${
            hasTabs ? 'border-t border-slate-100 pt-2.5' : ''
          }`}
        >
          {/* Search Input */}
          <div className="relative w-full flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Tìm kiếm hồ sơ sinh viên"
              className="bg-bg focus:border-accent h-10 w-full rounded-lg border border-slate-200 pr-4 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Method Select */}
          {showMethodFilter && (
            <div className="w-full shrink-0 sm:w-48">
              <select
                value={methodFilter}
                onChange={(e) => onMethodChange?.(e.target.value)}
                aria-label="Lọc theo hình thức nộp"
                className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả hình thức</option>
                <option value="ONLINE">Trực tuyến</option>
                <option value="PAPER">Hồ sơ giấy</option>
              </select>
            </div>
          )}

          {/* Nút Lọc: chọn sắp xếp + show thẳng danh sách tiêu chí để lọc.
            Thứ tự tăng/giảm dần chỉnh bằng mũi tên trên tiêu đề cột. */}
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              aria-label="Mở menu lọc danh sách chờ duyệt"
              className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                isFilterActive
                  ? 'border-accent/40 bg-accent/5 text-accent'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Filter className="size-3.5" aria-hidden="true" />
              <span>Lọc</span>
              {badgeCount > 0 && (
                <span className="bg-accent grid min-w-5 place-items-center rounded-full px-1 py-0.5 text-[10px] leading-none font-bold text-white">
                  {badgeCount}
                </span>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="bottom"
              align="end"
              className="max-h-[70vh] w-[480px] max-w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto overscroll-contain p-4"
            >
              {/* Một lưới đều nhau: Tổng điểm luôn đứng đầu, tiếp theo là
              các tiêu chí của đợt. Sắp xếp theo tên chỉnh bằng mũi tên trên
              cột Sinh viên nên không cần nút riêng. */}
              <div className="grid grid-cols-2 gap-2 px-1">
                <button
                  type="button"
                  onClick={() => onSelectSortDimension('score')}
                  aria-pressed={sortDimension === 'score'}
                  title="Xem tổng điểm hệ thống của toàn đợt"
                  className={`inline-flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                    sortDimension === 'score'
                      ? 'border-accent bg-accent font-bold text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {sortDimension === 'score' && (
                    <Check className="size-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">Tổng điểm hệ thống</span>
                </button>
                {criteria.map((criterion) => {
                  const isActive = criterionFilterCode === criterion.code;
                  return (
                    <button
                      key={criterion.code}
                      type="button"
                      title={criterion.name}
                      onClick={() => {
                        if (isActive) {
                          onClearCriterionSelection?.();
                          onSelectSortDimension(null);
                        } else {
                          onSelectSortDimension('criterion');
                          onCriterionFilterCodeChange?.(criterion.code);
                        }
                      }}
                      aria-pressed={isActive}
                      className={`inline-flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                        isActive
                          ? 'border-accent bg-accent font-bold text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {isActive && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
                      <span className="truncate">
                        {criterion.name}
                        {criterion.isMandatory ? ' *' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              {criteria.length === 0 && (
                <p className="px-1 pt-2 text-xs text-slate-400">
                  {isCriteriaLoading ? 'Đang tải tiêu chí...' : 'Chưa có tiêu chí trong đợt này'}
                </p>
              )}

              {isFilterActive && (
                <>
                  <DropdownMenuSeparator />
                  <div className="flex items-center gap-2 px-1 pt-1">
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="text-accent hover:bg-accent/5 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors"
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      <span>Xóa bộ lọc</span>
                    </button>
                  </div>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Chip tiêu chí đang lọc */}
      {(!hasTabs || activeCycleTab === 'APPLICATIONS') && criterionFilterCode !== 'ALL' && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Đang lọc:</span>
          <span className="bg-accent/10 text-accent inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold">
            {activeCriterionDisplayName}
            <button
              type="button"
              aria-label="Xóa lọc theo tiêu chí"
              onClick={() => {
                onClearCriterionSelection?.();
                onSelectSortDimension(null);
              }}
              className="hover:bg-accent/20 grid size-4 cursor-pointer place-items-center rounded-full"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </span>
          <span className="text-[11px] text-slate-400">{criterionScopeNotice}</span>
        </div>
      )}
    </section>
  );
}
