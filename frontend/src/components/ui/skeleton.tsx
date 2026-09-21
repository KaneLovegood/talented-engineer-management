import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('bg-surface-3 animate-pulse rounded-lg motion-reduce:animate-none', className)}
      {...props}
    />
  );
}

function LoadingStatus({ label }: { label: string }) {
  return <span className="sr-only">{label}</span>;
}

export function CardGridSkeleton({
  className,
  count = 3,
  label = 'Đang tải dữ liệu',
}: {
  className?: string;
  count?: number;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('grid gap-5 md:grid-cols-2 xl:grid-cols-3', className)}
    >
      <LoadingStatus label={label} />
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="border-line/40 bg-surface min-h-64 rounded-xl border p-5 shadow-md"
        >
          <div className="flex items-start justify-between">
            <Skeleton className="size-11 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <Skeleton className="mt-5 h-3 w-28" />
          <Skeleton className="mt-3 h-6 w-3/4" />
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-5/6" />
          <Skeleton className="mt-6 h-10 w-full" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
  className,
  label = 'Đang tải danh sách',
  rows = 5,
}: {
  className?: string;
  label?: string;
  rows?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'border-line/40 bg-surface overflow-hidden rounded-xl border shadow-md',
        className,
      )}
    >
      <LoadingStatus label={label} />
      <div className="hidden md:block">
        <div className="bg-surface-2 grid grid-cols-6 gap-5 px-5 py-4">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-3 w-4/5" />
          ))}
        </div>
        <div className="divide-surface-3 divide-y">
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className="grid min-h-20 grid-cols-6 items-center gap-5 px-5 py-4">
              <div>
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="mt-2 h-3 w-1/2" />
              </div>
              {Array.from({ length: 5 }, (_, cellIndex) => (
                <Skeleton key={cellIndex} className="h-4 w-3/4" />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="divide-surface-3 divide-y md:hidden">
        {Array.from({ length: Math.min(rows, 4) }, (_, index) => (
          <div key={index} className="space-y-4 p-4">
            <div className="flex justify-between gap-4">
              <div className="flex-1">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="mt-2 h-3 w-2/5" />
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-full" />
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton({
  className,
  label = 'Đang tải biểu mẫu',
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('grid items-start gap-6 xl:grid-cols-12', className)}
    >
      <LoadingStatus label={label} />
      <div className="space-y-6 xl:col-span-8">
        {[4, 3].map((fieldCount, sectionIndex) => (
          <div
            key={sectionIndex}
            className="border-line/40 bg-surface rounded-xl border p-5 shadow-md"
          >
            <Skeleton className="h-6 w-48" />
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {Array.from({ length: fieldCount }, (_, index) => (
                <div key={index}>
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="mt-2 h-10 w-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="border-line/40 bg-surface rounded-xl border p-5 shadow-md xl:col-span-4">
        <Skeleton className="h-6 w-40" />
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="border-surface-3 flex justify-between border-b py-4 last:border-0"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton({
  className,
  label = 'Đang tải chi tiết',
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={cn('space-y-4 p-5', className)}>
      <LoadingStatus label={label} />
      <div className="bg-surface-2 rounded-lg p-4">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-4/5" />
        <Skeleton className="mt-3 h-3 w-48" />
      </div>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="border-line/50 bg-surface rounded-xl border p-4">
          <div className="flex justify-between gap-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-5/6" />
        </div>
      ))}
    </div>
  );
}

export function ApplicationSkeleton({
  className,
  label = 'Đang tải đợt xét tuyển',
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('border-line bg-surface rounded-xl border p-5 shadow-md', className)}
    >
      <LoadingStatus label={label} />
      <div className="flex justify-between gap-4">
        <div className="flex-1">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="mt-3 h-6 w-3/4" />
          <Skeleton className="mt-2 h-4 w-1/2" />
        </div>
        <Skeleton className="h-7 w-24 rounded-full" />
      </div>
      <div className="mt-5 grid grid-cols-3 gap-3">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
      <Skeleton className="mt-5 h-20 w-full" />
    </div>
  );
}

export function SearchLoadingSkeleton({
  className,
  count = 3,
  label = 'Đang tìm kiếm dữ liệu...',
  layout = 'grid',
}: {
  className?: string;
  count?: number;
  label?: string;
  layout?: 'grid' | 'table' | 'detail';
}) {
  if (layout === 'table') {
    return <TableSkeleton className={className} label={label} rows={count} />;
  }

  if (layout === 'detail') {
    return <DetailSkeleton className={className} label={label} />;
  }

  return (
    <div role="status" aria-live="polite" className={cn('space-y-4', className)}>
      <LoadingStatus label={label} />
      <div className="text-accent flex items-center gap-2 px-1 text-xs font-semibold tracking-[0.05em] uppercase">
        <span className="bg-accent size-2 animate-ping rounded-full" />
        <span>{label}</span>
      </div>
      <CardGridSkeleton count={count} label={label} />
    </div>
  );
}
