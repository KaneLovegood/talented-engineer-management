import { describe, expect, it } from 'vitest';

import { resolveApplicationReviewOutcome } from './application-review-outcome';

describe('resolveApplicationReviewOutcome', () => {
  it('rejects the application when a mandatory criterion is rejected', () => {
    expect(
      resolveApplicationReviewOutcome(
        [
          {
            code: 'LANG',
            isMandatory: true,
            reviewStatus: 'REJECTED',
            reviewerComment: 'Chứng chỉ không hợp lệ',
          },
          { code: 'GPA', isMandatory: true, reviewStatus: 'APPROVED' },
          { code: 'CONDUCT', isMandatory: false, reviewStatus: 'APPROVED' },
        ],
        [],
      ),
    ).toEqual({ canFinish: true, decision: 'REJECTED', reason: 'Chứng chỉ không hợp lệ' });
  });

  it('approves the application (deducting points) when only an optional criterion is rejected', () => {
    expect(
      resolveApplicationReviewOutcome(
        [
          { code: 'LANG', isMandatory: false, reviewStatus: 'REJECTED' },
          { code: 'GPA', isMandatory: true, reviewStatus: 'APPROVED' },
          { code: 'CONDUCT', isMandatory: false, reviewStatus: 'APPROVED' },
        ],
        [],
      ),
    ).toEqual({ canFinish: true, decision: 'APPROVED', reason: '' });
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
