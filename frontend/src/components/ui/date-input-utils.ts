export const MIN_CALENDAR_YEAR = 1900;
export const MAX_CALENDAR_YEAR = 2100;
export const YEAR_PAGE_SIZE = 12;

export const WEEKDAY_LABELS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export const MONTH_LABELS_VI = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
] as const;

export interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

export interface CalendarMonth {
  year: number;
  month: number;
}

export interface CalendarDayCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
  ariaLabel: string;
}

/**
 * Converts ISO 'YYYY-MM-DD' or timestamp to display format 'DD/MM/YYYY'
 */
export function isoToDisplay(value?: string | null): string {
  if (!value) {
    return '';
  }
  const trimmed = value.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-');
    return `${day}/${month}/${year}`;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  return trimmed;
}

/**
 * Converts display format 'DD/MM/YYYY' (or partial) to ISO 'YYYY-MM-DD'
 */
export function displayToIso(value?: string | null): string {
  if (!value) {
    return '';
  }
  const trimmed = value.trim();
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (match) {
    const [, dayStr = '', monthStr = '', yearStr = ''] = match;
    const day = parseInt(dayStr, 10);
    const month = parseInt(monthStr, 10);
    const year = parseInt(yearStr, 10);
    if (
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31 ||
      year < MIN_CALENDAR_YEAR ||
      year > MAX_CALENDAR_YEAR
    ) {
      return '';
    }
    const daysInMonth = new Date(year, month, 0).getDate();
    if (day > daysInMonth) {
      return '';
    }
    const d = String(day).padStart(2, '0');
    const m = String(month).padStart(2, '0');
    return `${year}-${m}-${d}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export function parseIsoDate(value?: string | null): IsoDateParts | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const year = parseInt(match[1] ?? '', 10);
  const month = parseInt(match[2] ?? '', 10);
  const day = parseInt(match[3] ?? '', 10);
  if (year < MIN_CALENDAR_YEAR || year > MAX_CALENDAR_YEAR || month < 1 || month > 12 || day < 1) {
    return null;
  }
  const daysInMonth = new Date(year, month, 0).getDate();
  if (day > daysInMonth) {
    return null;
  }
  return { year, month: month - 1, day };
}

export function normalizeIsoBound(value?: string | number): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const candidate = value.trim().slice(0, 10);
  return parseIsoDate(candidate) ? candidate : undefined;
}

export function formatIsoDate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIso(): string {
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function isIsoDateDisabled(iso: string, minIso?: string, maxIso?: string): boolean {
  const parsed = parseIsoDate(iso);
  if (!parsed) {
    return true;
  }
  if (minIso && iso < minIso) {
    return true;
  }
  if (maxIso && iso > maxIso) {
    return true;
  }
  return false;
}

export function isMonthDisabled(
  year: number,
  month: number,
  minIso?: string,
  maxIso?: string,
): boolean {
  if (year < MIN_CALENDAR_YEAR || year > MAX_CALENDAR_YEAR || month < 0 || month > 11) {
    return true;
  }
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIso = formatIsoDate(year, month, 1);
  const lastDayIso = formatIsoDate(year, month, daysInMonth);
  if (minIso && lastDayIso < minIso) {
    return true;
  }
  if (maxIso && firstDayIso > maxIso) {
    return true;
  }
  return false;
}

export function isYearDisabled(year: number, minIso?: string, maxIso?: string): boolean {
  if (year < MIN_CALENDAR_YEAR || year > MAX_CALENDAR_YEAR) {
    return true;
  }
  if (minIso && `${year}-12-31` < minIso) {
    return true;
  }
  if (maxIso && `${year}-01-01` > maxIso) {
    return true;
  }
  return false;
}

export function resolveInitialViewMonth(
  selectedIso?: string,
  minIso?: string,
  maxIso?: string,
): CalendarMonth {
  const selected = parseIsoDate(selectedIso);
  if (selected) {
    return { year: selected.year, month: selected.month };
  }

  let targetIso = getTodayIso();
  if (minIso && targetIso < minIso) {
    targetIso = minIso;
  }
  if (maxIso && targetIso > maxIso) {
    targetIso = maxIso;
  }

  const resolved = parseIsoDate(targetIso);
  if (resolved) {
    return { year: resolved.year, month: resolved.month };
  }

  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

export function shiftCalendarMonth(current: CalendarMonth, delta: number): CalendarMonth {
  const totalMonths = current.year * 12 + current.month + delta;
  const minTotalMonths = MIN_CALENDAR_YEAR * 12;
  const maxTotalMonths = MAX_CALENDAR_YEAR * 12 + 11;
  const clamped = Math.min(Math.max(totalMonths, minTotalMonths), maxTotalMonths);
  return {
    year: Math.floor(clamped / 12),
    month: clamped % 12,
  };
}

export function getYearPageStart(year: number): number {
  const safeYear = Math.min(Math.max(year, MIN_CALENDAR_YEAR), MAX_CALENDAR_YEAR);
  return Math.max(MIN_CALENDAR_YEAR, Math.floor(safeYear / YEAR_PAGE_SIZE) * YEAR_PAGE_SIZE);
}

export function buildYearPage(startYear: number): number[] {
  const clampedStart = Math.max(MIN_CALENDAR_YEAR, startYear);
  const years: number[] = [];
  for (let i = 0; i < YEAR_PAGE_SIZE; i += 1) {
    const y = clampedStart + i;
    if (y > MAX_CALENDAR_YEAR) {
      break;
    }
    years.push(y);
  }
  return years;
}

export function buildCalendarMonthCells(year: number, month: number): CalendarDayCell[] {
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < 42; i += 1) {
    const d = new Date(year, month, 1 - startOffset + i);
    const cellYear = d.getFullYear();
    const cellMonth = d.getMonth();
    const cellDay = d.getDate();
    cells.push({
      iso: formatIsoDate(cellYear, cellMonth, cellDay),
      day: cellDay,
      inCurrentMonth: cellMonth === month && cellYear === year,
      ariaLabel: `Ngày ${cellDay} tháng ${cellMonth + 1} năm ${cellYear}`,
    });
  }

  return cells;
}
