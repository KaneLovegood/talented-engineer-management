/**
 * Shared facade harness for the achievements domain specs.
 *
 * The AchievementsService facade spec was split by domain; every part
 * reuses this setup so per-test mock mutations keep working exactly as
 * before. Extracted verbatim from the original beforeEach block.
 */
import { AchievementsService } from '../../../src/achievements/achievements.service';
import { ApplicationLockService } from '../../../src/achievements/services/application-lock.service';

export interface AchievementsFacadeHarness {
  service: AchievementsService;
  authUserModel: any;
  studentAchievementModel: any;
  evaluationCycleModel: any;
  fileModel: any;
  applicationModel: any;
  applicationTransitionModel: any;
  programModel: any;
  programEnrollmentModel: any;
  ruleSetVersionModel: any;
  applicationSubmissionModel: any;
  session: any;
}

export const chain = (value: unknown) => ({
  exec: jest.fn().mockResolvedValue(value),
  lean: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  session: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
});

export function createFacadeHarness(): AchievementsFacadeHarness {
  const authUserModel: any = {
    findOne: jest.fn().mockReturnValue(chain(null)),
    findById: jest.fn().mockReturnValue(chain(null)),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const evaluationCycleModel: any = {
    findById: jest.fn(),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const programEnrollmentModel: any = {
    aggregate: jest.fn().mockReturnValue(chain([])),
    find: jest.fn().mockReturnValue(chain([])),
    findById: jest.fn().mockReturnValue(chain(null)),
    findOne: jest.fn().mockReturnValue(chain(null)),
    updateOne: jest
      .fn()
      .mockReturnValue({ exec: jest.fn().mockResolvedValue({ matchedCount: 1 }) }),
  };
  const applicationSubmissionModel: any = {
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 0, upsertedCount: 1 }),
  };
  const applicationModel: any = {
    countDocuments: jest.fn(),
    create: jest.fn().mockResolvedValue([]),
    deleteMany: jest.fn(),
    deleteOne: jest.fn(),
    distinct: jest.fn().mockResolvedValue([]),
    exists: jest.fn().mockResolvedValue(false),
    find: jest.fn().mockReturnValue({
      distinct: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
      lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      }),
    }),
    findById: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn().mockReturnValue(chain(null)),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const applicationTransitionModel: any = {
    create: jest.fn().mockResolvedValue([{ _id: 'transition-1' }]),
    findById: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    }),
    findOne: jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
    }),
    updateOne: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    }),
  };
  const studentAchievementModel: any = {
    countDocuments: jest.fn().mockResolvedValue(0),
    exists: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(true) }),
    find: jest.fn().mockReturnValue(chain([])),
    findById: jest.fn().mockReturnValue(chain(null)),
    findOne: jest.fn().mockReturnValue(chain(null)),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const programModel: any = {
    findById: jest.fn(),
  };
  const fileModel: any = {
    find: jest.fn().mockReturnValue(chain([])),
    findById: jest.fn(),
  };
  const ruleSetVersionModel: any = {
    find: jest.fn().mockReturnValue(chain([])),
    findById: jest.fn().mockReturnValue(chain(null)),
  };

  const configService = {
    get: jest.fn().mockReturnValue('test-uploads'),
  };
  const session: any = {
    endSession: jest.fn(),
    withTransaction: jest.fn(async (callback: () => Promise<void>) => callback()),
  };
  const connection = {
    collection: jest.fn().mockReturnValue({
      findOne: jest.fn().mockResolvedValue(null),
    }),
    model: jest.fn().mockReturnValue(authUserModel),
    startSession: jest.fn().mockResolvedValue(session),
  };

  const service = new AchievementsService(
    connection as never,
    {} as never,
    studentAchievementModel as never,
    fileModel as never,
    applicationModel as never,
    applicationSubmissionModel as never,
    applicationTransitionModel as never,
    evaluationCycleModel as never,
    programModel as never,
    {} as never,
    ruleSetVersionModel as never,
    {} as never,
    {} as never,
    {
      isEnabled: jest.fn().mockReturnValue(false),
      uploadFile: jest.fn(),
      getFileStream: jest.fn(),
      deleteFile: jest.fn(),
    } as never,
    configService as never,
    authUserModel as never,
    {} as never,
    {} as never,
    programEnrollmentModel as never,
    {
      notifyApplicationNeedsSupplement: jest.fn().mockResolvedValue(undefined),
      notifyApplicationSubmitted: jest.fn().mockResolvedValue(undefined),
      notifyApplicationResubmitted: jest.fn().mockResolvedValue(undefined),
      notifyApplicationApproved: jest.fn().mockResolvedValue(undefined),
      notifyApplicationRejected: jest.fn().mockResolvedValue(undefined),
    } as never,
    {
      reverseDecisionEffect: jest.fn(),
      findActiveEnrollment: jest.fn(),
      applyAdmissionOutcomes: jest.fn(),
      applyRosterOutcome: jest.fn(),
      assignClassToUnassignedEnrollment: jest.fn(),
      linkAdmissionApplication: jest.fn(),
      relinkAdmissionSource: jest.fn(),
    } as never,
  );
  jest
    .spyOn(ApplicationLockService.prototype as any, 'readCycleReviewRevision')
    .mockResolvedValue(1);
  return {
    service,
    authUserModel,
    studentAchievementModel,
    evaluationCycleModel,
    fileModel,
    applicationModel,
    applicationTransitionModel,
    programModel,
    programEnrollmentModel,
    ruleSetVersionModel,
    applicationSubmissionModel,
    session,
  };
}
