import { describe, expect, it } from 'vitest';

import { resolveApplicationReviewOutcome } from './application-review-outcome';

describe('resolveApplicationReviewOutcome', () => {
  it('allows finishing two approved criteria and one rejected criterion', () => {
    expect(
      resolveApplicationReviewOutcome(
        [
          { code: 'LANG', reviewStatus: 'REJECTED', reviewerComment: 'Chứng chỉ không hợp lệ' },
          { code: 'GPA', reviewStatus: 'APPROVED' },
          { code: 'CONDUCT', reviewStatus: 'APPROVED' },
        ],
        [],
      ),
    ).toEqual({ canFinish: true, decision: 'REJECTED', reason: 'Chứng chỉ không hợp lệ' });
  });

  it('keeps Xong disabled when another criterion has not been reviewed', () => {
    expect(
      resolveApplicationReviewOutcome(
        [
          { code: 'LANG', reviewStatus: 'REJECTED', reviewerComment: 'Thiếu hồ sơ' },
          { code: 'GPA', reviewStatus: 'PENDING' },
        ],
        [],
      ).canFinish,
    ).toBe(false);
  });

  it('prioritizes resubmission and includes drafted reasons when correction is pending', () => {
    expect(
      resolveApplicationReviewOutcome(
        [
          { code: 'LANG', reviewStatus: 'REJECTED', reviewerComment: 'Không hợp lệ' },
          { code: 'GPA', reviewStatus: 'PENDING' },
        ],
        ['GPA'],
        ['Thiếu bảng điểm'],
      ),
    ).toEqual({ canFinish: true, decision: 'NEEDS_SUPPLEMENT', reason: 'Thiếu bảng điểm' });
  });

  it('cannot finish an empty application', () => {
    expect(resolveApplicationReviewOutcome([], []).canFinish).toBe(false);
  });
});
