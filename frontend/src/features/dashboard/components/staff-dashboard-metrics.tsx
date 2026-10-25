import type { LucideIcon } from 'lucide-react';

export interface Metric {
  icon: LucideIcon;
  iconClassName: string;
  label: string;
  value: string;
  valueClassName: string;
  subtitle?: string;
}

export const cardClassName =
  'rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all hover:shadow-sm';

interface DonutChartProps {
  approved: number;
  confirmed: number;
  unprocessed: number;
  needsSupplement: number;
  rejected: number;
  total: number;
}

export function DonutChart({
  approved,
  confirmed,
  unprocessed,
  needsSupplement,
  rejected,
  total,
}: DonutChartProps) {
  const CIRCUMFERENCE = 389.56;
  const processedCount = approved + confirmed + rejected;
  const percent = total > 0 ? Math.round((processedCount / total) * 100) : 0;

  // Segment lengths
  const lenApproved = total > 0 ? (approved / total) * CIRCUMFERENCE : 0;
  const lenConfirmed = total > 0 ? (confirmed / total) * CIRCUMFERENCE : 0;
  const lenNeedsSupplement = total > 0 ? (needsSupplement / total) * CIRCUMFERENCE : 0;
  const lenRejected = total > 0 ? (rejected / total) * CIRCUMFERENCE : 0;
  const lenUnprocessed = total > 0 ? (unprocessed / total) * CIRCUMFERENCE : 0;

  // Offsets
  const offsetApproved = 0;
  const offsetConfirmed = -lenApproved;
  const offsetNeedsSupplement = -(lenApproved + lenConfirmed);
  const offsetRejected = -(lenApproved + lenConfirmed + lenNeedsSupplement);
  const offsetUnprocessed = -(lenApproved + lenConfirmed + lenNeedsSupplement + lenRejected);

  return (
    <div className="relative size-44">
      <svg className="size-full -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
        {/* Background track */}
        <circle
          cx="80"
          cy="80"
          r="62"
          fill="none"
          stroke="var(--color-surface-2)"
          strokeWidth="18"
        />

        {total > 0 && (
          <>
            {/* Approved - Emerald */}
            {lenApproved > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-ok)"
                strokeWidth="18"
                strokeDasharray={`${lenApproved} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetApproved}
              />
            )}
            {/* Confirmed - Teal */}
            {lenConfirmed > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth="18"
                strokeDasharray={`${lenConfirmed} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetConfirmed}
              />
            )}
            {/* Needs Supplement - Amber */}
            {lenNeedsSupplement > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-warn)"
                strokeWidth="18"
                strokeDasharray={`${lenNeedsSupplement} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetNeedsSupplement}
              />
            )}
            {/* Rejected - Red */}
            {lenRejected > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-danger)"
                strokeWidth="18"
                strokeDasharray={`${lenRejected} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetRejected}
              />
            )}
            {/* Unprocessed - Slate */}
            {lenUnprocessed > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-fg-subtle)"
                strokeWidth="18"
                strokeDasharray={`${lenUnprocessed} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetUnprocessed}
              />
            )}
          </>
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-accent font-[family-name:var(--font-hanken)] text-3xl font-bold">
          {total > 0 ? `${percent}%` : '0%'}
        </span>
        <span className="text-fg-muted text-xs font-medium">
          {total > 0 ? 'Đã xử lý' : 'Chưa có hồ sơ'}
        </span>
      </div>
    </div>
  );
}

export function MetricCard({ metric }: { metric: Metric }) {
  const Icon = metric.icon;

  return (
    <article className={`${cardClassName} flex min-h-[116px] items-center justify-between p-5`}>
      <div className="min-w-0 flex-1 pr-2">
        <p className="text-fg-muted text-[12px] leading-4 font-semibold tracking-[0.05em] uppercase">
          {metric.label}
        </p>
        <p
          className={`mt-1 font-[family-name:var(--font-hanken)] text-[32px] leading-10 font-bold tracking-[-0.02em] ${metric.valueClassName}`}
        >
          {metric.value}
        </p>
        {metric.subtitle && (
          <p className="mt-1 line-clamp-1 text-xs text-slate-500">{metric.subtitle}</p>
        )}
      </div>
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-2xl ${metric.iconClassName}`}
      >
        <Icon aria-hidden="true" className="size-5" strokeWidth={2.2} />
      </span>
    </article>
  );
}
