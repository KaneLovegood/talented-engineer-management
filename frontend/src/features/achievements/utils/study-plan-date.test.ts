import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatStudyPlanDate, formatStudyPlanTimeRange } from './study-plan-date';

describe('formatStudyPlanDate', () => {
  it('formats YYYY-MM-DD into DD/MM/YYYY', () => {
    assert.equal(formatStudyPlanDate('2026-10-18'), '18/10/2026');
    assert.equal(formatStudyPlanDate('2025-01-05'), '05/01/2025');
  });

  it('returns empty string for null, undefined, or empty/whitespace strings', () => {
    assert.equal(formatStudyPlanDate(null), '');
    assert.equal(formatStudyPlanDate(undefined), '');
    assert.equal(formatStudyPlanDate(''), '');
    assert.equal(formatStudyPlanDate('   '), '');
  });

  it('preserves already formatted or custom date strings', () => {
    assert.equal(formatStudyPlanDate('18/10/2026'), '18/10/2026');
  });
});

describe('formatStudyPlanTimeRange', () => {
  it('formats both startDate and endDate as "time – time"', () => {
    assert.equal(formatStudyPlanTimeRange('2026-10-18', '2026-10-19'), '18/10/2026 – 19/10/2026');
  });

  it('formats only startDate as "Từ DD/MM/YYYY"', () => {
    assert.equal(formatStudyPlanTimeRange('2026-10-18', ''), 'Từ 18/10/2026');
    assert.equal(formatStudyPlanTimeRange('2026-10-18', undefined), 'Từ 18/10/2026');
  });

  it('formats only endDate as "Đến DD/MM/YYYY"', () => {
    assert.equal(formatStudyPlanTimeRange('', '2026-10-19'), 'Đến 19/10/2026');
    assert.equal(formatStudyPlanTimeRange(undefined, '2026-10-19'), 'Đến 19/10/2026');
  });

  it('returns "—" when neither date is provided', () => {
    assert.equal(formatStudyPlanTimeRange('', ''), '—');
    assert.equal(formatStudyPlanTimeRange(undefined, undefined), '—');
    assert.equal(formatStudyPlanTimeRange(null, null), '—');
  });
});
