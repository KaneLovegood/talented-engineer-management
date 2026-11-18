import { describe, expect, it } from 'vitest';

import {
  achievementResubmitBadge,
  blockedReasonMessage,
  deriveStudentApplicationState,
  resubmissionBadge,
} from '@/features/achievements/lib/student-application-state';
import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';

const NOW = new Date('2026-06-01T00:00:00.000Z').getTime();

function cycle(overrides: Partial<ActiveCycle> = {}): ActiveCycle {
  return {
    allowPaperSubmission: true,
    applicationEndAt: '2026-06-30T00:00:00.000Z',
    applicationStartAt: '2026-05-01T00:00:00.000Z',
    criteria: [],
    id: 'cycle-1',
    intakePaused: false,
    isExpired: false,
    name: 'KSTN K18',
    programId: 'program-1',
    roundNumber: 1,
    scoringRuleSet: { code: 'K18', id: 'set-1', title: 'Bộ tiêu chí', versionCode: 'v1' },
    status: 'IN_PROGRESS',
    type: 'ADMISSION',
    ...overrides,
  };
}

function application(overrides: Partial<StudentApplication> = {}): StudentApplication {
  return {
    applicationForm: null,
    attemptNumber: 1,
    canReapply: false,
    cycleId: 'cycle-1',
    draftRevision: 0,
    hasSubmittedSuccessfully: false,
    id: 'app-1',
    lastResubmittedAt: null,
    paperReceivedAt: null,
    requiresCriteriaResubmission: false,
    resubmitCount: 0,
    reviewRevision: 0,
    selections: [],
    sourceApplicationId: null,
    status: 'DRAFT',
    submissionMethod: 'ONLINE',
    submissionRevision: 0,
    submittedAt: null,
    updatedAt: null,
    ...overrides,
  };
}

const derive = (
  application: StudentApplication | null,
  cycleOverrides: Partial<ActiveCycle> = {},
  profileComplete = true,
) =>
  deriveStudentApplicationState({
    application,
    cycle: cycle(cycleOverrides),
    now: NOW,
    profileComplete,
  });

describe('deriveStudentApplicationState', () => {
  it('separates a never-applied cycle from a saved draft using the id', () => {
    expect(derive(null).mode).toBe('NEW');
    // The API returns a draft-shaped object with id null when nothing exists.
    expect(derive(application({ id: null, status: 'DRAFT' })).mode).toBe('NEW');
    expect(derive(application()).mode).toBe('DRAFT');
  });

  it('starts a new or saved draft on step 1', () => {
    expect(derive(null).initialStep).toBe(1);
    expect(derive(application()).initialStep).toBe(1);
  });

  it('opens a criteria correction on step 2 and a submitted record on step 4', () => {
    expect(
      derive(
        application({
          hasSubmittedSuccessfully: true,
          requiresCriteriaResubmission: true,
          status: 'PENDING',
        }),
      ),
    ).toMatchObject({ initialStep: 2, mode: 'CRITERIA_RESUBMISSION' });

    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'PENDING' })),
    ).toMatchObject({ initialStep: 4, mode: 'SUBMITTED' });
  });

  it('opens a supplement request on step 2 so criteria can be corrected', () => {
    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'NEEDS_SUPPLEMENT' })),
    ).toMatchObject({ initialStep: 2, mode: 'SUPPLEMENT' });
  });

  it('never lets a criteria flag alone mean the record reached intake', () => {
    const state = derive(application({ requiresCriteriaResubmission: true, status: 'DRAFT' }));
    expect(state).toMatchObject({
      hasSubmittedSuccessfully: false,
      initialStep: 1,
      mode: 'DRAFT',
    });
  });

  it('blocks only a first submission while intake is paused', () => {
    const paused = { intakePaused: true };
    expect(derive(application(), paused).isIntakeBlocked).toBe(true);
    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'NEEDS_SUPPLEMENT' }), paused),
    ).toMatchObject({ isIntakeBlocked: false, mode: 'SUPPLEMENT' });
  });

  it('keeps a submitted record being asked for a supplement editable while paused', () => {
    const state = derive(
      application({ hasSubmittedSuccessfully: true, status: 'NEEDS_SUPPLEMENT' }),
      { intakePaused: true },
    );
    expect(state).toMatchObject({ isIntakeBlocked: false, readOnly: false });
  });

  it('lets a submitted record be corrected and resubmitted while awaiting review', () => {
    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'PENDING' })).readOnly,
    ).toBe(false);
  });

  it('defers to backend capability when present, even for decided records', () => {
    const approved = application({
      blockedReasonCode: null,
      canEdit: true,
      canSubmit: true,
      hasSubmittedSuccessfully: true,
      status: 'APPROVED',
    });
    expect(derive(approved)).toMatchObject({ canEdit: true, canSubmit: true, readOnly: false });

    const assigned = application({
      blockedReasonCode: null,
      canEdit: false,
      canSubmit: false,
      hasSubmittedSuccessfully: true,
      status: 'CLASS_ASSIGNED',
    });
    expect(derive(assigned)).toMatchObject({ canEdit: false, canSubmit: false, readOnly: true });

    const blocked = application({
      blockedReasonCode: 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT',
      canEdit: false,
      canSubmit: false,
      status: 'APPROVED',
    });
    expect(derive(blocked).blockedReasonCode).toBe('ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT');
    expect(blockedReasonMessage(derive(blocked).blockedReasonCode)).toContain('đang có lớp KSTN');
  });

  it('shows the resubmission badge only after a successful resubmit', () => {
    expect(resubmissionBadge(null)).toBeNull();
    expect(resubmissionBadge(application({ resubmitCount: 0, status: 'PENDING' }))).toBeNull();
    expect(
      resubmissionBadge(
        application({ hasSubmittedSuccessfully: true, resubmitCount: 1, status: 'PENDING' }),
      ),
    ).toBe('Nộp lại');
    expect(achievementResubmitBadge({ isResubmitted: true, reviewStatus: 'PENDING' })).toBe(
      'Nộp lại',
    );
    expect(achievementResubmitBadge({ isResubmitted: false, reviewStatus: 'PENDING' })).toBeNull();
    expect(achievementResubmitBadge({ isResubmitted: true, reviewStatus: 'APPROVED' })).toBeNull();
  });

  it('treats a closed or elapsed cycle as read-only and never as a pause', () => {
    const ended = derive(application(), { status: 'ENDED' });
    expect(ended).toMatchObject({ cycleClosed: true, isIntakeBlocked: false, readOnly: true });

    const elapsed = derive(application(), { applicationEndAt: '2026-05-02T00:00:00.000Z' });
    expect(elapsed.cycleClosed).toBe(true);
    expect(elapsed.readOnly).toBe(true);
  });

  it('defers to the backend for whether a re-application is still allowed', () => {
    const rejected = {
      canReapply: true,
      hasSubmittedSuccessfully: true,
      status: 'REJECTED' as const,
    };
    expect(derive(application({ ...rejected, attemptNumber: 1 })).canReapply).toBe(true);
    // The backend owns the one-re-application ceiling, so the client trusts its
    // answer rather than re-counting attempts.
    expect(
      derive(application({ ...rejected, canReapply: false, attemptNumber: 2 })).canReapply,
    ).toBe(false);
  });

  it('never offers re-application on a roster cycle or after the deadline', () => {
    const rejected = application({
      canReapply: true,
      hasSubmittedSuccessfully: true,
      status: 'REJECTED',
    });
    expect(derive(rejected, { type: 'PROMOTION' }).canReapply).toBe(false);
    expect(derive(rejected, { applicationEndAt: '2026-05-02T00:00:00.000Z' }).canReapply).toBe(
      false,
    );
  });

  it('reports a missing personal profile without hiding a submitted record', () => {
    expect(derive(application(), {}, false).profileBlocked).toBe(true);
    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'PENDING' }), {}, false),
    ).toMatchObject({ hasSubmittedSuccessfully: true, mode: 'SUBMITTED' });
  });

  it('resolves each status to its own label', () => {
    expect(derive(application()).statusPresentation.label).toBe('Đang soạn nháp');
    expect(derive(null).statusPresentation.label).toBe('Đang nhận hồ sơ');
    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'NEEDS_SUPPLEMENT' }))
        .statusPresentation.label,
    ).toBe('Cần bổ sung');
    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'REJECTED' })).statusPresentation
        .label,
    ).toBe('Bị từ chối');
    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'PENDING' })).statusPresentation
        .label,
    ).toBe('Chờ duyệt');
    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'APPROVED' })).statusPresentation
        .label,
    ).toBe('Đã duyệt');
    expect(
      derive(application({ hasSubmittedSuccessfully: true, status: 'CLASS_ASSIGNED' }))
        .statusPresentation.label,
    ).toBe('Đã duyệt');
    expect(derive(application(), { status: 'ENDED' }).statusPresentation.label).toBe('Đã kết thúc');
  });

  it('falls back to an unknown presentation for a status it does not know', () => {
    const state = derive(application({ status: 'SOMETHING_NEW' as StudentApplication['status'] }));
    expect(state.mode).toBe('UNKNOWN');
    expect(state).toMatchObject({ readOnly: true });
    expect(state.statusPresentation.label).toBe('Chưa rõ trạng thái');
  });

  it('is a pure function of its input', () => {
    const input = {
      application: application({ hasSubmittedSuccessfully: true, status: 'PENDING' as const }),
      cycle: cycle(),
      now: NOW,
      profileComplete: true,
    };
    expect(deriveStudentApplicationState(input)).toEqual(deriveStudentApplicationState(input));
  });

  it('keeps NEEDS_SUPPLEMENT and criteria resubmission editable past applicationEndAt while cycle is IN_PROGRESS', () => {
    const pastDeadline = { applicationEndAt: '2026-05-02T00:00:00.000Z', status: 'IN_PROGRESS' };
    const supplement = application({
      canEdit: true,
      canSubmit: true,
      hasSubmittedSuccessfully: true,
      status: 'NEEDS_SUPPLEMENT',
    });
    expect(derive(supplement, pastDeadline)).toMatchObject({
      canEdit: true,
      canSubmit: true,
      cycleClosed: false,
      readOnly: false,
    });

    const criteriaResubmit = application({
      canEdit: true,
      canSubmit: true,
      hasSubmittedSuccessfully: true,
      requiresCriteriaResubmission: true,
      status: 'PENDING',
    });
    expect(derive(criteriaResubmit, pastDeadline)).toMatchObject({
      canEdit: true,
      canSubmit: true,
      cycleClosed: false,
      mode: 'CRITERIA_RESUBMISSION',
    });

    expect(derive(supplement, { ...pastDeadline, status: 'ENDED' })).toMatchObject({
      cycleClosed: true,
      readOnly: true,
    });
  });
});
