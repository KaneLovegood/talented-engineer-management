import { validateSync } from 'class-validator';

import { NOTIFICATION_TYPES } from '../notifications/notification.schema';
import { ReviewAchievementDto } from './dto/review-achievement.dto';
import { SaveApplicationDraftDto } from './dto/save-application-draft.dto';
import { SubmitApplicationDto } from './dto/submit-application.dto';
import { UpdateApplicationDecisionDto } from './dto/update-application-decision.dto';
import { ApplicationSubmissionSchema } from './schemas/application-submission.schema';
import { StudentSubmissionLockSchema } from './schemas/student-submission-lock.schema';

/**
 * Probe hợp đồng cho DTO/schema mới của luồng nộp lại (B5): validation runtime
 * cho revision payload, đăng ký schema, type thông báo nộp lại.
 */
describe('application resubmission contracts', () => {
  it('registers the submission snapshot and student lock schemas', () => {
    expect(ApplicationSubmissionSchema.path('applicationId')).toBeDefined();
    expect(ApplicationSubmissionSchema.path('submissionRevision')).toBeDefined();
    expect(StudentSubmissionLockSchema.path('_id')).toBeDefined();
  });

  it('uses the default MongoDB index for student submission lock ids', () => {
    const idPath = StudentSubmissionLockSchema.path('_id');
    expect(idPath.instance).toBe('String');
    expect(idPath.options.required).toBe(true);
    expect(StudentSubmissionLockSchema.indexes()).toEqual([]);
  });

  it('accepts revision payloads on draft save and submit', () => {
    const draft = Object.assign(new SaveApplicationDraftDto(), {
      expectedDraftRevision: 2,
      selections: [],
    });
    expect(validateSync(draft)).toHaveLength(0);

    const submit = Object.assign(new SubmitApplicationDto(), {
      acknowledgeInvalidation: true,
      expectedSubmissionRevision: 3,
      resubmitAchievementIds: [],
    });
    expect(validateSync(submit)).toHaveLength(0);
  });

  it('rejects negative revisions and malformed resubmit ids', () => {
    const submit = Object.assign(new SubmitApplicationDto(), {
      expectedSubmissionRevision: -1,
      resubmitAchievementIds: ['not-a-uuid'],
    });
    const errors = validateSync(submit);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('accepts revision guards on reviewer decision payloads', () => {
    const decision = Object.assign(new UpdateApplicationDecisionDto(), {
      expectedReviewRevision: 1,
      expectedSubmissionRevision: 2,
      status: 'APPROVED',
    });
    expect(validateSync(decision)).toHaveLength(0);

    const review = Object.assign(new ReviewAchievementDto(), {
      expectedSubmissionRevision: 2,
      status: 'NEEDS_SUPPLEMENT',
    });
    expect(validateSync(review)).toHaveLength(0);
  });

  it('rejects unknown review statuses at runtime', () => {
    const review = Object.assign(new ReviewAchievementDto(), { status: 'UNKNOWN' });
    expect(validateSync(review).length).toBeGreaterThan(0);
  });

  it('exposes the resubmission notification type', () => {
    expect(NOTIFICATION_TYPES).toContain('APPLICATION_RESUBMITTED');
  });
});
