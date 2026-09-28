import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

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
}: PaginationProps) {
  const [jumpValue, setJumpValue] = useState(String(page));

  useEffect(() => {
    setJumpValue(String(page));
  }, [page]);

  if (totalPages <= 1) {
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
        'flex flex-col items-center justify-between gap-3',
        variant === 'bordered' && 'border-line bg-surface-2/50 border-t px-6 py-3.5',
        variant === 'default' && 'py-3',
        variant === 'compact' && 'py-1',
        'sm:flex-row',
        className,
      )}
    >
      {totalItems !== undefined && (
        <div className="text-fg-subtle text-xs">
          Hiển thị{' '}
          <span className="text-fg font-medium">{currentCount ?? Math.min(totalItems, 20)}</span>{' '}
          trên tổng số <span className="text-fg font-medium">{totalItems}</span> {itemLabel}
        </div>
      )}

      <div
        className={cn(
          'flex flex-wrap items-center gap-2',
          totalItems === undefined && 'w-full justify-between sm:justify-end sm:gap-3',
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
              className="border-line text-fg hover:bg-surface-2 h-8 w-8 rounded-lg p-0 text-xs"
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
            className="border-line text-fg hover:bg-surface-2 h-8 gap-1 rounded-lg px-2.5 text-xs"
          >
            <ChevronLeft className="size-3.5" />
            <span className="hidden sm:inline">Trước</span>
          </Button>

          {showPageNumbers ? (
            <div className="flex items-center gap-1">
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
                        ? 'bg-accent hover:bg-accent-strong border-transparent text-white'
                        : 'border-line text-fg hover:bg-surface-2',
                    )}
                  >
                    {p}
                  </Button>
                );
              })}
            </div>
          ) : (
            <span className="text-fg px-2 text-xs font-semibold">
              Trang {page} / {Math.max(1, totalPages)}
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
            className="border-line text-fg hover:bg-surface-2 h-8 gap-1 rounded-lg px-2.5 text-xs"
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
              className="border-line text-fg hover:bg-surface-2 h-8 w-8 rounded-lg p-0 text-xs"
            >
              <ChevronsRight className="size-3.5" />
            </Button>
          )}
        </div>

        {showJumpInput && totalPages > 1 && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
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
