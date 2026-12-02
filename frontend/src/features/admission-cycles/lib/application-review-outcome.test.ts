import { describe, expect, it } from 'vitest';

import { resolveApplicationReviewOutcome } from './application-review-outcome';

describe('resolveApplicationReviewOutcome', () => {
  it('rejects the application when a mandatory criterion is rejected', () => {
    expect(
      resolveApplicationReviewOutcome([
        {
          code: 'LANG',
          isMandatory: true,
          reviewStatus: 'REJECTED',
          reviewerComment: 'Chứng chỉ không hợp lệ',
        },
        { code: 'GPA', isMandatory: true, reviewStatus: 'APPROVED' },
        { code: 'CONDUCT', isMandatory: false, reviewStatus: 'APPROVED' },
      ]),
    ).toEqual({
      canFinish: true,
      canRejectEarly: false,
      decision: 'REJECTED',
      reason: 'Chứng chỉ không hợp lệ',
    });
  });

  it('approves the application (deducting points) when only an optional criterion is rejected', () => {
    expect(
      resolveApplicationReviewOutcome([
        { code: 'LANG', isMandatory: false, reviewStatus: 'REJECTED' },
        { code: 'GPA', isMandatory: true, reviewStatus: 'APPROVED' },
        { code: 'CONDUCT', isMandatory: false, reviewStatus: 'APPROVED' },
      ]),
    ).toEqual({ canFinish: true, canRejectEarly: false, decision: 'APPROVED', reason: '' });
  });

  it('offers early rejection with mandatory reasons and keeps normal finish blocked', () => {
    expect(
      resolveApplicationReviewOutcome([
        {
          code: 'LANG',
          isMandatory: true,
          reviewStatus: 'REJECTED',
          reviewerComment: 'Không đáp ứng chuẩn bắt buộc',
        },
        {
          code: 'CONDUCT',
          isMandatory: false,
          reviewStatus: 'REJECTED',
          reviewerComment: 'Minh chứng không hợp lệ',
        },
        { code: 'GPA', isMandatory: true, reviewStatus: 'PENDING' },
      ]),
    ).toEqual({
      canFinish: false,
      canRejectEarly: true,
      decision: 'REJECTED',
      reason: 'Không đáp ứng chuẩn bắt buộc',
    });
  });

  it('requires completing the review before requesting supplements', () => {
    expect(
      resolveApplicationReviewOutcome([
        { code: 'LANG', isMandatory: true, reviewStatus: 'NEEDS_SUPPLEMENT' },
        { code: 'GPA', isMandatory: true, reviewStatus: 'PENDING' },
      ]),
    ).toEqual({
      canFinish: false,
      canRejectEarly: false,
      decision: 'NEEDS_SUPPLEMENT',
      reason: '',
    });
  });

  it('blocks both actions when only an optional criterion is rejected and others are pending', () => {
    expect(
      resolveApplicationReviewOutcome([
        { code: 'LANG', isMandatory: false, reviewStatus: 'REJECTED' },
        { code: 'GPA', isMandatory: true, reviewStatus: 'PENDING' },
      ]),
    ).toMatchObject({ canFinish: false, canRejectEarly: false });
  });

  it.each([
    { status: 'APPROVED', canFinish: true },
    { status: 'PENDING', canFinish: false },
  ])('prioritizes supplements with a $status criterion', ({ status, canFinish }) => {
    expect(
      resolveApplicationReviewOutcome([
        { code: 'LANG', reviewStatus: 'REJECTED', reviewerComment: 'Không hợp lệ' },
        { code: 'GPA', reviewStatus: 'NEEDS_SUPPLEMENT', reviewerComment: 'Thiếu bảng điểm' },
        { code: 'CONDUCT', reviewStatus: status },
      ]),
    ).toEqual({
      canFinish,
      canRejectEarly: false,
      decision: 'NEEDS_SUPPLEMENT',
      reason: 'Thiếu bảng điểm',
    });
  });

  it('cannot finish an empty application', () => {
    expect(resolveApplicationReviewOutcome([]).canFinish).toBe(false);
  });
});
