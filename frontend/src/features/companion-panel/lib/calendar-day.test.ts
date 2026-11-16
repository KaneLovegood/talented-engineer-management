import { describe, expect, it } from 'vitest';

import type { CalendarItem } from '@/features/companion-panel/types/companion.types';

import {
  getDayRange,
  getEventDayOffsetMinutes,
  getEventDurationMinutes,
  splitDayItems,
} from './calendar-day';

describe('calendar-day utilities', () => {
  it('getDayRange returns local-midnight to next-midnight ISO strings', () => {
    const testDate = new Date(2026, 10, 16, 14, 30); // 16 Nov 2026
    const { from, to } = getDayRange(testDate);

    const fromDate = new Date(from);
    const toDate = new Date(to);

    expect(fromDate.getFullYear()).toBe(2026);
    expect(fromDate.getMonth()).toBe(10);
    expect(fromDate.getDate()).toBe(16);
    expect(fromDate.getHours()).toBe(0);
    expect(fromDate.getMinutes()).toBe(0);

    expect(toDate.getDate()).toBe(17);
    expect(toDate.getHours()).toBe(0);
  });

  it('splitDayItems separates cycle milestones and personal timed items', () => {
    const day = new Date(2026, 10, 16, 0, 0, 0);
    const items: CalendarItem[] = [
      {
        id: 'c1',
        source: 'CYCLE',
        title: 'Hạn nộp hồ sơ',
        startTime: new Date(2026, 10, 16, 17, 0).toISOString(),
        endTime: new Date(2026, 10, 16, 17, 0).toISOString(),
        location: null,
        cycleId: 'cycle-1',
      },
      {
        id: 'c2-outside',
        source: 'CYCLE',
        title: 'Mốc ngày mai',
        startTime: new Date(2026, 10, 17, 0, 0).toISOString(),
        endTime: new Date(2026, 10, 17, 0, 0).toISOString(),
        location: null,
        cycleId: 'cycle-2',
      },
      {
        id: 'p1',
        source: 'PERSONAL',
        title: 'Gặp cố vấn',
        startTime: new Date(2026, 10, 16, 9, 30).toISOString(),
        endTime: new Date(2026, 10, 16, 10, 30).toISOString(),
        location: 'Văn phòng KSTN',
        cycleId: null,
      },
    ];

    const { milestones, timed } = splitDayItems(items, day);

    expect(milestones).toHaveLength(1);
    expect(milestones[0].id).toBe('c1');

    expect(timed).toHaveLength(1);
    expect(timed[0].id).toBe('p1');
  });

  it('getEventDayOffsetMinutes calculates minutes from midnight', () => {
    const day = new Date(2026, 10, 16);
    const eventTime = new Date(2026, 10, 16, 8, 45).toISOString();
    expect(getEventDayOffsetMinutes(eventTime, day)).toBe(8 * 60 + 45);
  });

  it('getEventDurationMinutes returns minimum 30 minutes', () => {
    const start = new Date(2026, 10, 16, 10, 0).toISOString();
    const endShort = new Date(2026, 10, 16, 10, 10).toISOString();
    const endLong = new Date(2026, 10, 16, 11, 15).toISOString();

    expect(getEventDurationMinutes(start, endShort)).toBe(30);
    expect(getEventDurationMinutes(start, endLong)).toBe(75);
  });
});
