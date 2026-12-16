import 'reflect-metadata';

import { validateSync } from 'class-validator';

import { ReviewAchievementDto } from '../../../src/achievements/dto/review-achievement.dto';
import { SaveApplicationDraftDto } from '../../../src/achievements/dto/save-application-draft.dto';
import { SubmitApplicationDto } from '../../../src/achievements/dto/submit-application.dto';
import { UpdateApplicationDecisionDto } from '../../../src/achievements/dto/update-application-decision.dto';
import { ApplicationSubmissionSchema } from '../../../src/achievements/schemas/application-submission.schema';
import { AuthUserSchema } from '../../../src/auth/schemas/auth-user.schema';
import { NOTIFICATION_TYPES } from '../../../src/notifications/notification.schema';

/**
 * Probe hợp đồng cho DTO/schema mới của luồng nộp lại (B5): validation runtime
 * cho revision payload, đăng ký schema, type thông báo nộp lại.
 */
describe('application resubmission contracts', () => {
  it('registers the submission snapshot and user submission lock revision schemas', () => {
    expect(ApplicationSubmissionSchema.path('applicationId')).toBeDefined();
    expect(ApplicationSubmissionSchema.path('submissionRevision')).toBeDefined();
    expect(AuthUserSchema.path('submissionLockRevision')).toBeDefined();
  });

  it('stores submissionLockRevision as a numeric counter on AuthUserSchema', () => {
    const lockPath = AuthUserSchema.path('submissionLockRevision');
    expect(lockPath.instance).toBe('Number');
    expect(lockPath.options.default).toBe(0);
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
