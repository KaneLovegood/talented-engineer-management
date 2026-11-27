import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { PageSizeSelect, type PageSizeSelectProps } from './page-size-select';

export { PageSizeSelect, type PageSizeSelectProps };

export interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  currentCount?: number;
  itemLabel?: string;
  hasPreviousPage?: boolean;
  hasNextPage?: boolean;
  showFirstLast?: boolean;
  showJumpInput?: boolean;
  showPageNumbers?: boolean;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  className?: string;
  variant?: 'default' | 'compact' | 'bordered';
  size?: 'sm' | 'default' | 'lg';
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (pageSize: number) => void;
}

function getPageNumbers(currentPage: number, totalPages: number): Array<number | '...'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, '...', totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  currentCount,
  itemLabel = 'mục',
  hasPreviousPage,
  hasNextPage,
  showFirstLast = true,
  showJumpInput = true,
  showPageNumbers = true,
  onPageChange,
  disabled = false,
  className,
  variant = 'default',
  size = 'default',
  pageSize,
  pageSizeOptions = [5, 10],
  onPageSizeChange,
}: PaginationProps) {
  const [jumpValue, setJumpValue] = useState(String(page));

  useEffect(() => {
    setJumpValue(String(page));
  }, [page]);

  if (totalPages <= 1 && totalItems === 0) {
    return null;
  }

  const canGoPrev = hasPreviousPage ?? page > 1;
  const canGoNext = hasNextPage ?? page < totalPages;
  const btnSize = size === 'sm' ? 'xs' : size === 'lg' ? 'default' : 'sm';
  const pageNumbers = getPageNumbers(page, totalPages);

  const handleJump = () => {
    const parsed = parseInt(jumpValue, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(1, Math.min(totalPages, parsed));
      if (clamped !== page) {
        onPageChange(clamped);
      }
      setJumpValue(String(clamped));
    } else {
      setJumpValue(String(page));
    }
  };

  return (
    <div
      data-slot="pagination"
      className={cn(
        'flex flex-row items-center justify-between gap-2 sm:gap-3',
        variant === 'bordered' &&
          'border-line bg-surface-2/50 border-t px-4 py-2.5 sm:px-6 sm:py-3.5',
        variant === 'default' && 'py-2.5 sm:py-3',
        variant === 'compact' && 'py-0.5 sm:py-1',
        className,
      )}
    >
      {(onPageSizeChange || totalItems !== undefined) && (
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {onPageSizeChange && (
            <div className="text-fg-subtle flex items-center gap-1.5 text-xs">
              <span className="hidden whitespace-nowrap sm:inline">Hiển thị:</span>
              <PageSizeSelect
                value={pageSize ?? pageSizeOptions[0]}
                options={pageSizeOptions}
                onChange={onPageSizeChange}
                disabled={disabled}
                side="top"
              />
            </div>
          )}

          {totalItems !== undefined && (
            <div className="text-fg-subtle truncate text-xs tabular-nums">
              {onPageSizeChange ? (
                <span>
                  Tổng <span className="text-fg font-semibold sm:font-medium">{totalItems}</span>
                  <span className="hidden sm:inline"> {itemLabel}</span>
                </span>
              ) : (
                <>
                  <span className="sm:hidden">
                    Tổng <span className="text-fg font-semibold">{totalItems}</span>
                  </span>
                  <span className="hidden sm:inline">
                    Hiển thị{' '}
                    <span className="text-fg font-medium">
                      {currentCount ?? Math.min(totalItems, pageSize ?? 20)}
                    </span>{' '}
                    trên tổng số <span className="text-fg font-medium">{totalItems}</span>{' '}
                    {itemLabel}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div
        className={cn(
          'flex shrink-0 items-center gap-1.5 sm:gap-2',
          totalItems === undefined &&
            !onPageSizeChange &&
            'w-full justify-between sm:justify-end sm:gap-3',
        )}
      >
        <div className="flex items-center gap-1">
          {showFirstLast && (
            <Button
              type="button"
              variant="outline"
              size={btnSize}
              disabled={disabled || !canGoPrev}
              onClick={() => onPageChange(1)}
              aria-label="Trang đầu"
              title="Trang đầu"
              className="border-line text-fg hover:bg-surface-2 hidden h-8 w-8 rounded-lg p-0 text-xs sm:inline-flex"
            >
              <ChevronsLeft className="size-3.5" />
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size={btnSize}
            disabled={disabled || !canGoPrev}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            aria-label="Trang trước"
            title="Trang trước"
            className="border-line text-fg hover:bg-surface-2 h-8 w-8 gap-1 rounded-lg p-0 text-xs sm:w-auto sm:px-2.5"
          >
            <ChevronLeft className="size-3.5" />
            <span className="hidden sm:inline">Trước</span>
          </Button>

          {showPageNumbers ? (
            <>
              <span
                aria-current="page"
                className="text-fg min-w-[2.75rem] px-1 text-center text-xs font-semibold whitespace-nowrap tabular-nums sm:hidden"
              >
                {page} / {Math.max(1, totalPages)}
              </span>
              <div className="hidden items-center gap-1 sm:flex">
                {pageNumbers.map((p, idx) => {
                  if (p === '...') {
                    return (
                      <span
                        key={`ellipsis-${idx}`}
                        className="text-fg-subtle px-1 text-xs select-none"
                        aria-hidden="true"
                      >
                        …
                      </span>
                    );
                  }
                  const isActive = p === page;
                  return (
                    <Button
                      key={p}
                      type="button"
                      variant={isActive ? 'default' : 'outline'}
                      size={btnSize}
                      disabled={disabled}
                      onClick={() => onPageChange(p)}
                      aria-label={`Trang ${p}`}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'h-8 min-w-8 rounded-lg px-2 text-xs font-medium',
                        isActive
                          ? 'bg-accent hover:bg-accent-strong text-accent-on border-transparent'
                          : 'border-line text-fg hover:bg-surface-2',
                      )}
                    >
                      {p}
                    </Button>
                  );
                })}
              </div>
            </>
          ) : (
            <span className="text-fg px-1.5 text-xs font-semibold whitespace-nowrap tabular-nums sm:px-2">
              <span className="sm:hidden">
                {page} / {Math.max(1, totalPages)}
              </span>
              <span className="hidden sm:inline">
                Trang {page} / {Math.max(1, totalPages)}
              </span>
            </span>
          )}

          <Button
            type="button"
            variant="outline"
            size={btnSize}
            disabled={disabled || !canGoNext}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            aria-label="Trang sau"
            title="Trang sau"
            className="border-line text-fg hover:bg-surface-2 h-8 w-8 gap-1 rounded-lg p-0 text-xs sm:w-auto sm:px-2.5"
          >
            <span className="hidden sm:inline">Sau</span>
            <ChevronRight className="size-3.5" />
          </Button>

          {showFirstLast && (
            <Button
              type="button"
              variant="outline"
              size={btnSize}
              disabled={disabled || !canGoNext}
              onClick={() => onPageChange(totalPages)}
              aria-label="Trang cuối"
              title="Trang cuối"
              className="border-line text-fg hover:bg-surface-2 hidden h-8 w-8 rounded-lg p-0 text-xs sm:inline-flex"
            >
              <ChevronsRight className="size-3.5" />
            </Button>
          )}
        </div>

        {showJumpInput && totalPages > 1 && (
          <div className="hidden items-center gap-1.5 text-xs text-slate-500 sm:flex">
            <span className="whitespace-nowrap">Đến trang:</span>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={jumpValue}
              disabled={disabled}
              onChange={(e) => setJumpValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleJump();
                }
              }}
              onBlur={handleJump}
              aria-label="Nhập số trang chuyển đến"
              className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 h-8 w-12 [appearance:textfield] rounded-lg border px-1.5 text-center text-xs font-semibold shadow-2xs transition outline-none focus:ring-2 disabled:opacity-50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export interface PinnedPaginationFooterProps extends PaginationProps {
  containerClassName?: string;
  /** Pin fixed to viewport bottom below `lg` when wrapped in a document-scrolling sheet. */
  fixedBelowLg?: boolean;
}

/** Full-bleed bottom pagination dock pinned flush to the bottom edge of a list sheet. */
export function PinnedPaginationFooter({
  className,
  containerClassName,
  fixedBelowLg = false,
  ...paginationProps
}: PinnedPaginationFooterProps) {
  if (paginationProps.totalPages <= 1 && paginationProps.totalItems === 0) {
    return null;
  }
  if (paginationProps.totalItems !== undefined && paginationProps.totalItems <= 0) {
    return null;
  }

  return (
    <div
      data-pinned-pagination-footer=""
      className={cn(
        'bg-drive-surface/95 lg:bg-drive-surface shrink-0 backdrop-blur-md lg:backdrop-blur-none',
        fixedBelowLg &&
          'fixed inset-x-0 bottom-0 z-20 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] lg:static lg:inset-auto lg:z-auto lg:shadow-none dark:shadow-[0_-4px_16px_rgba(0,0,0,0.28)] lg:dark:shadow-none',
        className,
      )}
    >
      <div
        className={cn(
          'mx-auto w-full max-w-[1440px] px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-2.5 lg:px-8',
          containerClassName,
        )}
      >
        <Pagination {...paginationProps} variant="compact" className="gap-2 py-0 sm:gap-3" />
      </div>
    </div>
  );
}
