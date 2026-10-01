import {
  canStartAnotherAttempt,
  hasSubmittedSuccessfully,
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
    expect(hasSubmittedSuccessfully({ status: 'AWAITING_SUBMISSION' })).toBe(false);
    expect(hasSubmittedSuccessfully({ status: 'CANCELLED', submittedAt: new Date() })).toBe(false);
  });

  it('is false for a roster row that was never submitted', () => {
    expect(hasSubmittedSuccessfully({ status: 'AWAITING_SUBMISSION', submittedAt: null })).toBe(
      false,
    );
  });

  it.each([...SUBMITTED_APPLICATION_STATUSES])('is true for a submitted %s record', (status) => {
    expect(hasSubmittedSuccessfully({ status, submittedAt: new Date() })).toBe(true);
  });

  it('keeps the original submission time while supplementing', () => {
    const submittedAt = new Date('2026-01-01T00:00:00.000Z');
    expect(hasSubmittedSuccessfully({ status: 'NEEDS_SUPPLEMENT', submittedAt })).toBe(true);
  });

  it('is false when a submitted status has no submission time', () => {
    expect(hasSubmittedSuccessfully({ status: 'SUBMITTED', submittedAt: null })).toBe(false);
    expect(hasSubmittedSuccessfully({ status: 'APPROVED' })).toBe(false);
  });

  it('is false for an unknown status', () => {
    expect(hasSubmittedSuccessfully({ status: 'WHATEVER', submittedAt: new Date() })).toBe(false);
    expect(hasSubmittedSuccessfully({ status: '', submittedAt: new Date() })).toBe(false);
  });

  it('is false for an unusable submission time', () => {
    expect(hasSubmittedSuccessfully({ status: 'SUBMITTED', submittedAt: 'not-a-date' })).toBe(
      false,
    );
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
      ['NEEDS_SUPPLEMENT', 'PENDING', 'RESUBMITTED', 'SCORED', 'SUBMITTED', 'UNDER_REVIEW'].sort(),
    );
  });

  it('only persists the criteria-resubmission predicate for statuses that require it', () => {
    expect(submissionPermissionFilter({ status: 'DRAFT' })).toEqual({});
    expect(submissionPermissionFilter({ status: 'NEEDS_SUPPLEMENT' })).toEqual({});
    expect(
      submissionPermissionFilter({
        requiresCriteriaResubmission: true,
        status: 'UNDER_REVIEW',
      }),
    ).toEqual({ requiresCriteriaResubmission: true });
  });
});
