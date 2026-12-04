import type { AdmissionCycleStatus } from '@/features/admission-cycles/types/admission-cycle.types';

export interface MiniCalendarCell {
  colIndex: number;
  dayLabel: string;
  fullDate: string;
  isEnd: boolean;
  isInRange: boolean;
  isStart: boolean;
  isToday: boolean;
  key: string;
}

export interface CycleMiniCalendarModel {
  cells: MiniCalendarCell[];
  hasTodayInWindow: boolean;
  monthLabel: string;
  weeksCount: number;
}

export interface MonthCalendarCell extends MiniCalendarCell {
  isCurrentMonth: boolean;
  isDisabled: boolean;
}

export interface MonthCalendarGridModel {
  cells: MonthCalendarCell[];
  hasTodayInMonth: boolean;
  monthIndex: number;
  monthLabel: string;
  weeksCount: number;
  year: number;
}

export interface YearMonth {
  month: number; // 0-indexed (0..11)
  year: number;
}

export interface DayRoleCommitEvaluation {
  error: string | null;
  info: string | null;
  nextEndDate?: string;
  nextStartDate?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_CALENDAR_WEEKS = 5;
const END_IN_PAST_MESSAGE = 'Thời gian kết thúc không được ở trong quá khứ.';

export function getCycleScheduleError(
  startDate: string,
  endDate: string,
  nowMs = Date.now(),
): string | null {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return 'Vui lòng kiểm tra lại khung thời gian.';
  }
  if (end <= start) {
    return 'Thời gian kết thúc phải sau thời gian bắt đầu.';
  }
  return end < nowMs ? END_IN_PAST_MESSAGE : null;
}

function toLocalDayStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getMondayOfWeek(date: Date): Date {
  const local = toLocalDayStart(date);
  const day = local.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return new Date(local.getFullYear(), local.getMonth(), local.getDate() + diffToMonday);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function formatDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDayKey(dayKey: string): Date | null {
  const parts = dayKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatFullViDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${date.getFullYear()}`;
}

function formatMonthHeader(cells: MiniCalendarCell[]): string {
  if (cells.length === 0) {
    return '';
  }
  const activeCells = cells.filter((c) => c.isInRange || c.isStart || c.isEnd);
  const sample = activeCells.length > 0 ? activeCells : cells;
  const [y1, m1] = sample[0].key.split('-').map(Number);
  const [y2, m2] = sample[sample.length - 1].key.split('-').map(Number);

  if (y1 === y2 && m1 === m2) {
    return `Tháng ${m1}, ${y1}`;
  }
  if (y1 === y2) {
    return `Tháng ${m1} – ${m2}, ${y1}`;
  }
  return `Th${m1}/${y1} – Th${m2}/${y2}`;
}

/**
 * Builds a compact Monday–Sunday mini calendar grid (up to 5 weeks) highlighting
 * the cycle's start date, intake window, today's date, and end date without graying out past days.
 */
export function buildCycleMiniCalendar(
  applicationStartAt: string,
  applicationEndAt: string,
  status: AdmissionCycleStatus,
  nowMs: number = Date.now(),
): CycleMiniCalendarModel | null {
  const rawStart = new Date(applicationStartAt);
  const rawEnd = new Date(applicationEndAt);
  if (Number.isNaN(rawStart.getTime()) || Number.isNaN(rawEnd.getTime())) {
    return null;
  }

  const startDay = toLocalDayStart(rawStart);
  const endDay = toLocalDayStart(rawEnd);
  const today = toLocalDayStart(new Date(nowMs));

  const startMonday = getMondayOfWeek(startDay);
  const endMonday = getMondayOfWeek(endDay);
  const totalSpanWeeks =
    Math.max(0, Math.round((endMonday.getTime() - startMonday.getTime()) / (7 * DAY_MS))) + 1;

  const weeksCount = Math.min(totalSpanWeeks, MAX_CALENDAR_WEEKS);
  const windowStartMonday =
    totalSpanWeeks <= MAX_CALENDAR_WEEKS || status === 'DRAFT'
      ? startMonday
      : addDays(endMonday, -(MAX_CALENDAR_WEEKS - 1) * 7);

  const startKey = formatDayKey(startDay);
  const endKey = formatDayKey(endDay);
  const todayKey = formatDayKey(today);
  const startTime = startDay.getTime();
  const endTime = endDay.getTime();

  const totalCells = weeksCount * 7;
  const cells: MiniCalendarCell[] = [];
  let hasTodayInWindow = false;
  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = addDays(windowStartMonday, i);
    const key = formatDayKey(cellDate);
    const cellTime = cellDate.getTime();
    const isToday = key === todayKey;
    if (isToday) {
      hasTodayInWindow = true;
    }
    cells.push({
      colIndex: i % 7,
      dayLabel: String(cellDate.getDate()).padStart(2, '0'),
      fullDate: formatFullViDate(cellDate),
      isEnd: key === endKey,
      isInRange: cellTime >= startTime && cellTime <= endTime,
      isStart: key === startKey,
      isToday,
      key,
    });
  }

  return {
    cells,
    hasTodayInWindow,
    monthLabel: formatMonthHeader(cells),
    weeksCount,
  };
}

export interface BuildMonthGridOptions {
  endDate?: string | null;
  fixedWeeks?: number;
  minDate?: string | null;
  nowMs?: number;
  startDate?: string | null;
}

/**
 * Builds a complete Monday–Sunday month grid (4–6 weeks, or fixed 6 weeks when `fixedWeeks` is set)
 * supporting direct day-click selection, disabled past days, and Start/Today/End highlighting.
 */
export function buildMonthCalendarGrid(
  year: number,
  monthIndex: number,
  options: BuildMonthGridOptions = {},
): MonthCalendarGridModel {
  const { endDate, fixedWeeks, minDate, nowMs = Date.now(), startDate } = options;

  const firstOfMonth = new Date(year, monthIndex, 1);
  const lastOfMonth = new Date(year, monthIndex + 1, 0);
  const gridStart = getMondayOfWeek(firstOfMonth);
  const lastWeekMonday = getMondayOfWeek(lastOfMonth);
  const naturalWeeksCount =
    Math.round((lastWeekMonday.getTime() - gridStart.getTime()) / (7 * DAY_MS)) + 1;
  const weeksCount = fixedWeeks ?? naturalWeeksCount;

  const rawStart = startDate ? new Date(startDate) : null;
  const rawEnd = endDate ? new Date(endDate) : null;
  const rawMin = minDate ? new Date(minDate) : null;

  const startDay = rawStart && !Number.isNaN(rawStart.getTime()) ? toLocalDayStart(rawStart) : null;
  const endDay = rawEnd && !Number.isNaN(rawEnd.getTime()) ? toLocalDayStart(rawEnd) : null;
  const minDay = rawMin && !Number.isNaN(rawMin.getTime()) ? toLocalDayStart(rawMin) : null;
  const today = toLocalDayStart(new Date(nowMs));

  const startKey = startDay ? formatDayKey(startDay) : null;
  const endKey = endDay ? formatDayKey(endDay) : null;
  const todayKey = formatDayKey(today);
  const startTime = startDay?.getTime() ?? null;
  const endTime = endDay?.getTime() ?? null;
  const minTime = minDay?.getTime() ?? null;
  const hasValidRange = startTime !== null && endTime !== null && endTime >= startTime;

  const totalCells = weeksCount * 7;
  const cells: MonthCalendarCell[] = [];
  let hasTodayInMonth = false;

  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = addDays(gridStart, i);
    const key = formatDayKey(cellDate);
    const cellTime = cellDate.getTime();
    const isCurrentMonth = cellDate.getMonth() === monthIndex && cellDate.getFullYear() === year;
    const isToday = key === todayKey;
    if (isToday) {
      hasTodayInMonth = true;
    }

    cells.push({
      colIndex: i % 7,
      dayLabel: String(cellDate.getDate()).padStart(2, '0'),
      fullDate: formatFullViDate(cellDate),
      isCurrentMonth,
      isDisabled: minTime !== null && cellTime < minTime,
      isEnd: key === endKey,
      isInRange: hasValidRange && cellTime >= startTime && cellTime <= endTime,
      isStart: key === startKey,
      isToday,
      key,
    });
  }

  return {
    cells,
    hasTodayInMonth,
    monthIndex,
    monthLabel: `Tháng ${monthIndex + 1}, ${year}`,
    weeksCount,
    year,
  };
}

export function addMonthsToYearMonth(ym: YearMonth, delta: number): YearMonth {
  const next = new Date(ym.year, ym.month + delta, 1);
  return { month: next.getMonth(), year: next.getFullYear() };
}

export function resolveInitialYearMonth(
  dateStr?: string | null,
  nowMs: number = Date.now(),
): YearMonth {
  if (dateStr) {
    const parsed = new Date(dateStr);
    if (!Number.isNaN(parsed.getTime())) {
      return { month: parsed.getMonth(), year: parsed.getFullYear() };
    }
  }
  const now = new Date(nowMs);
  return { month: now.getMonth(), year: now.getFullYear() };
}

export function extractLocalTime(dateTimeStr?: string | null, fallback = '08:00'): string {
  if (!dateTimeStr) {
    return fallback;
  }
  const date = new Date(dateTimeStr);
  if (Number.isNaN(date.getTime())) {
    return fallback;
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function combineLocalDateAndTime(dayKey: string, time: string): string {
  return `${dayKey}T${time}`;
}

function parseClockTime(value: string): { h: number; m: number } {
  const [rawH, rawM] = value.split(':');
  const h = Number.parseInt(rawH ?? '8', 10);
  const m = Number.parseInt(rawM ?? '0', 10);
  return {
    h: Number.isFinite(h) && h >= 0 && h <= 23 ? h : 8,
    m: Number.isFinite(m) && m >= 0 && m <= 59 ? m : 0,
  };
}

/** Increments or decrements the hour digit on the Casio 24h clock with wrap-around (00↔23). */
export function stepCasioHour(currentTime: string, delta: 1 | -1): string {
  const { h, m } = parseClockTime(currentTime);
  const nextH = (h + delta + 24) % 24;
  return `${String(nextH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Increments or decrements the minute digit on the Casio clock in 5-minute steps with wrap-around. */
export function stepCasioMinute(currentTime: string, delta: 5 | -5): string {
  const { h, m } = parseClockTime(currentTime);
  let nextM: number;
  if (delta > 0) {
    nextM = (Math.floor(m / 5) + 1) * 5;
    if (nextM >= 60) {
      nextM = 0;
    }
  } else {
    nextM = m % 5 === 0 ? m - 5 : Math.floor(m / 5) * 5;
    if (nextM < 0) {
      nextM = 55;
    }
  }
  return `${String(h).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`;
}

/** Determines the most intuitive initial Start/End role when clicking a calendar day. */
export function resolveSmartPopoverRole(params: {
  clickedDayKey: string;
  currentEndDate: string;
  currentStartDate: string;
  lastCommittedRole: 'start' | 'end' | null;
}): 'start' | 'end' {
  const { clickedDayKey, currentEndDate, currentStartDate, lastCommittedRole } = params;
  const parsedStart = currentStartDate ? new Date(currentStartDate) : null;
  const parsedEnd = currentEndDate ? new Date(currentEndDate) : null;
  const startDay =
    parsedStart && !Number.isNaN(parsedStart.getTime()) ? toLocalDayStart(parsedStart) : null;
  const endDay =
    parsedEnd && !Number.isNaN(parsedEnd.getTime()) ? toLocalDayStart(parsedEnd) : null;

  if (startDay && formatDayKey(startDay) === clickedDayKey) {
    return 'start';
  }
  if (endDay && formatDayKey(endDay) === clickedDayKey) {
    return 'end';
  }

  const clickedDate = parseDayKey(clickedDayKey);
  if (lastCommittedRole === 'start' && clickedDate && (!startDay || clickedDate >= startDay)) {
    return 'end';
  }
  return 'start';
}

/** Validates and computes the resulting start/end timestamps when committing a Casio day-popover choice. */
export function validateDayRoleCommit(params: {
  clickedDayKey: string;
  currentEndDate: string;
  currentStartDate: string;
  nowMs?: number;
  role: 'start' | 'end';
  time: string;
}): DayRoleCommitEvaluation {
  const {
    clickedDayKey,
    currentEndDate,
    currentStartDate,
    nowMs = Date.now(),
    role,
    time,
  } = params;
  const clickedDate = parseDayKey(clickedDayKey);
  if (!clickedDate) {
    return { error: 'Ngày chọn không hợp lệ.', info: null };
  }

  const candidate = combineLocalDateAndTime(clickedDayKey, time);
  const candidateMs = new Date(candidate).getTime();
  if (!Number.isFinite(candidateMs)) {
    return { error: 'Thời gian chọn không hợp lệ.', info: null };
  }

  if (role === 'start') {
    const endMs = currentEndDate ? new Date(currentEndDate).getTime() : Number.NaN;
    if (!Number.isFinite(endMs) || candidateMs >= endMs) {
      const endTimeStr = extractLocalTime(currentEndDate, '23:59');
      const shiftedEndDay = addDays(clickedDate, 14);
      const nextEndDate = combineLocalDateAndTime(formatDayKey(shiftedEndDay), endTimeStr);
      if (new Date(nextEndDate).getTime() < nowMs) {
        return { error: null, info: null, nextStartDate: candidate };
      }
      return {
        error: null,
        info: 'Ngày kết thúc sẽ tự dịch sang +14 ngày.',
        nextEndDate,
        nextStartDate: candidate,
      };
    }

    return { error: null, info: null, nextStartDate: candidate };
  }

  // role === 'end'
  const parsedStart = currentStartDate ? new Date(currentStartDate) : null;
  const startMs = parsedStart ? parsedStart.getTime() : Number.NaN;
  if (Number.isFinite(startMs) && parsedStart && candidateMs <= startMs) {
    const startDateLabel = formatFullViDate(parsedStart).slice(0, 5);
    const startTimeLabel = extractLocalTime(currentStartDate, '08:00');
    return {
      error: `Thời điểm kết thúc phải sau bắt đầu (${startDateLabel} · ${startTimeLabel}).`,
      info: null,
    };
  }

  if (candidateMs < nowMs) {
    return { error: END_IN_PAST_MESSAGE, info: null };
  }
  return { error: null, info: null, nextEndDate: candidate };
}

/** Shifts endDate relative to startDate by N days, preserving endDate's HH:mm time. */
export function applyDurationPresetDays(
  currentStartDate: string,
  currentEndDate: string,
  days: number,
): string | null {
  const parsedStart = currentStartDate ? new Date(currentStartDate) : null;
  if (!parsedStart || Number.isNaN(parsedStart.getTime())) {
    return null;
  }
  const endTimeStr = extractLocalTime(currentEndDate, '23:59');
  const nextEndDay = addDays(toLocalDayStart(parsedStart), days);
  return combineLocalDateAndTime(formatDayKey(nextEndDay), endTimeStr);
}
