import {
  canStartAnotherAttempt,
  canSubmitApplication,
  hasSubmittedSuccessfully,
  IN_PLACE_RESUBMITTABLE_STATUSES,
  isValidSubmittedAt,
  MAX_APPLICATION_ATTEMPTS_PER_CYCLE,
  RESUBMITTABLE_APPLICATION_STATUSES,
  submissionPermissionFilter,
  SUBMITTED_APPLICATION_STATUSES,
} from './application-workflow';

describe('hasSubmittedSuccessfully', () => {
  it('is false without an application', () => {
    expect(hasSubmittedSuccessfully(null)).toBe(false);
    expect(hasSubmittedSuccessfully(undefined)).toBe(false);
  });

  it('is false for a draft that already has an id', () => {
    expect(hasSubmittedSuccessfully({ status: 'DRAFT', submittedAt: new Date() })).toBe(false);
  });

  it('is false for a roster row that was never submitted', () => {
    expect(hasSubmittedSuccessfully({ status: 'DRAFT', submittedAt: null })).toBe(false);
  });

  it.each([...SUBMITTED_APPLICATION_STATUSES])('is true for a submitted %s record', (status) => {
    expect(hasSubmittedSuccessfully({ status, submittedAt: new Date() })).toBe(true);
  });

  it('keeps the original submission time while supplementing', () => {
    const submittedAt = new Date('2026-01-01T00:00:00.000Z');
    expect(hasSubmittedSuccessfully({ status: 'NEEDS_SUPPLEMENT', submittedAt })).toBe(true);
  });

  it('is false when a submitted status has no submission time', () => {
    expect(hasSubmittedSuccessfully({ status: 'PENDING', submittedAt: null })).toBe(false);
    expect(hasSubmittedSuccessfully({ status: 'APPROVED' })).toBe(false);
  });

  it('is false for an unknown status', () => {
    expect(hasSubmittedSuccessfully({ status: 'WHATEVER', submittedAt: new Date() })).toBe(false);
    expect(hasSubmittedSuccessfully({ status: '', submittedAt: new Date() })).toBe(false);
  });

  it('is false for an unusable submission time', () => {
    expect(hasSubmittedSuccessfully({ status: 'PENDING', submittedAt: 'not-a-date' })).toBe(false);
    expect(isValidSubmittedAt(new Date('invalid'))).toBe(false);
    expect(isValidSubmittedAt('2026-01-01T00:00:00.000Z')).toBe(true);
  });
});

describe('attempt ceiling', () => {
  it('allows exactly one re-application per cycle', () => {
    expect(MAX_APPLICATION_ATTEMPTS_PER_CYCLE).toBe(2);
    expect(canStartAnotherAttempt(1)).toBe(true);
    expect(canStartAnotherAttempt(2)).toBe(false);
    expect(canStartAnotherAttempt(3)).toBe(false);
  });
});

describe('resubmittable statuses', () => {
  it('covers only in-progress statuses that may be corrected and sent again', () => {
    expect([...RESUBMITTABLE_APPLICATION_STATUSES].sort()).toEqual(
      ['NEEDS_SUPPLEMENT', 'PENDING'].sort(),
    );
  });

  it('lets a submitted record be corrected and resubmitted without extra flags', () => {
    expect(submissionPermissionFilter()).toEqual({});
  });

  it('allows submitting drafts, supplements and submitted records awaiting review', () => {
    expect(canSubmitApplication({ status: 'DRAFT' })).toBe(true);
    expect(canSubmitApplication({ status: 'NEEDS_SUPPLEMENT' })).toBe(true);
    // Sinh viên được sửa hồ sơ đã nộp (VD: thêm thành tích mới) rồi nộp lại;
    // backend đánh dấu resubmitCount để giảng viên thấy nhãn "Nộp lại".
    expect(canSubmitApplication({ status: 'PENDING' })).toBe(true);
    expect(canSubmitApplication({ status: 'PENDING', requiresCriteriaResubmission: true })).toBe(
      true,
    );
  });

  it('allows resubmission of decided records on the same application', () => {
    // APPROVED/NEEDS_SUPPLEMENT/REJECTED được sửa/nộp lại trên cùng hồ sơ khi
    // còn hạn và còn đủ điều kiện; cùng hồ sơ về PENDING, lịch sử còn nguyên.
    for (const status of ['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED']) {
      expect(canSubmitApplication({ status })).toBe(true);
    }
    expect(IN_PLACE_RESUBMITTABLE_STATUSES).toEqual(
      expect.arrayContaining(['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED', 'PENDING']),
    );
  });

  it('keeps confirmed records unsubmittable', () => {
    // CLASS_ASSIGNED/CONTINUED/COMPLETED không thuộc tập SV được tự mở lại.
    for (const status of ['CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED']) {
      expect(canSubmitApplication({ status })).toBe(false);
    }
  });
});
