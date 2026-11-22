import type { CalendarItem } from '@/features/companion-panel/types/companion.types';

export interface CalendarGridDay {
  date: Date;
  inCurrentMonth: boolean;
}

export interface DayDotSummary {
  hasCycle: boolean;
  hasPersonal: boolean;
  hasTask: boolean;
}

export interface OverlapPositionedEvent {
  item: CalendarItem;
  colIndex: number;
  totalCols: number;
  topPx: number;
  heightPx: number;
}

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function getDayRange(day: Date): { from: string; to: string } {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0);
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 0, 0, 0, 0);

  return {
    from: start.toISOString(),
    to: end.toISOString(),
  };
}

function getLocalDayBounds(day: Date): { startOfDay: number; endOfDay: number } {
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
  return { startOfDay, endOfDay };
}

function overlapsDay(item: CalendarItem, startOfDay: number, endOfDay: number): boolean {
  const itemStart = new Date(item.startTime).getTime();
  if (item.source === 'CYCLE' || item.source === 'TASK') {
    return itemStart >= startOfDay && itemStart < endOfDay;
  }
  const itemEnd = new Date(item.endTime).getTime();
  if (itemEnd === itemStart) {
    return itemStart >= startOfDay && itemStart < endOfDay;
  }
  return itemStart < endOfDay && itemEnd > startOfDay;
}

export function splitDayItems(
  items: CalendarItem[],
  day: Date,
): {
  milestones: CalendarItem[];
  tasks: CalendarItem[];
  timed: CalendarItem[];
} {
  const { startOfDay, endOfDay } = getLocalDayBounds(day);

  const milestones: CalendarItem[] = [];
  const tasks: CalendarItem[] = [];
  const timed: CalendarItem[] = [];

  for (const item of items) {
    if (!overlapsDay(item, startOfDay, endOfDay)) {
      continue;
    }
    if (item.source === 'CYCLE') {
      milestones.push(item);
    } else if (item.source === 'TASK') {
      tasks.push(item);
    } else {
      timed.push(item);
    }
  }

  timed.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  milestones.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  tasks.sort((a, b) => {
    const completedDiff = Number(Boolean(a.isCompleted)) - Number(Boolean(b.isCompleted));
    if (completedDiff !== 0) {
      return completedDiff;
    }
    return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
  });

  return { milestones, tasks, timed };
}

/**
 * Calculates start offset in minutes from 00:00 of the given day, clamped between 0 and 1440.
 */
export function getEventDayOffsetMinutes(timeStr: string, day: Date): number {
  const time = new Date(timeStr);
  const { startOfDay } = getLocalDayBounds(day);
  const diffMinutes = Math.floor((time.getTime() - startOfDay) / (60 * 1000));
  return Math.max(0, Math.min(1440, diffMinutes));
}

/**
 * Calculates duration in minutes, with minimum 30 minutes for readable display.
 * When `day` is provided, clamps start/end within that local day so overnight events
 * stop cleanly at 24:00.
 */
export function getEventDurationMinutes(
  startTimeStr: string,
  endTimeStr: string,
  day?: Date,
): number {
  const start = new Date(startTimeStr).getTime();
  const end = new Date(endTimeStr).getTime();

  if (!day) {
    const diff = Math.floor((end - start) / (60 * 1000));
    return Math.max(30, diff);
  }

  const { startOfDay, endOfDay } = getLocalDayBounds(day);
  const clampedStart = Math.max(start, startOfDay);
  const clampedEnd = Math.min(end, endOfDay);
  const remaining = Math.max(0, Math.floor((endOfDay - clampedStart) / (60 * 1000)));
  if (remaining === 0) {
    return 0;
  }
  const diff = Math.floor((clampedEnd - clampedStart) / (60 * 1000));
  return Math.min(remaining, Math.max(30, diff));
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

/** Returns 42 days (6 weeks x 7 columns, starting Monday) for a full month grid. */
export function getMonthGridDaysMondayFirst(year: number, month: number): CalendarGridDay[] {
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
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

export function getMonthRange(
  year: number,
  month: number,
  mondayFirst = false,
): { from: string; to: string } {
  const days = mondayFirst
    ? getMonthGridDaysMondayFirst(year, month)
    : getMonthCalendarDays(year, month);
  const first = days[0].date;
  const last = days[days.length - 1].date;
  const start = new Date(first.getFullYear(), first.getMonth(), first.getDate(), 0, 0, 0, 0);
  const end = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1, 0, 0, 0, 0);
  return { from: start.toISOString(), to: end.toISOString() };
}

/** Returns 7 local days (Monday -> Sunday) containing `anchorDate`. */
export function getWeekDays(anchorDate: Date): Date[] {
  const offset = (anchorDate.getDay() + 6) % 7;
  const monday = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate() - offset,
    0,
    0,
    0,
    0,
  );
  return Array.from({ length: 7 }, (_, i) => {
    return new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 0, 0, 0, 0);
  });
}

export function getWeekRange(anchorDate: Date): { from: string; to: string } {
  const days = getWeekDays(anchorDate);
  const start = days[0];
  const last = days[6];
  const end = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1, 0, 0, 0, 0);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function getAgendaRange(anchorDate: Date, numDays = 30): { from: string; to: string } {
  const start = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate(),
    0,
    0,
    0,
    0,
  );
  const end = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate() + numDays,
    0,
    0,
    0,
    0,
  );
  return { from: start.toISOString(), to: end.toISOString() };
}

/** Checks whether two Date objects fall on the same local calendar day. */
export function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function groupItemsByDay(items: CalendarItem[], days: Date[]): Map<string, CalendarItem[]> {
  const map = new Map<string, CalendarItem[]>();
  const dayMeta = days.map((day) => ({
    key: toLocalDateKey(day),
    ...getLocalDayBounds(day),
  }));

  for (const { key } of dayMeta) {
    map.set(key, []);
  }

  for (const item of items) {
    for (const { key, startOfDay, endOfDay } of dayMeta) {
      if (overlapsDay(item, startOfDay, endOfDay)) {
        map.get(key)?.push(item);
      }
    }
  }

  for (const list of map.values()) {
    list.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }

  return map;
}

export function buildDayDotMap(items: CalendarItem[], days: Date[]): Map<string, DayDotSummary> {
  const grouped = groupItemsByDay(items, days);
  const dots = new Map<string, DayDotSummary>();

  for (const [key, dayItems] of grouped.entries()) {
    if (dayItems.length === 0) {
      continue;
    }
    let hasCycle = false;
    let hasPersonal = false;
    let hasTask = false;
    for (const item of dayItems) {
      if (item.source === 'CYCLE') {
        hasCycle = true;
      } else if (item.source === 'PERSONAL') {
        hasPersonal = true;
      } else if (item.source === 'TASK') {
        hasTask = true;
      }
    }
    dots.set(key, { hasCycle, hasPersonal, hasTask });
  }

  return dots;
}

/**
 * Computes side-by-side column assignments for overlapping timed events on a given local day.
 */
export function computeOverlapColumns(
  events: CalendarItem[],
  day: Date,
  pxPerMinute = 0.8,
): OverlapPositionedEvent[] {
  if (events.length === 0) {
    return [];
  }

  const minVisualMinutes = Math.ceil(24 / pxPerMinute);
  const maxGridPx = 1440 * pxPerMinute;
  const prepared = events
    .map((item) => {
      const startMin = getEventDayOffsetMinutes(item.startTime, day);
      const rawDur = getEventDurationMinutes(item.startTime, item.endTime, day);
      const durMin = Math.max(15, rawDur);
      const endMin = Math.min(1440, startMin + Math.max(durMin, minVisualMinutes));
      const topPx = Math.min(startMin * pxPerMinute, maxGridPx - 22);
      const heightPx = Math.max(22, Math.min(durMin * pxPerMinute, maxGridPx - topPx));
      return { item, startMin, endMin, topPx, heightPx };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const clusters: Array<typeof prepared> = [];
  let currentCluster: typeof prepared = [];
  let clusterMaxEnd = -1;

  for (const ev of prepared) {
    if (currentCluster.length === 0 || ev.startMin < clusterMaxEnd) {
      currentCluster.push(ev);
      clusterMaxEnd = Math.max(clusterMaxEnd, ev.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [ev];
      clusterMaxEnd = ev.endMin;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const results: OverlapPositionedEvent[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: Array<{ entry: (typeof prepared)[number]; colIndex: number }> = [];

    for (const entry of cluster) {
      let colIndex = colEnds.findIndex((end) => end <= entry.startMin);
      if (colIndex === -1) {
        colIndex = colEnds.length;
        colEnds.push(entry.endMin);
      } else {
        colEnds[colIndex] = entry.endMin;
      }
      assigned.push({ entry, colIndex });
    }

    const totalCols = Math.max(1, colEnds.length);
    for (const { entry, colIndex } of assigned) {
      results.push({
        item: entry.item,
        colIndex,
        totalCols,
        topPx: entry.topPx,
        heightPx: entry.heightPx,
      });
    }
  }

  return results;
}
