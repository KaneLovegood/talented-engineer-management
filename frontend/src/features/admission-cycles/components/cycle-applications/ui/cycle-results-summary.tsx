import { Button } from '@/components/ui/button';
import type { CycleEndSummary } from '@/features/admission-cycles/types/admission-cycle.types';

interface CycleResultsSummaryProps {
  summary?: CycleEndSummary;
  isEnded: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function CycleResultsSummary({
  summary,
  isEnded,
  isLoading,
  isError,
  onRetry,
}: CycleResultsSummaryProps) {
  const passed = summary
    ? summary.admittedCount +
      summary.continuingCount +
      summary.completedCount +
      summary.confirmedCount
    : 0;
  const pending = summary ? summary.pendingCount + (summary.unsubmittedCount ?? 0) : 0;
  const items = isEnded
    ? [
        { label: 'Đạt', count: passed },
        { label: 'Không đạt', count: (summary?.totalCount ?? 0) - passed },
      ]
    : [
        { label: 'Chưa duyệt', count: pending },
        { label: 'Đã duyệt', count: (summary?.totalCount ?? 0) - pending },
      ];

  return (
    <section
      aria-label="Tổng quan kết quả"
      aria-busy={isLoading}
      className="rounded-xl bg-white p-4 sm:p-5"
    >
      <h2 className="text-base font-semibold text-slate-900">Tổng quan kết quả</h2>
      {isError ? (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <p>Không thể tải tổng quan kết quả.</p>
          <Button variant="outline" onClick={onRetry}>
            Thử lại
          </Button>
        </div>
      ) : (
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {items.map(({ label, count }) => (
            <div key={label} className="rounded-lg bg-slate-50 p-4">
              <dt className="text-sm text-slate-600">{label}</dt>
              <dd className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
                {isLoading || !summary ? '—' : count.toLocaleString('vi-VN')}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
