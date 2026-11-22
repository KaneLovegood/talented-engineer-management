'use client';

import { ArrowUpRight, Inbox } from 'lucide-react';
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

const SVG_WIDTH = 480;
const SVG_HEIGHT = 216;
const DONUT_CX = 240;
const DONUT_CY = 108;
const DONUT_OUTER_R = 74;
const DONUT_INNER_R = 50;
const DONUT_RING_R = (DONUT_OUTER_R + DONUT_INNER_R) / 2;
const DONUT_STROKE_W = DONUT_OUTER_R - DONUT_INNER_R;

/**
 * Interactive callout leader-line Donut Chart ("kiểu nối dây") housed in a soft Material 3
 * tonal panel that aligns top-to-bottom with the twin Google Calendar panel in Band 2.
 */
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
        bendOffset: 18,
        cx: DONUT_CX,
        cy: DONUT_CY,
        height: SVG_HEIGHT,
        innerR: DONUT_INNER_R,
        lineOffset: 46,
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
        innerR: 60,
        outerR: 84,
      }),
    [model.slices],
  );

  const activeSlice = hoveredKey ? (layout.find((item) => item.key === hoveredKey) ?? null) : null;

  const centerPercent = activeSlice ? activeSlice.percent : model.reviewedPercent;
  const centerLabel = activeSlice ? activeSlice.label : 'Đã duyệt';
  const centerFraction = activeSlice
    ? `${activeSlice.count} / ${model.chartTotal}`
    : `${model.decidedCount} / ${model.submittedTotal}`;

  const showQuotaChip = !isRosterCycle && Boolean(quota) && model.submittedTotal > 0;
  const showMethodMeta = allowPaperSubmission && (model.onlineCount > 0 || model.paperCount > 0);

  const handleSliceKeyDown = (event: KeyboardEvent<SVGGElement>, targetTab: AppListTab) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpenApplications(targetTab);
    }
  };

  return (
    <div className="bg-drive-card/60 flex h-full flex-col justify-between rounded-2xl p-4 sm:p-5 dark:bg-neutral-800/60">
      {/* Header aligned to the exact `h-7` height of the twin Google Calendar header */}
      <div className="flex h-7 items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-800 dark:text-neutral-100">
          Tiến độ duyệt hồ sơ
        </span>
        <button
          type="button"
          onClick={() => onOpenApplications()}
          className="text-drive-blue hover:text-drive-blue-hover inline-flex cursor-pointer items-center gap-0.5 text-xs font-semibold transition-colors hover:underline dark:text-blue-300"
        >
          <span>Xem hồ sơ</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Body: Loading / Empty / Callout Leader-Line Donut */}
      {isLoading ? (
        <div className="flex flex-1 items-center justify-center py-6">
          <div className="size-36 animate-pulse rounded-full border-[20px] border-white/80 dark:border-neutral-700" />
        </div>
      ) : model.chartTotal === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-white text-slate-400 shadow-2xs dark:bg-neutral-800 dark:text-neutral-500">
            <Inbox className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-2.5 text-sm font-semibold text-slate-700 dark:text-neutral-200">
            Chưa có hồ sơ trong đợt này
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
            Biểu đồ sẽ hiển thị ngay khi có sinh viên nộp hồ sơ.
          </p>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center py-2">
          {/* Desktop & Tablet: Centered Callout Leader-Line Donut */}
          <div className="hidden w-full justify-center sm:flex">
            <svg
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              className="h-auto w-full max-w-[480px] overflow-visible select-none"
              role="img"
              aria-label={`Biểu đồ tiến độ duyệt hồ sơ: ${model.reviewedPercent}% đã duyệt (${model.decidedCount} trên ${model.submittedTotal} hồ sơ)`}
            >
              <circle
                cx={DONUT_CX}
                cy={DONUT_CY}
                r={DONUT_RING_R}
                fill="none"
                stroke="var(--color-bg, #FFFFFF)"
                strokeWidth={DONUT_STROKE_W}
              />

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

                    <circle
                      cx={item.anchorX}
                      cy={item.anchorY}
                      r={isActive ? 3.5 : 2.8}
                      fill={item.color}
                    />

                    <polyline
                      points={`${item.anchorX.toFixed(1)},${item.anchorY.toFixed(1)} ${item.bendX.toFixed(1)},${item.targetY.toFixed(1)} ${item.lineEndX.toFixed(1)},${item.targetY.toFixed(1)}`}
                      fill="none"
                      stroke={item.color}
                      strokeWidth={isActive ? 2.2 : 1.5}
                      strokeOpacity={isActive ? 1 : 0.72}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    <text
                      x={item.textX}
                      y={item.targetY - 2}
                      textAnchor={item.textAnchor}
                      fill="var(--color-fg, #0F172A)"
                      fontSize={12.5}
                      fontWeight={isActive ? 700 : 600}
                    >
                      {item.label}
                    </text>

                    <text
                      x={item.textX}
                      y={item.targetY + 13}
                      textAnchor={item.textAnchor}
                      fill="var(--color-fg-muted, #64748B)"
                      fontSize={11.5}
                      fontWeight={500}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {item.count} hồ sơ ({item.percent}%)
                    </text>
                  </g>
                );
              })}

              <text
                x={DONUT_CX}
                y={DONUT_CY - 7}
                textAnchor="middle"
                fill={activeSlice ? activeSlice.color : 'var(--color-accent, #0B57D0)'}
                fontSize={24}
                fontWeight={800}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {centerPercent}%
              </text>
              <text
                x={DONUT_CX}
                y={DONUT_CY + 10}
                textAnchor="middle"
                fill="var(--color-fg, #334155)"
                fontSize={11.5}
                fontWeight={600}
              >
                {centerLabel}
              </text>
              <text
                x={DONUT_CX}
                y={DONUT_CY + 24}
                textAnchor="middle"
                fill="var(--color-fg-muted, #64748B)"
                fontSize={10.5}
                fontWeight={500}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {centerFraction}
              </text>
            </svg>
          </div>

          {/* Mobile (< 640px): Compact centered donut + clean 2-column clickable labels */}
          <div className="flex w-full flex-col items-center gap-4 sm:hidden">
            <div className="relative size-40">
              <svg
                viewBox="0 0 200 200"
                className="size-full"
                aria-label={`Tiến độ duyệt hồ sơ: ${model.reviewedPercent}%`}
              >
                <circle
                  cx="100"
                  cy="100"
                  r="72"
                  fill="none"
                  stroke="var(--color-bg, #FFFFFF)"
                  strokeWidth="24"
                />
                {mobileLayout.map((item) =>
                  item.isFullCircle ? (
                    <circle
                      key={item.key}
                      cx="100"
                      cy="100"
                      r="72"
                      fill="none"
                      stroke={item.color}
                      strokeWidth="24"
                    />
                  ) : (
                    <path key={item.key} d={item.arcPath} fill={item.color} />
                  ),
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-drive-blue text-2xl font-bold tabular-nums">
                  {model.reviewedPercent}%
                </span>
                <span className="text-xs font-semibold text-slate-700 dark:text-neutral-200">
                  Đã duyệt
                </span>
                <span className="text-xs text-slate-500 tabular-nums dark:text-neutral-400">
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
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-left transition-colors hover:bg-slate-50 dark:bg-neutral-900"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-medium text-slate-800 dark:text-neutral-200">
                      {slice.label}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums dark:text-neutral-100">
                    {slice.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Footer Strip aligned on the exact same bottom baseline as the Calendar Legend */}
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-200/70 pt-2.5 text-xs text-slate-500 tabular-nums dark:border-neutral-700/70 dark:text-neutral-400">
        {showQuotaChip ? (
          <span>
            Đạt chỉ tiêu:{' '}
            <strong className="font-semibold text-slate-800 dark:text-neutral-200">
              {model.passedCount}/{quota}
            </strong>
          </span>
        ) : (
          <span>
            Tổng đã nộp:{' '}
            <strong className="font-semibold text-slate-800 dark:text-neutral-200">
              {model.submittedTotal} hồ sơ
            </strong>
          </span>
        )}
        {showMethodMeta && (
          <span>
            Trực tuyến {model.onlineCount} · Giấy {model.paperCount}
          </span>
        )}
      </div>
    </div>
  );
}
