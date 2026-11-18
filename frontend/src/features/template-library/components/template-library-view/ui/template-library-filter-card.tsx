'use client';

import { Archive, RotateCcw, Search } from 'lucide-react';
import { type ReactNode } from 'react';

import { DriveFilterDropdown } from '@/components/ui/drive-filter-dropdown';
import { cn } from '@/lib/utils';

import type { TemplateLibraryViewModel } from '../hooks/use-template-library-view';
import { SCOPE_FILTER_OPTIONS, TEMPLATE_TABS } from '../lib/template-library-constants';

export function TemplateLibraryFilterCard({
  vm,
  actions,
}: {
  vm: TemplateLibraryViewModel;
  actions?: ReactNode;
}) {
  const {
    activeType,
    handleResetFilters,
    includeArchived,
    isFilterActive,
    scopeFilter,
    search,
    setActiveType,
    setIncludeArchived,
    setPage,
    setScopeFilter,
    setSearch,
  } = vm;

  return (
    <div className="flex flex-col gap-3">
      {/* Hàng 1: Tab loại mẫu & nút thao tác cùng hàng chuẩn Google Drive */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Loại mẫu">
          {TEMPLATE_TABS.map((tab) => {
            const isSelected = activeType === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setPage(1);
                  setActiveType(tab.key);
                }}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isSelected
                    ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}

          {isFilterActive && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-accent hover:text-accent-strong hover:bg-accent-soft/40 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
            >
              <RotateCcw className="size-3.5" />
              <span>Xóa bộ lọc</span>
            </button>
          )}
        </div>

        {actions}
      </div>

      {/* Hàng 2: Thanh tìm kiếm & các chip bộ lọc chuẩn Google Drive */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[240px] flex-1 sm:max-w-xs md:max-w-sm">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm theo tên hoặc mô tả..."
            aria-label="Tìm mẫu"
            className="focus:border-accent focus:ring-accent/20 h-8.5 w-full rounded-full border border-slate-300/80 bg-white pr-4 pl-9.5 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DriveFilterDropdown
            label="Phạm vi"
            allLabel="Tất cả phạm vi"
            value={scopeFilter}
            options={SCOPE_FILTER_OPTIONS}
            onSelect={(val) => setScopeFilter(val)}
          />

          <button
            type="button"
            role="switch"
            aria-checked={includeArchived}
            onClick={() => setIncludeArchived((prev) => !prev)}
            className={cn(
              'inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium shadow-2xs transition-all outline-none select-none sm:text-sm',
              includeArchived
                ? 'bg-accent-soft text-accent border-accent/40 font-semibold'
                : 'border-slate-300/80 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700',
            )}
          >
            <Archive className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Hiện mẫu đã ẩn</span>
          </button>
        </div>
      </div>
    </div>
  );
}
