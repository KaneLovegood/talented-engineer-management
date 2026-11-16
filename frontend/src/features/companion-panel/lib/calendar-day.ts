import type { CalendarItem } from '@/features/companion-panel/types/companion.types';

export function getDayRange(day: Date): { from: string; to: string } {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0);
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 0, 0, 0, 0);

  return {
    from: start.toISOString(),
    to: end.toISOString(),
  };
}

export function splitDayItems(
  items: CalendarItem[],
  day: Date,
): {
  milestones: CalendarItem[];
  timed: CalendarItem[];
} {
  const startOfDay = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();
  const endOfDay = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate() + 1,
    0,
    0,
    0,
    0,
  ).getTime();

  const milestones: CalendarItem[] = [];
  const timed: CalendarItem[] = [];

  for (const item of items) {
    if (item.source === 'CYCLE') {
      const itemTime = new Date(item.startTime).getTime();
      // Keep milestones within [startOfDay, endOfDay)
      if (itemTime >= startOfDay && itemTime < endOfDay) {
        milestones.push(item);
      }
    } else {
      // Personal timed events
      timed.push(item);
    }
  }

  // Sort timed events ascending by startTime
  timed.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  // Sort milestones ascending by startTime
  milestones.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  return { milestones, timed };
}

/**
 * Calculates start offset in minutes from 00:00 of the given day, clamped between 0 and 1440.
 */
export function getEventDayOffsetMinutes(timeStr: string, day: Date): number {
  const time = new Date(timeStr);
  const startOfDay = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();
  const diffMinutes = Math.floor((time.getTime() - startOfDay) / (60 * 1000));
  return Math.max(0, Math.min(1440, diffMinutes));
}

export interface CalendarGridDay {
  date: Date;
  inCurrentMonth: boolean;
}

/** Returns 42 days (6 weeks x 7 columns, starting Sunday) for a mini month calendar grid. */
export function getMonthCalendarDays(year: number, month: number): CalendarGridDay[] {
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = firstOfMonth.getDay();
  const gridStart = new Date(year, month, 1 - startOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index,
    );
    return {
      date,
      inCurrentMonth: date.getMonth() === month && date.getFullYear() === year,
    };
  });
}

/** Checks whether two Date objects fall on the same local calendar day. */
export function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Calculates duration in minutes, with minimum 30 minutes for readable display.
 */
export function getEventDurationMinutes(startTimeStr: string, endTimeStr: string): number {
  const start = new Date(startTimeStr).getTime();
  const end = new Date(endTimeStr).getTime();
  const diff = Math.floor((end - start) / (60 * 1000));
  return Math.max(30, diff);
}
