import { describe, expect, it } from 'vitest';

import { formatStudyPlanDate, formatStudyPlanTimeRange } from './study-plan-date';

describe('formatStudyPlanDate', () => {
  it('formats YYYY-MM-DD into DD/MM/YYYY', () => {
    expect(formatStudyPlanDate('2026-10-18')).toBe('18/10/2026');
    expect(formatStudyPlanDate('2025-01-05')).toBe('05/01/2025');
  });

  it('returns empty string for null, undefined, or empty/whitespace strings', () => {
    expect(formatStudyPlanDate(null)).toBe('');
    expect(formatStudyPlanDate(undefined)).toBe('');
    expect(formatStudyPlanDate('')).toBe('');
    expect(formatStudyPlanDate('   ')).toBe('');
  });

  it('preserves already formatted or custom date strings', () => {
    expect(formatStudyPlanDate('18/10/2026')).toBe('18/10/2026');
  });
});

describe('formatStudyPlanTimeRange', () => {
  it('formats both startDate and endDate as "time – time"', () => {
    expect(formatStudyPlanTimeRange('2026-10-18', '2026-10-19')).toBe('18/10/2026 – 19/10/2026');
  });

  it('formats only startDate as "Từ DD/MM/YYYY"', () => {
    expect(formatStudyPlanTimeRange('2026-10-18', '')).toBe('Từ 18/10/2026');
    expect(formatStudyPlanTimeRange('2026-10-18', undefined)).toBe('Từ 18/10/2026');
  });

  it('formats only endDate as "Đến DD/MM/YYYY"', () => {
    expect(formatStudyPlanTimeRange('', '2026-10-19')).toBe('Đến 19/10/2026');
    expect(formatStudyPlanTimeRange(undefined, '2026-10-19')).toBe('Đến 19/10/2026');
  });

  it('returns "—" when neither date is provided', () => {
    expect(formatStudyPlanTimeRange('', '')).toBe('—');
    expect(formatStudyPlanTimeRange(undefined, undefined)).toBe('—');
    expect(formatStudyPlanTimeRange(null, null)).toBe('—');
  });
});
