import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import React from 'react';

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
  onPageChange: (page: number) => void;
  disabled?: boolean;
  className?: string;
  variant?: 'default' | 'compact' | 'bordered';
  size?: 'sm' | 'default' | 'lg';
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  currentCount,
  itemLabel = 'mục',
  hasPreviousPage,
  hasNextPage,
  showFirstLast = false,
  onPageChange,
  disabled = false,
  className,
  variant = 'default',
  size = 'default',
}: PaginationProps) {
  const canGoPrev = hasPreviousPage ?? page > 1;
  const canGoNext = hasNextPage ?? page < totalPages;

  const btnSize = size === 'sm' ? 'xs' : size === 'lg' ? 'default' : 'sm';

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

      <div className="flex items-center gap-1.5">
        {showFirstLast && (
          <Button
            type="button"
            variant="outline"
            size={btnSize}
            disabled={disabled || !canGoPrev}
            onClick={() => onPageChange(1)}
            aria-label="Trang đầu"
            className="border-line text-fg hover:bg-surface-2 h-8 gap-1 rounded-lg text-xs"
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
          className="border-line text-fg hover:bg-surface-2 h-8 gap-1 rounded-lg text-xs"
        >
          <ChevronLeft className="size-3.5" /> Trước
        </Button>

        <span className="text-fg px-2 text-xs font-semibold">
          Trang {page} / {Math.max(1, totalPages)}
        </span>

        <Button
          type="button"
          variant="outline"
          size={btnSize}
          disabled={disabled || !canGoNext}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className="border-line text-fg hover:bg-surface-2 h-8 gap-1 rounded-lg text-xs"
        >
          Sau <ChevronRight className="size-3.5" />
        </Button>

        {showFirstLast && (
          <Button
            type="button"
            variant="outline"
            size={btnSize}
            disabled={disabled || !canGoNext}
            onClick={() => onPageChange(totalPages)}
            aria-label="Trang cuối"
            className="border-line text-fg hover:bg-surface-2 h-8 gap-1 rounded-lg text-xs"
          >
            <ChevronsRight className="size-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
