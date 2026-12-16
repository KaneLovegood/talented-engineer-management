import {
  isAdmissionCycleType,
  resolveApplicationEligibility,
} from '../../../src/achievements/application-eligibility';

describe('application-eligibility', () => {
  const base = {
    cycleOpen: true,
    facultyConsistent: true,
    hasApplication: true,
    hasCurrentClassAssignment: false,
    hasEditableApplication: true,
    hasSubmittableApplication: true,
    inRoster: false,
    programEligible: true,
  };

  it('allows ADMISSION submit for matching major and cohort without a class', () => {
    expect(resolveApplicationEligibility({ ...base, cycleType: 'ADMISSION' })).toEqual({
      blockedReasonCode: null,
      canEdit: true,
      canSubmit: true,
    });
  });

  it('blocks every ADMISSION cycle while the student currently has a class', () => {
    for (const cycleType of ['ADMISSION', 'SUPPLEMENTARY_RECRUITMENT']) {
      expect(
        resolveApplicationEligibility({
          ...base,
          cycleType,
          hasCurrentClassAssignment: true,
        }),
      ).toEqual({
        blockedReasonCode: 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT',
        canEdit: false,
        canSubmit: false,
      });
    }
  });

  it('does not block ADMISSION for ACTIVE enrollment without a class', () => {
    // ACTIVE + classId null is not a current class assignment: the flag stays
    // false and eligibility is decided by program/cohort/deadline only.
    expect(
      resolveApplicationEligibility({
        ...base,
        cycleType: 'ADMISSION',
        hasCurrentClassAssignment: false,
      }).blockedReasonCode,
    ).toBeNull();
  });

  it('rejects same-faculty different-major applicants (faculty is not an OR branch)', () => {
    expect(
      resolveApplicationEligibility({
        ...base,
        cycleType: 'ADMISSION',
        facultyConsistent: true,
        programEligible: false,
      }).blockedReasonCode,
    ).toBe('CYCLE_NOT_ELIGIBLE');
  });

  it('rejects inconsistent faculty even when the major matches', () => {
    expect(
      resolveApplicationEligibility({
        ...base,
        cycleType: 'ADMISSION',
        facultyConsistent: false,
      }).blockedReasonCode,
    ).toBe('CYCLE_NOT_ELIGIBLE');
  });

  it('keeps history readable but not writable when blocked or closed', () => {
    expect(
      resolveApplicationEligibility({
        ...base,
        cycleOpen: false,
        cycleType: 'ADMISSION',
      }),
    ).toEqual({ blockedReasonCode: 'CYCLE_CLOSED', canEdit: false, canSubmit: false });
  });

  it('keeps PROMOTION/COMPLETION roster-gated: outsiders blocked, roster allowed', () => {
    expect(
      resolveApplicationEligibility({ ...base, cycleType: 'PROMOTION', inRoster: false }),
    ).toEqual({ blockedReasonCode: 'CYCLE_NOT_IN_ROSTER', canEdit: false, canSubmit: false });
    expect(
      resolveApplicationEligibility({ ...base, cycleType: 'COMPLETION', inRoster: true }),
    ).toEqual({ blockedReasonCode: null, canEdit: true, canSubmit: true });
  });

  it('lets a first-time eligible applicant create the initial draft', () => {
    // Chưa có bản ghi nên hasEditableApplication/hasSubmittableApplication
    // luôn false: vẫn cho sửa để tạo nháp, nhưng chưa cho nộp.
    expect(
      resolveApplicationEligibility({
        ...base,
        cycleType: 'ADMISSION',
        hasApplication: false,
        hasEditableApplication: false,
        hasSubmittableApplication: false,
      }),
    ).toEqual({ blockedReasonCode: null, canEdit: true, canSubmit: false });
  });

  it('classifies admission cycle types', () => {
    expect(isAdmissionCycleType('ADMISSION')).toBe(true);
    expect(isAdmissionCycleType('SUPPLEMENTARY_RECRUITMENT')).toBe(true);
    expect(isAdmissionCycleType('PROMOTION')).toBe(false);
    expect(isAdmissionCycleType('COMPLETION')).toBe(false);
  });
});
