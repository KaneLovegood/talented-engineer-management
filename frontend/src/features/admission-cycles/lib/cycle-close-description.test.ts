import { describe, expect, it } from 'vitest';

import { cycleCloseDescription } from './cycle-close-description';

describe('cycleCloseDescription', () => {
  const baseSummary = {
    admittedCount: 0,
    completedCount: 0,
    confirmedCount: 0,
    continuingCount: 10,
    notAdmittedCount: 0,
    pendingCount: 2,
    rejectedCount: 1,
    removedCount: 0,
    totalCount: 15,
    type: 'PROMOTION' as const,
    unsubmittedCount: 2,
  };

  it('returns fallback warning when summary is unavailable', () => {
    expect(cycleCloseDescription(undefined, 'PROMOTION')).toContain('Không thể tải tổng quan');
  });

  it('clarifies non-expulsion retention wording for PROMOTION cycles', () => {
    const text = cycleCloseDescription(baseSummary, 'PROMOTION');
    expect(text).toContain('Chốt 10 sinh viên đạt lên lớp và 5 sinh viên chưa lên lớp');
    expect(text).toContain('vẫn được giữ lại lớp hiện tại');
    expect(text).toContain('không xét lên lớp');
  });

  it('uses completion wording for COMPLETION cycles', () => {
    const text = cycleCloseDescription(
      { ...baseSummary, completedCount: 8, continuingCount: 0, totalCount: 10, type: 'COMPLETION' },
      'COMPLETION',
    );
    expect(text).toContain(
      'Chốt 8 sinh viên hoàn thành chương trình và 2 sinh viên chưa hoàn thành',
    );
  });
});
