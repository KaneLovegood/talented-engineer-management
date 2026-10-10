'use client';

import { RotateCcw, Search, X } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface FilterCardSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  inputClassName?: string;
}

export function FilterCardSearch({
  value,
  onChange,
  placeholder = 'Tìm kiếm...',
  ariaLabel = 'Tìm kiếm',
  className,
  inputClassName,
}: FilterCardSearchProps) {
  return (
    <div className={cn('relative w-full', className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={cn(
          'bg-bg focus:border-accent h-10 w-full rounded-lg border border-slate-200 pr-8 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none',
          inputClassName,
        )}
      />
      {Boolean(value) && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-slate-400 transition-colors hover:text-slate-600 focus:outline-none"
          title="Xóa tìm kiếm"
          aria-label="Xóa tìm kiếm"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export interface FilterCardHeaderProps {
  title?: React.ReactNode;
  isFiltered?: boolean;
  activeCount?: number;
  onReset?: () => void;
  resetLabel?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function FilterCardHeader({
  title,
  isFiltered,
  activeCount,
  onReset,
  resetLabel = 'Xóa bộ lọc',
  actions,
  className,
}: FilterCardHeaderProps) {
  const showReset = Boolean(isFiltered || (activeCount !== undefined && activeCount > 0));

  return (
    <div className={cn('mb-3 flex items-center justify-between', className)}>
      <div className="flex items-center gap-2">
        {typeof title === 'string' ? (
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            {title}
          </span>
        ) : (
          title
        )}
        {activeCount !== undefined && activeCount > 0 && (
          <span className="inline-flex size-4.5 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
            {activeCount}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {actions}
        {showReset && onReset && (
          <Button
            type="button"
            variant="ghost"
            onClick={onReset}
            className="text-accent hover:bg-accent/5 h-7 cursor-pointer gap-1 px-2 text-xs font-semibold transition-colors"
          >
            <RotateCcw className="size-3" />
            <span>{resetLabel}</span>
          </Button>
        )}
      </div>
    </div>
  );
}

export interface FilterCardProps extends FilterCardHeaderProps {
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  searchAriaLabel?: string;
  searchClassName?: string;
  children?: React.ReactNode;
  gridClassName?: string;
  hideHeader?: boolean;
}

export function FilterCard({
  title = 'Bộ lọc tìm kiếm',
  isFiltered,
  activeCount,
  onReset,
  resetLabel = 'Xóa bộ lọc',
  actions,
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Tìm kiếm...',
  searchAriaLabel = 'Tìm kiếm',
  searchClassName,
  children,
  className,
  gridClassName,
  hideHeader = false,
}: FilterCardProps) {
  return (
    <section
      aria-label={typeof title === 'string' ? title : 'Bộ lọc tìm kiếm'}
      className={cn(
        'rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5',
        className,
      )}
    >
      {!hideHeader && (
        <FilterCardHeader
          title={title}
          isFiltered={isFiltered}
          activeCount={activeCount}
          onReset={onReset}
          resetLabel={resetLabel}
          actions={actions}
        />
      )}

      <div className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12', gridClassName)}>
        {onSearchChange !== undefined && (
          <div
            className={cn(
              'sm:col-span-2',
              searchClassName || (children ? 'lg:col-span-6' : 'lg:col-span-12'),
            )}
          >
            <FilterCardSearch
              value={searchQuery ?? ''}
              onChange={onSearchChange}
              placeholder={searchPlaceholder}
              ariaLabel={searchAriaLabel}
            />
          </div>
        )}

        {children}
      </div>
    </section>
  );
}
