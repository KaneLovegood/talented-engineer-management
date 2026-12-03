import type { ReviewChartSlice } from './cycle-overview-metrics';

export interface CalloutDonutSliceLayout extends ReviewChartSlice {
  anchorX: number;
  anchorY: number;
  arcPath: string;
  bendX: number;
  isFullCircle: boolean;
  lineEndX: number;
  midAngle: number;
  side: 'left' | 'right';
  targetY: number;
  textAnchor: 'start' | 'end';
  textX: number;
}

export interface CalloutDonutConfig {
  bendOffset?: number;
  cx: number;
  cy: number;
  height: number;
  innerR: number;
  lineOffset?: number;
  outerR: number;
}

const DEFAULT_DONUT_CONFIG: CalloutDonutConfig = {
  bendOffset: 18,
  cx: 380,
  cy: 128,
  height: 256,
  innerR: 60,
  lineOffset: 48,
  outerR: 88,
};

/** Computes donut arc paths and collision-free radial+elbow callout lines for each slice. */
export function computeCalloutDonutLayout(
  slices: ReviewChartSlice[],
  config: CalloutDonutConfig = DEFAULT_DONUT_CONFIG,
): CalloutDonutSliceLayout[] {
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  if (total <= 0 || slices.length === 0) {
    return [];
  }

  const { bendOffset = 18, cx, cy, height, innerR, lineOffset = 48, outerR } = config;
  const isSingleSlice = slices.length === 1;
  const gapAngle = isSingleSlice ? 0 : 0.026;

  let cursorAngle = -Math.PI / 2;
  const computed = slices.map((slice) => {
    const span = (slice.count / total) * Math.PI * 2;
    const effectiveGap = Math.min(gapAngle, span * 0.25);
    const start = cursorAngle + effectiveGap / 2;
    const end = cursorAngle + span - effectiveGap / 2;
    const midAngle = isSingleSlice ? 0 : cursorAngle + span / 2;
    cursorAngle += span;

    let arcPath = '';
    if (!isSingleSlice) {
      const p1x = cx + outerR * Math.cos(start);
      const p1y = cy + outerR * Math.sin(start);
      const p2x = cx + outerR * Math.cos(end);
      const p2y = cy + outerR * Math.sin(end);
      const p3x = cx + innerR * Math.cos(end);
      const p3y = cy + innerR * Math.sin(end);
      const p4x = cx + innerR * Math.cos(start);
      const p4y = cy + innerR * Math.sin(start);
      const largeArc = end - start > Math.PI ? 1 : 0;

      arcPath = [
        `M ${p1x.toFixed(2)} ${p1y.toFixed(2)}`,
        `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2x.toFixed(2)} ${p2y.toFixed(2)}`,
        `L ${p3x.toFixed(2)} ${p3y.toFixed(2)}`,
        `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4x.toFixed(2)} ${p4y.toFixed(2)}`,
        'Z',
      ].join(' ');
    }

    const side: 'left' | 'right' = Math.cos(midAngle) >= 0 ? 'right' : 'left';
    const anchorX = cx + (outerR + 3) * Math.cos(midAngle);
    const anchorY = cy + (outerR + 3) * Math.sin(midAngle);
    const rawTargetY = cy + (outerR + bendOffset) * Math.sin(midAngle);

    return {
      ...slice,
      anchorX,
      anchorY,
      arcPath,
      bendX: anchorX,
      isFullCircle: isSingleSlice,
      lineEndX: anchorX,
      midAngle,
      side,
      targetY: rawTargetY,
      textAnchor: (side === 'right' ? 'start' : 'end') as 'start' | 'end',
      textX: anchorX,
    };
  });

  // Two-pass vertical collision relaxation per side so labels never overlap
  const minGap = 40;
  const minY = 28;
  const maxY = height - 28;

  for (const side of ['right', 'left'] as const) {
    const group = computed
      .filter((item) => item.side === side)
      .sort((a, b) => a.targetY - b.targetY);

    for (let i = 0; i < group.length; i += 1) {
      if (group[i].targetY < minY) {
        group[i].targetY = minY;
      }
      if (i > 0 && group[i].targetY - group[i - 1].targetY < minGap) {
        group[i].targetY = group[i - 1].targetY + minGap;
      }
    }

    for (let i = group.length - 1; i >= 0; i -= 1) {
      if (group[i].targetY > maxY) {
        group[i].targetY = maxY;
      }
      if (i < group.length - 1 && group[i + 1].targetY - group[i].targetY < minGap) {
        group[i].targetY = group[i + 1].targetY - minGap;
      }
    }
  }

  for (const item of computed) {
    const isRight = item.side === 'right';
    const rawBendX = cx + (outerR + bendOffset) * Math.cos(item.midAngle);
    item.bendX = isRight
      ? Math.max(rawBendX, item.anchorX + 10)
      : Math.min(rawBendX, item.anchorX - 10);
    item.lineEndX = isRight
      ? Math.max(cx + outerR + lineOffset, item.bendX + 18)
      : Math.min(cx - outerR - lineOffset, item.bendX - 18);
    item.textX = isRight ? item.lineEndX + 8 : item.lineEndX - 8;
  }

  return computed;
}
