import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-lg bg-slate-200/90 motion-reduce:animate-none dark:bg-slate-800',
        className,
      )}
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
          className="flex min-h-64 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div>
            {/* Header: icon + status badge */}
            <div className="flex items-start justify-between gap-4">
              <Skeleton className="size-10 rounded-xl" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>

            {/* Body: title + subtitle + description lines */}
            <div className="mt-4 space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3.5 w-1/2 opacity-70" />
            </div>
            <div className="mt-4 space-y-2">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
          </div>

          {/* Footer: action button skeleton */}
          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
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
        'overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs',
        className,
      )}
    >
      <LoadingStatus label={label} />
      {/* Desktop Table View */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <th scope="col" className="w-14 px-4 py-3.5 text-center">
                STT
              </th>
              <th scope="col" className="w-28 px-4 py-3.5">
                Mã / ID
              </th>
              <th scope="col" className="min-w-48 px-4 py-3.5">
                Tên / Tiêu đề
              </th>
              <th scope="col" className="px-4 py-3.5">
                Chi tiết
              </th>
              <th scope="col" className="w-32 px-4 py-3.5 text-center">
                Trạng thái
              </th>
              <th scope="col" className="w-20 px-4 py-3.5 text-right">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {Array.from({ length: rows }, (_, index) => (
              <tr key={index} className="transition-colors">
                <td className="px-4 py-3.5 text-center">
                  <Skeleton className="mx-auto h-3.5 w-6" />
                </td>
                <td className="px-4 py-3.5">
                  <Skeleton className="h-4 w-20" />
                </td>
                <td className="px-4 py-3.5">
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-3 w-28 opacity-70" />
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <Skeleton className="h-3.5 w-32" />
                </td>
                <td className="px-4 py-3.5 text-center">
                  <Skeleton className="mx-auto h-5 w-24 rounded-full" />
                </td>
                <td className="px-4 py-3.5 text-right">
                  <Skeleton className="ml-auto size-7 rounded-lg" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Table View */}
      <div className="divide-y divide-slate-100 bg-white md:hidden">
        {Array.from({ length: Math.min(rows, 4) }, (_, index) => (
          <div key={index} className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-24 opacity-70" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <div className="flex items-center justify-between gap-4 pt-1">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="size-7 rounded-lg" />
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
            className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
          >
            <Skeleton className="h-5 w-44" />
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {Array.from({ length: fieldCount }, (_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-10 w-full rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs xl:col-span-4">
        <Skeleton className="h-5 w-36" />
        <div className="mt-4 divide-y divide-slate-100">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex justify-between py-3.5 text-xs">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
        <div className="mt-6 flex gap-2 border-t border-slate-100 pt-4">
          <Skeleton className="h-9 flex-1 rounded-lg" />
          <Skeleton className="h-9 flex-1 rounded-lg" />
        </div>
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
    <div role="status" aria-live="polite" className={cn('space-y-6', className)}>
      <LoadingStatus label={label} />
      {/* Header card skeleton */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <Skeleton className="size-11 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-3.5 w-36 opacity-70" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-lg" />
            <Skeleton className="h-8 w-28 rounded-lg" />
          </div>
        </div>

        {/* Overview metadata pills / grid */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, idx) => (
            <div key={idx} className="space-y-1.5">
              <Skeleton className="h-3 w-16 opacity-70" />
              <Skeleton className="h-4 w-28" />
            </div>
          ))}
        </div>
      </div>

      {/* Content section cards */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <Skeleton className="h-5 w-40" />
        <div className="mt-4 space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
        </div>
      </div>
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
      className={cn('rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs', className)}
    >
      <LoadingStatus label={label} />
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-3.5 w-2/5 opacity-70" />
        </div>
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-5 w-24" />
        </div>
        <div className="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-5 w-28" />
        </div>
        <div className="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-5 w-20" />
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>
    </div>
  );
}

export function ListSkeleton({
  className,
  count = 5,
  label = 'Đang tải danh sách',
}: {
  className?: string;
  count?: number;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs',
        className,
      )}
    >
      <LoadingStatus label={label} />
      <ul className="divide-y divide-slate-100">
        {Array.from({ length: count }, (_, index) => (
          <li
            key={index}
            className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-24 opacity-70" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:justify-end">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3.5 w-24" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DocumentSkeleton({
  className,
  label = 'Đang tải văn bản',
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'mx-auto max-w-[850px] space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8',
        className,
      )}
    >
      <LoadingStatus label={label} />
      {/* Document Header (National Emblem / Header text) */}
      <div className="space-y-2 border-b border-slate-100 pb-5 text-center">
        <Skeleton className="mx-auto h-3.5 w-64" />
        <Skeleton className="mx-auto h-3 w-48 opacity-70" />
        <Skeleton className="mx-auto mt-4 h-6 w-80" />
      </div>

      {/* Info fields */}
      <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex items-center gap-2">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3.5 flex-1" />
          </div>
        ))}
      </div>

      {/* Document Table / Content */}
      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200">
        <div className="border-b border-slate-200 bg-slate-50 p-3">
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="space-y-3 divide-y divide-slate-100 p-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex justify-between py-2">
              <Skeleton className="h-3.5 w-48" />
              <Skeleton className="h-3.5 w-24" />
            </div>
          ))}
        </div>
      </div>

      {/* Signature block */}
      <div className="mt-8 flex justify-end pt-4">
        <div className="w-48 space-y-2 text-center">
          <Skeleton className="mx-auto h-3 w-32 opacity-70" />
          <Skeleton className="mx-auto h-4 w-28" />
          <Skeleton className="mx-auto mt-3 h-12 w-36 opacity-40" />
        </div>
      </div>
    </div>
  );
}

export function CycleApplicationsSkeleton({
  label = 'Đang tải danh sách hồ sơ ứng tuyển...',
}: {
  label?: string;
}) {
  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <span className="sr-only">{label}</span>
        {/* Header Skeleton */}
        <div className="flex flex-col gap-2 border-b border-slate-200/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3.5 w-56 opacity-70" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-28 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
          </div>
        </div>

        {/* Tab Bar Skeleton */}
        <div className="flex items-center gap-3 border-b border-slate-200 pb-2">
          <Skeleton className="h-8 w-28 rounded-lg" />
          <Skeleton className="h-8 w-28 rounded-lg" />
          <Skeleton className="h-8 w-36 rounded-lg" />
        </div>

        {/* Filter Bar Skeleton */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-9 w-full rounded-lg sm:w-72" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-32 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </div>

        {/* Table Skeleton */}
        <TableSkeleton rows={6} label={label} />
      </div>
    </main>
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
  layout?: 'grid' | 'table' | 'detail' | 'list';
}) {
  if (layout === 'table') {
    return <TableSkeleton className={className} label={label} rows={count} />;
  }

  if (layout === 'detail') {
    return <DetailSkeleton className={className} label={label} />;
  }

  if (layout === 'list') {
    return <ListSkeleton className={className} count={count} label={label} />;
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
