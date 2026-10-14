/**
 * Shared unit-test setup for the achievements domain services. Each spec file
 * calls `createAchievementsMocks()` in its own `beforeEach` and wires only the
 * domain services under test from the same mock objects, so per-test mock
 * mutations propagate to every collaborator.
 */
export const chain = (value: unknown) => ({
  exec: jest.fn().mockResolvedValue(value),
  lean: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  session: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
});

export const queryChain = (value: unknown) => ({
  exec: jest.fn().mockResolvedValue(value),
  lean: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  session: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
});

export interface AchievementsTestMocks {
  session: any;
  connection: any;
  configService: any;
  minioStorageService: any;
  notificationsService: any;
  enrollmentsService: any;
  attributesValidator: any;
  editPolicy: any;
  authUserModel: any;
  studentModel: any;
  facultyModel: any;
  majorModel: any;
  auditModel: any;
  programModel: any;
  programEnrollmentModel: any;
  evaluationCycleModel: any;
  criterionModel: any;
  ruleSetModel: any;
  ruleSetVersionModel: any;
  applicationModel: any;
  applicationAchievementModel: any;
  applicationSubmissionModel: any;
  applicationTransitionModel: any;
  studentSubmissionLockModel: any;
  studentAchievementModel: any;
  achievementFileModel: any;
  achievementHistoryModel: any;
  achievementTypeModel: any;
  fileModel: any;
}

export function createAchievementsMocks(): AchievementsTestMocks {
  const authUserModel = {
    findOne: jest.fn(),
    find: jest.fn().mockReturnValue(chain([])),
    findById: jest.fn(),
  };
  const evaluationCycleModel = {
    findById: jest.fn(),
    find: jest.fn().mockReturnValue(chain([])),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const programEnrollmentModel = {
    aggregate: jest.fn().mockReturnValue(chain([])),
    find: jest.fn().mockReturnValue(chain([])),
    findById: jest.fn().mockReturnValue(chain(null)),
    findOne: jest.fn().mockReturnValue(chain(null)),
    updateOne: jest
      .fn()
      .mockReturnValue({ exec: jest.fn().mockResolvedValue({ matchedCount: 1 }) }),
  };
  const studentSubmissionLockModel = {
    findOneAndUpdate: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue({ _id: 'student-1', revision: 1 }),
    }),
  };
  const applicationSubmissionModel = {
    create: jest.fn().mockResolvedValue([]),
  };
  const applicationModel = {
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
  const applicationAchievementModel = {
    countDocuments: jest.fn().mockResolvedValue(0),
    deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
    find: jest.fn().mockReturnValue(chain([])),
    insertMany: jest.fn().mockResolvedValue([]),
    updateMany: jest.fn().mockResolvedValue({ modifiedCount: 0 }),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const applicationTransitionModel = {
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
  const achievementFileModel = {
    countDocuments: jest.fn(),
    exists: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(true) }),
    find: jest.fn().mockReturnValue(chain([])),
    findOne: jest.fn(),
    deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    create: jest.fn().mockResolvedValue([]),
  };
  const programModel = {
    findById: jest.fn(),
    find: jest.fn().mockReturnValue(chain([])),
  };
  const facultyModel = {
    findById: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn().mockReturnValue(chain([])),
  };
  const majorModel = {
    findOne: jest.fn(),
  };
  const fileModel = {
    find: jest.fn().mockReturnValue(chain([])),
    findById: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const studentAchievementModel = {
    find: jest.fn().mockReturnValue(chain([])),
    findOne: jest.fn(),
    create: jest.fn().mockResolvedValue([]),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
    deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    countDocuments: jest.fn().mockResolvedValue(0),
    exists: jest.fn().mockResolvedValue(false),
  };
  const achievementHistoryModel = {
    create: jest.fn().mockResolvedValue([]),
  };
  const achievementTypeModel = {
    findById: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn().mockReturnValue(chain([])),
    create: jest.fn(),
    deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    exists: jest.fn().mockResolvedValue(false),
    bulkWrite: jest.fn().mockResolvedValue({}),
  };
  const criterionModel = {
    find: jest.fn().mockReturnValue(chain([])),
    findById: jest.fn(),
  };
  const ruleSetModel = {
    findById: jest.fn().mockReturnValue(chain(null)),
  };
  const ruleSetVersionModel = {
    findById: jest.fn().mockReturnValue(chain(null)),
  };
  const auditModel = {
    create: jest.fn().mockResolvedValue(undefined),
  };
  const studentModel = {
    findOne: jest.fn(),
  };

  const configService = {
    get: jest.fn().mockReturnValue('test-uploads'),
  };
  const session = {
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
  const minioStorageService = {
    isEnabled: jest.fn().mockReturnValue(false),
    uploadFile: jest.fn(),
    getFileStream: jest.fn(),
    deleteFile: jest.fn(),
  };
  const notificationsService = {
    notifyApplicationNeedsSupplement: jest.fn().mockResolvedValue(undefined),
    notifyApplicationSubmitted: jest.fn().mockResolvedValue(undefined),
    notifyApplicationResubmitted: jest.fn().mockResolvedValue(undefined),
    notifyApplicationApproved: jest.fn().mockResolvedValue(undefined),
    notifyApplicationRejected: jest.fn().mockResolvedValue(undefined),
  };
  const enrollmentsService = {
    reverseDecisionEffect: jest.fn(),
    findActiveEnrollment: jest.fn(),
    applyAdmissionOutcomes: jest.fn(),
    applyRosterOutcome: jest.fn(),
    assignClassToUnassignedEnrollment: jest.fn(),
    linkAdmissionApplication: jest.fn(),
    relinkAdmissionSource: jest.fn(),
    findProgression: jest.fn(),
    deleteProgression: jest.fn(),
    deleteCreatedEnrollment: jest.fn(),
    restoreClassAssignment: jest.fn(),
    reopenCompletedEnrollment: jest.fn(),
  };
  const attributesValidator = {
    validate: jest.fn(),
    validateSchemaConfig: jest.fn(),
    schemaFor: jest.fn().mockReturnValue({}),
  };
  const editPolicy = {
    assertAchievementEditable: jest.fn(),
  };

  return {
    session,
    connection,
    configService,
    minioStorageService,
    notificationsService,
    enrollmentsService,
    attributesValidator,
    editPolicy,
    authUserModel,
    studentModel,
    facultyModel,
    majorModel,
    auditModel,
    programModel,
    programEnrollmentModel,
    evaluationCycleModel,
    criterionModel,
    ruleSetModel,
    ruleSetVersionModel,
    applicationModel,
    applicationAchievementModel,
    applicationSubmissionModel,
    applicationTransitionModel,
    studentSubmissionLockModel,
    studentAchievementModel,
    achievementFileModel,
    achievementHistoryModel,
    achievementTypeModel,
    fileModel,
  };
}
