'use client';

import { ArrowRight, Inbox } from 'lucide-react';
import { type KeyboardEvent, useMemo, useState } from 'react';

import type { ReviewerApplicationStats } from '@/features/achievements/api/reviewer-applications.api';
import {
  buildCycleReviewChartModel,
  computeCalloutDonutLayout,
  type ReviewSliceKey,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';

interface CycleDetailReviewChartProps {
  allowPaperSubmission: boolean;
  isLoading: boolean;
  isRosterCycle: boolean;
  onOpenApplications: (targetTab?: AppListTab) => void;
  quota: number | null;
  stats: ReviewerApplicationStats | undefined;
}

const SVG_WIDTH = 760;
const SVG_HEIGHT = 256;
const DONUT_CX = 380;
const DONUT_CY = 128;
const DONUT_OUTER_R = 88;
const DONUT_INNER_R = 60;
const DONUT_RING_R = (DONUT_OUTER_R + DONUT_INNER_R) / 2;
const DONUT_STROKE_W = DONUT_OUTER_R - DONUT_INNER_R;

/** Centered Google-style callout donut chart showing cycle review progress with minimal visual chrome. */
export function CycleDetailReviewChart({
  allowPaperSubmission,
  isLoading,
  isRosterCycle,
  onOpenApplications,
  quota,
  stats,
}: CycleDetailReviewChartProps) {
  const [hoveredKey, setHoveredKey] = useState<ReviewSliceKey | null>(null);

  const model = useMemo(
    () => buildCycleReviewChartModel(stats, { isRosterCycle }),
    [stats, isRosterCycle],
  );

  const layout = useMemo(
    () =>
      computeCalloutDonutLayout(model.slices, {
        cx: DONUT_CX,
        cy: DONUT_CY,
        height: SVG_HEIGHT,
        innerR: DONUT_INNER_R,
        outerR: DONUT_OUTER_R,
      }),
    [model.slices],
  );

  const mobileLayout = useMemo(
    () =>
      computeCalloutDonutLayout(model.slices, {
        cx: 100,
        cy: 100,
        height: 200,
        innerR: 63,
        outerR: 85,
      }),
    [model.slices],
  );

  const activeSlice = hoveredKey ? (layout.find((item) => item.key === hoveredKey) ?? null) : null;

  const centerPercent = activeSlice ? activeSlice.percent : model.reviewedPercent;
  const centerLabel = activeSlice ? activeSlice.label : 'Đã duyệt';
  const centerFraction = activeSlice
    ? `${activeSlice.count} / ${model.chartTotal} hồ sơ`
    : `${model.decidedCount} / ${model.submittedTotal} hồ sơ`;

  const showQuotaChip = !isRosterCycle && Boolean(quota) && model.submittedTotal > 0;
  const showMethodChip = allowPaperSubmission && (model.onlineCount > 0 || model.paperCount > 0);

  const handleSliceKeyDown = (event: KeyboardEvent<SVGGElement>, targetTab: AppListTab) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpenApplications(targetTab);
    }
  };

  return (
    <section
      aria-label="Tiến độ duyệt hồ sơ"
      className="rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-2xs sm:px-5 sm:py-4.5 dark:border-neutral-800 dark:bg-neutral-900"
    >
      {/* Clean single header row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
            Tiến độ duyệt hồ sơ
          </h2>
          {!isLoading && showQuotaChip && (
            <span className="border-drive-blue/25 bg-drive-blue-container/40 text-drive-blue-on-container inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tabular-nums dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-200">
              Đạt chỉ tiêu:{' '}
              <strong className="ml-1 font-bold">
                {model.passedCount} / {quota}
              </strong>
            </span>
          )}
          {!isLoading && showMethodChip && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
              <span>
                Trực tuyến{' '}
                <strong className="font-bold text-slate-900 dark:text-neutral-100">
                  {model.onlineCount}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Bản giấy{' '}
                <strong className="font-bold text-slate-900 dark:text-neutral-100">
                  {model.paperCount}
                </strong>
              </span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenApplications()}
          className="text-drive-blue hover:text-drive-blue-hover focus-visible:outline-drive-blue inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 sm:text-sm"
        >
          <span>Xem danh sách hồ sơ</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Body: Loading / Empty / Centered Callout Donut */}
      {isLoading ? (
        <div className="flex items-center justify-center py-10">
          <div className="size-44 animate-pulse rounded-full border-[22px] border-slate-100 dark:border-neutral-800" />
        </div>
      ) : model.chartTotal === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <span className="bg-drive-card flex size-10 items-center justify-center rounded-full text-slate-400 dark:bg-neutral-800 dark:text-neutral-500">
            <Inbox className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-2.5 text-sm font-semibold text-slate-700 dark:text-neutral-200">
            Chưa có hồ sơ trong đợt này
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
            Biểu đồ tiến độ duyệt sẽ hiển thị ngay khi có sinh viên nộp hồ sơ.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet: Centered Donut with radial+elbow leader lines */}
          <div className="hidden justify-center pt-1 sm:flex">
            <svg
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              className="h-auto w-full max-w-[760px] overflow-visible select-none"
              role="img"
              aria-label={`Biểu đồ tiến độ duyệt hồ sơ: ${model.reviewedPercent}% đã duyệt (${model.decidedCount} trên ${model.submittedTotal} hồ sơ)`}
            >
              {/* Background ring */}
              <circle
                cx={DONUT_CX}
                cy={DONUT_CY}
                r={DONUT_RING_R}
                fill="none"
                stroke="var(--color-surface-2, #E2E8F0)"
                strokeWidth={DONUT_STROKE_W}
              />

              {/* Slices + Callout leader lines + labels */}
              {layout.map((item) => {
                const isActive = hoveredKey === item.key;
                const isDimmed = hoveredKey !== null && !isActive;
                return (
                  <g
                    key={item.key}
                    role="button"
                    tabIndex={0}
                    aria-label={`${item.label}: ${item.count} hồ sơ (${item.percent}%). Nhấn để mở danh sách`}
                    className="cursor-pointer outline-none"
                    style={{
                      opacity: isDimmed ? 0.38 : 1,
                      transition: 'opacity 150ms ease',
                    }}
                    onMouseEnter={() => setHoveredKey(item.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onFocus={() => setHoveredKey(item.key)}
                    onBlur={() => setHoveredKey(null)}
                    onClick={() => onOpenApplications(item.targetTab)}
                    onKeyDown={(event) => handleSliceKeyDown(event, item.targetTab)}
                  >
                    {item.isFullCircle ? (
                      <circle
                        cx={DONUT_CX}
                        cy={DONUT_CY}
                        r={DONUT_RING_R}
                        fill="none"
                        stroke={item.color}
                        strokeWidth={isActive ? DONUT_STROKE_W + 3 : DONUT_STROKE_W}
                        style={{ transition: 'stroke-width 150ms ease' }}
                      />
                    ) : (
                      <path
                        d={item.arcPath}
                        fill={item.color}
                        style={{
                          transform: isActive ? 'scale(1.03)' : 'scale(1)',
                          transformOrigin: `${DONUT_CX}px ${DONUT_CY}px`,
                          transition: 'transform 150ms ease',
                        }}
                      />
                    )}

                    {/* Dot on outer slice edge */}
                    <circle
                      cx={item.anchorX}
                      cy={item.anchorY}
                      r={isActive ? 3.8 : 3}
                      fill={item.color}
                    />

                    {/* Elbow callout line */}
                    <polyline
                      points={`${item.anchorX.toFixed(1)},${item.anchorY.toFixed(1)} ${item.bendX.toFixed(1)},${item.targetY.toFixed(1)} ${item.lineEndX.toFixed(1)},${item.targetY.toFixed(1)}`}
                      fill="none"
                      stroke={item.color}
                      strokeWidth={isActive ? 2.2 : 1.5}
                      strokeOpacity={isActive ? 1 : 0.72}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Status label */}
                    <text
                      x={item.textX}
                      y={item.targetY - 2}
                      textAnchor={item.textAnchor}
                      fill="var(--color-fg, #0F172A)"
                      fontSize={13}
                      fontWeight={isActive ? 700 : 600}
                    >
                      {item.label}
                    </text>

                    {/* Count & percent */}
                    <text
                      x={item.textX}
                      y={item.targetY + 14}
                      textAnchor={item.textAnchor}
                      fill="var(--color-fg-muted, #64748B)"
                      fontSize={12}
                      fontWeight={600}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {item.count} hồ sơ ({item.percent}%)
                    </text>
                  </g>
                );
              })}

              {/* Center summary readout */}
              <text
                x={DONUT_CX}
                y={DONUT_CY - 4}
                textAnchor="middle"
                fill={activeSlice ? activeSlice.color : 'var(--color-accent, #0B57D0)'}
                fontSize={30}
                fontWeight={800}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {centerPercent}%
              </text>
              <text
                x={DONUT_CX}
                y={DONUT_CY + 15}
                textAnchor="middle"
                fill="var(--color-fg, #334155)"
                fontSize={12}
                fontWeight={600}
              >
                {centerLabel}
              </text>
              <text
                x={DONUT_CX}
                y={DONUT_CY + 31}
                textAnchor="middle"
                fill="var(--color-fg-muted, #64748B)"
                fontSize={11}
                fontWeight={500}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {centerFraction}
              </text>
            </svg>
          </div>

          {/* Mobile (< 640px): Compact centered donut + clean 2-column clickable labels */}
          <div className="flex flex-col items-center gap-4 pt-3 sm:hidden">
            <div className="relative size-44">
              <svg
                viewBox="0 0 200 200"
                className="size-full"
                aria-label={`Tiến độ duyệt hồ sơ: ${model.reviewedPercent}%`}
              >
                <circle
                  cx="100"
                  cy="100"
                  r="74"
                  fill="none"
                  stroke="var(--color-surface-2, #E2E8F0)"
                  strokeWidth="22"
                />
                {mobileLayout.map((item) =>
                  item.isFullCircle ? (
                    <circle
                      key={item.key}
                      cx="100"
                      cy="100"
                      r="74"
                      fill="none"
                      stroke={item.color}
                      strokeWidth="22"
                    />
                  ) : (
                    <path key={item.key} d={item.arcPath} fill={item.color} />
                  ),
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-drive-blue text-2xl font-extrabold tabular-nums">
                  {model.reviewedPercent}%
                </span>
                <span className="text-xs font-semibold text-slate-700 dark:text-neutral-200">
                  Đã duyệt
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums dark:text-neutral-400">
                  {model.decidedCount} / {model.submittedTotal}
                </span>
              </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-2">
              {model.slices.map((slice) => (
                <button
                  key={slice.key}
                  type="button"
                  onClick={() => onOpenApplications(slice.targetTab)}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200/75 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:bg-slate-100/80 dark:border-neutral-800 dark:bg-neutral-800/60"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold text-slate-800 dark:text-neutral-200">
                      {slice.label}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-bold text-slate-900 tabular-nums dark:text-neutral-100">
                    {slice.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
