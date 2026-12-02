import { describe, expect, it } from 'vitest';

import {
  buildCycleReviewChartModel,
  computeCalloutDonutLayout,
  computeCycleScheduleProgress,
  parseCalendarDateParts,
} from './cycle-overview-metrics';

describe('cycle-overview-metrics', () => {
  describe('computeCycleScheduleProgress', () => {
    it('computes elapsed progress and remaining days for an active cycle', () => {
      const start = '2026-11-09T10:00:00.000Z';
      const end = '2026-11-23T10:00:00.000Z';
      const now = new Date('2026-11-21T10:00:00.000Z').getTime();

      const result = computeCycleScheduleProgress(
        {
          applicationEndAt: end,
          applicationStartAt: start,
          intakePaused: false,
          status: 'IN_PROGRESS',
        },
        now,
      );

      expect(result.badgeLabel).toBe('Còn 2 ngày');
      expect(result.badgeTone).toBe('blue');
      expect(result.progressPercent).toBe(86);
      expect(result.totalDays).toBe(14);
      expect(result.elapsedDays).toBe(12);
      expect(result.headerSummary).toBe('Tổng 14 ngày · 86% thời gian');
      expect(result.countdownSubLabel).toBe('Đã qua 12 / 14 ngày');
    });

    it('parses calendar-leaf date parts accurately', () => {
      const parts = parseCalendarDateParts('2026-11-09T10:49:00.000Z');
      expect(parts).not.toBeNull();
      expect(parts?.monthShort).toBe('Th11');
      expect(parts?.day).toBe('09');
      expect(parts?.fullDate).toBe('09/11/2026');
      expect(parts?.weekdayLabel).toMatch(/^Thứ|Chủ nhật/);
      expect(parseCalendarDateParts('')).toBeNull();
    });

    it('reports paused, ended, and draft-upcoming states accurately', () => {
      const now = new Date('2026-11-10T00:00:00.000Z').getTime();

      expect(
        computeCycleScheduleProgress(
          {
            applicationEndAt: '2026-11-20T00:00:00.000Z',
            applicationStartAt: '2026-11-05T00:00:00.000Z',
            intakePaused: true,
            status: 'IN_PROGRESS',
          },
          now,
        ),
      ).toMatchObject({ badgeLabel: 'Tạm dừng nhận', badgeTone: 'rose' });

      expect(
        computeCycleScheduleProgress(
          {
            applicationEndAt: '2026-11-20T00:00:00.000Z',
            applicationStartAt: '2026-11-05T00:00:00.000Z',
            status: 'ENDED',
          },
          now,
        ),
      ).toMatchObject({ badgeLabel: 'Đã đóng', badgeTone: 'slate', progressPercent: 100 });

      expect(
        computeCycleScheduleProgress(
          {
            applicationEndAt: '2026-11-20T00:00:00.000Z',
            applicationStartAt: '2026-11-13T00:00:00.000Z',
            status: 'DRAFT',
          },
          now,
        ),
      ).toMatchObject({ badgeLabel: 'Mở sau 3 ngày', badgeTone: 'amber', progressPercent: 0 });
    });
  });

  describe('buildCycleReviewChartModel', () => {
    it('groups review statuses with canonical "duyệt" labels and omits zero slices', () => {
      const model = buildCycleReviewChartModel(
        {
          byCycle: [{ count: 20, cycleId: 'c1' }],
          byStatus: {
            APPROVED: 9,
            CLASS_ASSIGNED: 2,
            NEEDS_SUPPLEMENT: 2,
            PENDING: 5,
            REJECTED: 2,
          },
          bySubmissionMethod: { ONLINE: 16, PAPER: 4 },
          total: 20,
          unsubmittedCount: 3,
        },
        { isRosterCycle: false },
      );

      expect(model.reviewedPercent).toBe(65);
      expect(model.decidedCount).toBe(13);
      expect(model.passedCount).toBe(11);
      expect(model.onlineCount).toBe(16);
      expect(model.paperCount).toBe(4);
      expect(model.slices.map((s) => s.label)).toEqual([
        'Đã duyệt đạt',
        'Đã xác nhận',
        'Không đạt',
        'Cần bổ sung',
        'Chờ duyệt',
      ]);
      expect(model.slices.find((s) => s.key === 'supplement')?.targetTab).toBe('DECIDED');
      expect(model.slices.some((s) => s.label.toLowerCase().includes('thẩm định'))).toBe(false);
    });

    it('includes unsubmitted slice only for roster cycles', () => {
      const model = buildCycleReviewChartModel(
        {
          byCycle: [{ count: 8, cycleId: 'c1' }],
          byStatus: { APPROVED: 8 },
          total: 8,
          unsubmittedCount: 2,
        },
        { isRosterCycle: true },
      );

      expect(model.chartTotal).toBe(10);
      expect(model.slices.map((s) => s.key)).toEqual(['approved', 'unsubmitted']);
    });
  });

  describe('computeCalloutDonutLayout', () => {
    it('prevents vertical label overlap on adjacent small slices', () => {
      const model = buildCycleReviewChartModel(
        {
          byCycle: [{ count: 20, cycleId: 'c1' }],
          byStatus: {
            APPROVED: 9,
            CLASS_ASSIGNED: 2,
            NEEDS_SUPPLEMENT: 2,
            PENDING: 5,
            REJECTED: 2,
          },
          total: 20,
        },
        { isRosterCycle: false },
      );

      const layout = computeCalloutDonutLayout(model.slices);
      expect(layout).toHaveLength(5);

      for (const side of ['left', 'right'] as const) {
        const group = layout
          .filter((item) => item.side === side)
          .sort((a, b) => a.targetY - b.targetY);
        for (let i = 1; i < group.length; i += 1) {
          expect(group[i].targetY - group[i - 1].targetY).toBeGreaterThanOrEqual(39.9);
        }
      }
    });

    it('handles single 100% slice without degenerate arc path', () => {
      const model = buildCycleReviewChartModel(
        {
          byCycle: [{ count: 5, cycleId: 'c1' }],
          byStatus: { PENDING: 5 },
          total: 5,
        },
        { isRosterCycle: false },
      );

      const layout = computeCalloutDonutLayout(model.slices);
      expect(layout).toHaveLength(1);
      expect(layout[0].isFullCircle).toBe(true);
      expect(layout[0].percent).toBe(100);
    });
  });
});
