import { describe, expect, it } from 'vitest';

import type { CalendarItem } from '@/features/companion-panel/types/companion.types';

import {
  buildDayDotMap,
  computeOverlapColumns,
  getDayRange,
  getEventDayOffsetMinutes,
  getEventDurationMinutes,
  getMonthRange,
  getWeekDays,
  groupItemsByDay,
  parseLocalDateKey,
  splitDayItems,
  toLocalDateKey,
} from './calendar-day';

function makeItem(
  partial: Partial<CalendarItem> &
    Pick<CalendarItem, 'id' | 'source' | 'title' | 'startTime' | 'endTime'>,
): CalendarItem {
  return {
    location: null,
    cycleId: null,
    programId: null,
    programName: null,
    taskId: null,
    isCompleted: null,
    milestoneType: null,
    cycleStatus: null,
    ...partial,
  };
}

describe('calendar-day utilities', () => {
  it('getDayRange returns local-midnight to next-midnight ISO strings', () => {
    const testDate = new Date(2026, 10, 16, 14, 30);
    const { from, to } = getDayRange(testDate);

    const fromDate = new Date(from);
    const toDate = new Date(to);

    expect(fromDate.getFullYear()).toBe(2026);
    expect(fromDate.getMonth()).toBe(10);
    expect(fromDate.getDate()).toBe(16);
    expect(fromDate.getHours()).toBe(0);
    expect(toDate.getDate()).toBe(17);
    expect(toDate.getHours()).toBe(0);
  });

  it('splitDayItems separates cycle milestones, task deadlines, and personal timed items', () => {
    const day = new Date(2026, 10, 16, 0, 0, 0);
    const items: CalendarItem[] = [
      makeItem({
        id: 'c1',
        source: 'CYCLE',
        title: 'Hạn nộp hồ sơ',
        startTime: new Date(2026, 10, 16, 17, 0).toISOString(),
        endTime: new Date(2026, 10, 16, 17, 0).toISOString(),
        cycleId: 'cycle-1',
      }),
      makeItem({
        id: 'c2-outside',
        source: 'CYCLE',
        title: 'Mốc ngày mai',
        startTime: new Date(2026, 10, 17, 0, 0).toISOString(),
        endTime: new Date(2026, 10, 17, 0, 0).toISOString(),
        cycleId: 'cycle-2',
      }),
      makeItem({
        id: 'task:t1',
        source: 'TASK',
        title: 'Nộp minh chứng',
        startTime: new Date(2026, 10, 16, 23, 59).toISOString(),
        endTime: new Date(2026, 10, 16, 23, 59).toISOString(),
        taskId: 't1',
        isCompleted: false,
      }),
      makeItem({
        id: 'p1',
        source: 'PERSONAL',
        title: 'Gặp cố vấn',
        startTime: new Date(2026, 10, 16, 9, 30).toISOString(),
        endTime: new Date(2026, 10, 16, 10, 30).toISOString(),
        location: 'Văn phòng KSTN',
      }),
    ];

    const { milestones, tasks, timed } = splitDayItems(items, day);

    expect(milestones.map((m) => m.id)).toEqual(['c1']);
    expect(tasks.map((t) => t.id)).toEqual(['task:t1']);
    expect(timed.map((p) => p.id)).toEqual(['p1']);
  });

  it('getEventDayOffsetMinutes calculates minutes from midnight', () => {
    const day = new Date(2026, 10, 16);
    const eventTime = new Date(2026, 10, 16, 8, 45).toISOString();
    expect(getEventDayOffsetMinutes(eventTime, day)).toBe(8 * 60 + 45);
  });

  it('getEventDurationMinutes returns minimum 30 minutes and clamps overnight events to day bounds', () => {
    const day1 = new Date(2026, 10, 16);
    const day2 = new Date(2026, 10, 17);
    const start = new Date(2026, 10, 16, 22, 0).toISOString();
    const endOvernight = new Date(2026, 10, 17, 2, 0).toISOString();

    expect(
      getEventDurationMinutes(
        new Date(2026, 10, 16, 10, 0).toISOString(),
        new Date(2026, 10, 16, 10, 10).toISOString(),
      ),
    ).toBe(30);
    expect(getEventDurationMinutes(start, endOvernight, day1)).toBe(120);
    expect(getEventDurationMinutes(start, endOvernight, day2)).toBe(120);
  });

  it('formats and parses local date keys and generates week/month ranges within 62-day limit', () => {
    const key = toLocalDateKey(new Date(2026, 10, 5));
    expect(key).toBe('2026-11-05');
    expect(parseLocalDateKey(key)?.getDate()).toBe(5);
    expect(parseLocalDateKey('2026-02-31')).toBeNull();

    const weekDays = getWeekDays(new Date(2026, 10, 18)); // Wednesday
    expect(weekDays).toHaveLength(7);
    expect(weekDays[0].getDay()).toBe(1); // Monday

    const monthRange = getMonthRange(2026, 10, true);
    const diffDays =
      (new Date(monthRange.to).getTime() - new Date(monthRange.from).getTime()) / 86_400_000;
    expect(diffDays).toBe(42);
  });

  it('groups multi-day events and computes dot map + non-overlapping columns', () => {
    const day1 = new Date(2026, 10, 16);
    const day2 = new Date(2026, 10, 17);
    const e1 = makeItem({
      id: 'e1',
      source: 'PERSONAL',
      title: 'Sự kiện 1',
      startTime: new Date(2026, 10, 16, 9, 0).toISOString(),
      endTime: new Date(2026, 10, 16, 11, 0).toISOString(),
    });
    const e2 = makeItem({
      id: 'e2',
      source: 'PERSONAL',
      title: 'Sự kiện 2',
      startTime: new Date(2026, 10, 16, 10, 0).toISOString(),
      endTime: new Date(2026, 10, 17, 1, 0).toISOString(),
    });

    const grouped = groupItemsByDay([e1, e2], [day1, day2]);
    expect(grouped.get('2026-11-16')).toHaveLength(2);
    expect(grouped.get('2026-11-17')).toHaveLength(1);

    const dots = buildDayDotMap([e1, e2], [day1, day2]);
    expect(dots.get('2026-11-16')).toEqual({ hasCycle: false, hasPersonal: true, hasTask: false });

    const cols = computeOverlapColumns([e1, e2], day1);
    expect(cols).toHaveLength(2);
    expect(cols[0].totalCols).toBe(2);
    expect(cols[0].colIndex).not.toBe(cols[1].colIndex);
  });
});
