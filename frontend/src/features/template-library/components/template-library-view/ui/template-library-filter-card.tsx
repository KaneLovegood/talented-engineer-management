'use client';

import { Archive } from 'lucide-react';
import { type ReactNode } from 'react';

import { DriveFilterDropdown } from '@/components/ui/drive-filter-dropdown';
import {
  DriveListToolbarLayout,
  DrivePillTabs,
  DriveSearchInput,
} from '@/components/ui/drive-toolbar';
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
    <DriveListToolbarLayout
      ariaLabel="Bộ lọc thư viện mẫu"
      actions={actions}
      isFilterActive={isFilterActive}
      onResetFilters={handleResetFilters}
      tabs={
        <DrivePillTabs
          ariaLabel="Loại mẫu"
          items={TEMPLATE_TABS}
          value={activeType}
          onChange={(nextType) => {
            setPage(1);
            setActiveType(nextType);
          }}
        />
      }
      search={
        <DriveSearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo tên hoặc mô tả..."
          ariaLabel="Tìm mẫu"
          className="sm:max-w-none md:max-w-none"
        />
      }
      filters={
        <>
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
              'inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap shadow-2xs transition-all outline-none select-none sm:text-sm',
              includeArchived
                ? 'bg-accent-soft text-accent border-accent/40 font-semibold'
                : 'border-slate-300/80 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700',
            )}
          >
            <Archive className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Hiện mẫu đã ẩn</span>
          </button>
        </>
      }
    />
  );
}
