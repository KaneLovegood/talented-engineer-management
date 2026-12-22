'use client';

import { RotateCcw, Search } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface DrivePillTab<T extends string = string> {
  dotColor?: string | null;
  icon?: ComponentType<{ className?: string }>;
  key: T;
  label: string;
}

interface DrivePillTabsProps<T extends string = string> {
  ariaLabel?: string;
  className?: string;
  items: ReadonlyArray<DrivePillTab<T>>;
  onChange: (key: T) => void;
  value: T;
}

/** Google Drive pill tab list matching ProgramsFilterCard status chips. */
export function DrivePillTabs<T extends string = string>({
  ariaLabel,
  className,
  items,
  onChange,
  value,
}: DrivePillTabsProps<T>) {
  return (
    <div
      className={cn(
        'no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible',
        className,
      )}
      role="tablist"
      aria-label={ariaLabel}
    >
      {items.map((item) => {
        const isSelected = value === item.key;
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(item.key)}
            className={cn(
              'focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 sm:gap-2 sm:px-3.5',
              isSelected
                ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100',
            )}
          >
            {item.dotColor && (
              <span
                aria-hidden="true"
                className={cn(
                  'size-2 shrink-0 rounded-full',
                  isSelected && 'ring-2 ring-white/60',
                  item.dotColor,
                )}
              />
            )}
            {Icon && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface DriveSearchInputProps {
  ariaLabel: string;
  className?: string;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}

/** Google Drive rounded-full search input shared across list toolbars. */
export function DriveSearchInput({
  ariaLabel,
  className,
  onChange,
  placeholder,
  value,
}: DriveSearchInputProps) {
  return (
    <div className={cn('relative w-full min-w-0 sm:max-w-xs md:max-w-sm', className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="focus:border-accent focus:ring-accent/20 h-9 w-full rounded-full border border-slate-300/80 bg-white pr-3.5 pl-9.5 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 sm:h-8.5 sm:pr-4 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
      />
    </div>
  );
}

/** Pill reset button displayed next to active filter tabs or search inputs. */
export function DriveResetFilterButton({
  className,
  label = 'Xóa bộ lọc',
  onClick,
}: {
  className?: string;
  label?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'text-accent hover:text-accent-strong hover:bg-accent-soft/40 focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2',
        className,
      )}
    >
      <RotateCcw aria-hidden="true" className="size-3.5" />
      <span>{label}</span>
    </button>
  );
}

/** Read-only chip matching DriveFilterDropdown height when scope is locked. */
export function DriveLockedFilterChip({
  children,
  className,
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <div
      title={title}
      className={cn(
        'inline-flex h-8.5 shrink-0 items-center rounded-lg border border-slate-300/80 bg-white px-3 text-xs font-medium whitespace-nowrap text-slate-700 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200',
        className,
      )}
    >
      <span className="max-w-[160px] truncate">{children}</span>
    </div>
  );
}

export interface DriveListToolbarLayoutProps {
  actions?: ReactNode;
  ariaLabel?: string;
  className?: string;
  filters?: ReactNode;
  filtersClassName?: string;
  isFilterActive?: boolean;
  onResetFilters?: () => void;
  search: ReactNode;
  tabs?: ReactNode;
}

/**
 * Shared responsive list toolbar grid:
 * - Mobile (< sm): Row 1 = Search + Primary Action; Row 2 = single horizontal swipeable tabs strip;
 *   Row 3 = single horizontal swipeable filter chips strip (+ compact reset).
 * - Desktop (sm+): Row 1 = Tabs (+ reset) left, Actions right; Row 2 = Search + Filter chips inline.
 */
export function DriveListToolbarLayout({
  actions,
  ariaLabel,
  className,
  filters,
  filtersClassName,
  isFilterActive = false,
  onResetFilters,
  search,
  tabs,
}: DriveListToolbarLayoutProps) {
  const hasTabs = Boolean(tabs);
  const hasFiltersRow = Boolean(filters) || (isFilterActive && Boolean(onResetFilters));

  return (
    <section
      aria-label={ariaLabel}
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2.5 sm:grid-cols-[minmax(240px,24rem)_minmax(0,1fr)_auto] sm:gap-x-2.5 sm:gap-y-3',
        className,
      )}
    >
      {/* Mobile Row 1 Left | Desktop Row 2 Col 1 (or Row 1 Col 1 when no tabs) */}
      <div
        className={cn(
          'row-start-1 min-w-0 sm:col-span-1 sm:col-start-1',
          actions ? 'col-start-1' : 'col-span-2',
          hasTabs ? 'sm:row-start-2' : 'sm:row-start-1',
        )}
      >
        {search}
      </div>

      {/* Mobile Row 1 Right | Desktop Row 1 Col 3 */}
      {actions ? (
        <div className="col-start-2 row-start-1 shrink-0 justify-self-end sm:col-start-3 sm:row-start-1">
          {actions}
        </div>
      ) : null}

      {/* Mobile Row 2 (1 scrollable strip) | Desktop Row 1 Cols 1-2 */}
      {hasTabs ? (
        <div className="col-span-2 row-start-2 flex min-w-0 items-center gap-1.5 sm:col-span-2 sm:col-start-1 sm:row-start-1 sm:flex-wrap">
          <div className="min-w-0 flex-1 sm:flex-initial">{tabs}</div>

          {isFilterActive && onResetFilters ? (
            <DriveResetFilterButton onClick={onResetFilters} className="hidden sm:inline-flex" />
          ) : null}
        </div>
      ) : null}

      {/* Mobile Row 3 (1 scrollable strip) | Desktop Row 2 Cols 2-3, or Row 1 Col 2 when no tabs with actions */}
      {hasFiltersRow ? (
        <div
          className={cn(
            'no-scrollbar col-span-2 flex min-w-0 items-center gap-2 overflow-x-auto sm:col-start-2 sm:flex-wrap sm:overflow-visible',
            hasTabs
              ? 'row-start-3 sm:col-span-2 sm:row-start-2'
              : actions
                ? 'row-start-2 sm:col-span-1 sm:row-start-1'
                : 'row-start-2 sm:col-span-2 sm:row-start-1',
            filtersClassName,
          )}
        >
          {filters}

          {isFilterActive && onResetFilters ? (
            <DriveResetFilterButton
              label={hasTabs ? 'Xóa lọc' : 'Xóa bộ lọc'}
              onClick={onResetFilters}
              className={hasTabs ? 'px-2.5 sm:hidden' : 'px-2.5 sm:px-3'}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
