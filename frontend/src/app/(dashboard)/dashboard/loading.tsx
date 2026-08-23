import { CardGridSkeleton, TableSkeleton } from '@/components/ui/skeleton';

export default function DashboardRouteLoading() {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <div className="h-8 w-72 max-w-full animate-pulse rounded-lg bg-[#e0e3e6] motion-reduce:animate-none" />
        <div className="mt-3 h-4 w-[36rem] max-w-full animate-pulse rounded-lg bg-[#e0e3e6] motion-reduce:animate-none" />
        <CardGridSkeleton className="mt-6" count={3} label="Đang mở trang" />
        <TableSkeleton className="mt-6" rows={3} label="Đang mở trang" />
      </div>
    </main>
  );
}
