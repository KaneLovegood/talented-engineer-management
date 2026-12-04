import { describe, expect, it } from 'vitest';

import {
  buildCycleMiniCalendar,
  getCycleScheduleError,
  resolveSmartPopoverRole,
  stepCasioHour,
  stepCasioMinute,
  validateDayRoleCommit,
} from './cycle-schedule-calendar';

describe('getCycleScheduleError', () => {
  const now = new Date('2026-11-21T12:00').getTime();

  it('allows a past start and an end at or after the current time', () => {
    expect(getCycleScheduleError('2026-11-20T08:00', '2026-11-21T12:00', now)).toBeNull();
    expect(getCycleScheduleError('2026-11-20T08:00', '2026-11-21T12:01', now)).toBeNull();
  });

  it('rejects an end earlier than now even when it follows the start', () => {
    expect(getCycleScheduleError('2026-11-20T08:00', '2026-11-21T11:59', now)).toContain('quá khứ');
  });

  it.each(['2026-11-22T11:59', '2026-11-22T12:00'])(
    'rejects an end at or before the start (%s)',
    (end) => {
      expect(getCycleScheduleError('2026-11-22T12:00', end, now)).toContain(
        'sau thời gian bắt đầu',
      );
    },
  );
});

describe('buildCycleMiniCalendar', () => {
  it('builds a 3-week calendar window covering 09/11 to 23/11 with start, today, and end marks', () => {
    const now = new Date(2026, 10, 21, 12, 0).getTime();
    const start = new Date(2026, 10, 9, 17, 49).toISOString();
    const end = new Date(2026, 10, 23, 17, 49).toISOString();

    const model = buildCycleMiniCalendar(start, end, 'IN_PROGRESS', now);
    expect(model).not.toBeNull();
    expect(model?.weeksCount).toBe(3);
    expect(model?.cells).toHaveLength(21);
    expect(model?.monthLabel).toBe('Tháng 11, 2026');
    expect(model?.hasTodayInWindow).toBe(true);

    const startCell = model?.cells.find((c) => c.isStart);
    const todayCell = model?.cells.find((c) => c.isToday);
    const endCell = model?.cells.find((c) => c.isEnd);
    expect(startCell?.dayLabel).toBe('09');
    expect(todayCell?.dayLabel).toBe('21');
    expect(endCell?.dayLabel).toBe('23');
    expect(model?.cells.filter((c) => c.isInRange)).toHaveLength(15);
  });

  it('caps multi-month cycles at 5 weeks anchored to end for active cycles and start for drafts', () => {
    const start = new Date(2026, 9, 1, 8, 0).toISOString();
    const end = new Date(2026, 11, 20, 17, 0).toISOString();

    const activeModel = buildCycleMiniCalendar(start, end, 'IN_PROGRESS');
    expect(activeModel?.weeksCount).toBe(5);
    expect(activeModel?.cells.some((c) => c.isEnd)).toBe(true);

    const draftModel = buildCycleMiniCalendar(start, end, 'DRAFT');
    expect(draftModel?.weeksCount).toBe(5);
    expect(draftModel?.cells.some((c) => c.isStart)).toBe(true);
  });

  it('returns null for invalid dates', () => {
    expect(buildCycleMiniCalendar('invalid', '2026-11-23T00:00:00Z', 'DRAFT')).toBeNull();
  });
});

describe('Casio clock stepping and day-role popover helpers', () => {
  it('wraps hours 00↔23 and steps minutes by 5 with wrap-around', () => {
    expect(stepCasioHour('23:15', 1)).toBe('00:15');
    expect(stepCasioHour('00:15', -1)).toBe('23:15');
    expect(stepCasioMinute('08:57', 5)).toBe('08:00');
    expect(stepCasioMinute('08:00', -5)).toBe('08:55');
    expect(stepCasioMinute('08:02', -5)).toBe('08:00');
  });

  it('resolves smart default role for clicked day', () => {
    expect(
      resolveSmartPopoverRole({
        clickedDayKey: '2026-11-22',
        currentEndDate: '2026-12-05T23:59',
        currentStartDate: '2026-11-22T08:00',
        lastCommittedRole: 'start',
      }),
    ).toBe('start');

    expect(
      resolveSmartPopoverRole({
        clickedDayKey: '2026-12-05',
        currentEndDate: '2026-12-05T23:59',
        currentStartDate: '2026-11-22T08:00',
        lastCommittedRole: null,
      }),
    ).toBe('end');

    expect(
      resolveSmartPopoverRole({
        clickedDayKey: '2026-11-28',
        currentEndDate: '2026-12-05T23:59',
        currentStartDate: '2026-11-22T08:00',
        lastCommittedRole: 'start',
      }),
    ).toBe('end');
  });

  it('allows past starts, checks same-day times, and shifts the end when needed', () => {
    const nowMs = new Date('2026-11-21T12:00').getTime();
    const pastStart = validateDayRoleCommit({
      clickedDayKey: '2026-11-20',
      currentEndDate: '2026-12-05T23:59',
      currentStartDate: '2026-11-22T08:00',
      nowMs,
      role: 'start',
      time: '08:00',
    });
    expect(pastStart.error).toBeNull();
    expect(pastStart.nextStartDate).toBe('2026-11-20T08:00');

    const pastEnd = validateDayRoleCommit({
      clickedDayKey: '2026-11-21',
      currentEndDate: '2026-12-05T23:59',
      currentStartDate: '2026-11-20T08:00',
      nowMs,
      role: 'end',
      time: '11:59',
    });
    expect(pastEnd.error).toContain('quá khứ');

    const sameDayInvalid = validateDayRoleCommit({
      clickedDayKey: '2026-11-22',
      currentEndDate: '2026-12-05T23:59',
      currentStartDate: '2026-11-22T14:00',
      nowMs,
      role: 'end',
      time: '12:00',
    });
    expect(sameDayInvalid.error).toContain('sau bắt đầu');

    const sameDayValid = validateDayRoleCommit({
      clickedDayKey: '2026-11-22',
      currentEndDate: '2026-12-05T23:59',
      currentStartDate: '2026-11-22T08:00',
      nowMs,
      role: 'end',
      time: '17:00',
    });
    expect(sameDayValid.error).toBeNull();
    expect(sameDayValid.nextEndDate).toBe('2026-11-22T17:00');

    const shiftedStart = validateDayRoleCommit({
      clickedDayKey: '2026-12-10',
      currentEndDate: '2026-12-05T23:59',
      currentStartDate: '2026-11-22T08:00',
      nowMs,
      role: 'start',
      time: '08:00',
    });
    expect(shiftedStart.error).toBeNull();
    expect(shiftedStart.info).toContain('+14 ngày');
    expect(shiftedStart.nextStartDate).toBe('2026-12-10T08:00');
    expect(shiftedStart.nextEndDate).toBe('2026-12-24T23:59');
  });
});
