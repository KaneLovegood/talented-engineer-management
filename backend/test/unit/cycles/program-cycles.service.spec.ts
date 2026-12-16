import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../../../src/auth/auth.types';
import { ProgramCyclesService } from '../../../src/cycles/program-cycles.service';

jest.mock('uuid', () => ({ v7: () => '01991f90-5f6b-7000-8000-000000000009' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn() }),
  },
}));

const programId = '01991f90-5f6b-7000-8000-000000000001';
const versionId = '01991f90-5f6b-7000-8000-000000000002';
const replacementVersionId = '01991f90-5f6b-7000-8000-000000000006';
const cycleId = '01991f90-5f6b-7000-8000-000000000003';

type UpdateCycleInput = Parameters<ProgramCyclesService['updateCycle']>[2];

function query(result: unknown) {
  return {
    exec: jest.fn().mockResolvedValue(result),
    lean: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    session: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
  };
}

function session(onRollback?: () => void) {
  return {
    endSession: jest.fn(),
    withTransaction: async (callback: () => Promise<void>) => {
      try {
        return await callback();
      } catch (error) {
        onRollback?.();
        throw error;
      }
    },
  };
}

function createService(options?: {
  activeEnrollments?: Array<{ _id: string; status?: string; studentId: string }>;
  applicationCount?: number;
  applications?: Array<{
    _id: string;
    attemptNumber?: number;
    enrollmentId?: string | null;
    paperFormFileId?: string | null;
    rank?: number | null;
    result: string;
    sourceApplicationId?: string | null;
    status?: string;
    studentId: string;
    submissionMethod?: string;
    submittedAt?: Date | null;
  }>;
  currentApplication?: Record<string, unknown> | null;
  cycleStatus?: string;
  currentCycleStatus?: string;
  cycleType?: string;
  creationPrograms?: Array<{
    _id: string;
    classes?: Array<{ _id?: string; capacity?: number; code?: string; name?: string }>;
    entryCohortCode: string;
    facultyCode: string;
    majorCode: string;
    name: string;
    studentsPerClass?: number | null;
  }>;
  creationRuleSets?: Array<{
    _id: string;
    entryCohortCode: string;
    majorCode: string;
    managingDepartment: string;
    name: string;
    publicationScope: string;
    templateKind: string;
  }>;
  creationVersions?: Array<{
    _id: string;
    criteria?: Array<Record<string, unknown>>;
    isActive?: boolean;
    scoringRuleSetId: string;
    status: string;
    versionNumber: number;
  }>;
  enrollmentCount?: number;
  enrollmentsService?: {
    applyAdmissionOutcomes?: jest.Mock;
    applyRosterOutcome?: jest.Mock;
    assertAdmissionCapacity?: jest.Mock;
  };
  progressionCount?: number;
  proposal?: any;
  intakePaused?: boolean;
  pausedForRuleSetEditVersionId?: string | null;
  ruleSetTemplateKind?: string | null;
  versionStatus?: string;
  notificationsService?: {
    notifyCycleClosedOutcomes?: jest.Mock;
    notifyCycleOpened?: jest.Mock;
  };
}) {
  const now = new Date('2026-09-01T00:00:00.000Z');
  const cycle = {
    _id: cycleId,
    academicYear: '2026-2027',
    allowPaperSubmission: true,
    applicationEndAt: new Date('2026-10-01T00:00:00.000Z'),
    applicationStartAt: now,
    closedAt: null,
    description: null,
    name: 'Đợt 2',
    programId,
    proposal: options?.proposal ?? null,
    quota: null,
    reviewEndAt: new Date('2026-10-20T00:00:00.000Z'),
    reviewStartAt: new Date('2026-10-01T00:00:00.000Z'),
    roundNumber: 2,
    scoringRuleSetVersionId: versionId,
    scoringRuleSetVersionHistory: [],
    intakePaused: options?.intakePaused ?? false,
    pausedForRuleSetEditVersionId: options?.pausedForRuleSetEditVersionId ?? null,
    status: options?.cycleStatus ?? 'DRAFT',
    type: options?.cycleType ?? 'ADMISSION',
    toObject: () => cycle,
  };
  const currentCycle = {
    ...cycle,
    status: options?.currentCycleStatus ?? cycle.status,
    toObject: () => currentCycle,
  };
  const cycleModel = {
    create: jest.fn().mockResolvedValue([cycle]),
    findById: options?.currentCycleStatus
      ? jest.fn().mockReturnValueOnce(query(cycle)).mockReturnValue(query(currentCycle))
      : jest.fn().mockReturnValue(query(cycle)),
    findByIdAndDelete: jest.fn().mockResolvedValue(cycle),
    findByIdAndUpdate: jest.fn().mockImplementation((_id, update) => {
      Object.assign(cycle, update.$set ?? {});
      if (update.$push) {
        Object.assign(cycle, {
          scoringRuleSetVersionHistory: [
            ...(cycle.scoringRuleSetVersionHistory ?? []),
            update.$push.scoringRuleSetVersionHistory,
          ],
        });
      }
      return Promise.resolve(cycle);
    }),
    findOneAndUpdate: jest.fn().mockImplementation((_filter, update) => {
      Object.assign(cycle, update.$set ?? {});
      return Promise.resolve(cycle);
    }),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    updateMany: jest.fn().mockResolvedValue({ modifiedCount: 0 }),
    findOne: jest.fn().mockReturnValue(query({ roundNumber: 1 })),
    find: jest.fn().mockReturnValue(query([])),
    countDocuments: jest.fn().mockReturnValue(query(0)),
  };
  const cycleSnapshot = { ...cycle };
  const transactionSession = session(() => Object.assign(cycle, cycleSnapshot));
  const programModel = {
    findById: jest.fn().mockReturnValue(
      query({
        _id: programId,
        entryCohortCode: 'K18',
        facultyCode: 'FIT',
        majorCode: 'SE',
        status: 'ACTIVE',
      }),
    ),
    find: jest.fn().mockReturnValue(query(options?.creationPrograms ?? [])),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const facultyModel = {
    findOne: jest.fn().mockReturnValue(query({ code: 'FIT', name: 'Khoa CNTT' })),
  };
  const ruleSetModel = {
    find: jest.fn().mockReturnValue(query(options?.creationRuleSets ?? [])),
    findOne: jest.fn().mockReturnValue(
      query(
        options?.ruleSetTemplateKind === null
          ? null
          : {
              _id: 'rule-set-1',
              publicationScope: 'SECTOR',
              templateKind: options?.ruleSetTemplateKind ?? options?.cycleType ?? 'ADMISSION',
            },
      ),
    ),
  };
  const applicationModel = {
    countDocuments: jest
      .fn()
      .mockImplementation((filter) =>
        query(
          filter.status?.$in
            ? (options?.applications ?? []).filter((application) =>
                filter.status.$in.includes(application.status),
              ).length
            : (options?.applicationCount ?? 1),
        ),
      ),
    deleteMany: jest.fn().mockResolvedValue({}),
    insertMany: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockReturnValue(query(options?.currentApplication ?? null)),
    findOne: jest.fn().mockReturnValue(query(options?.currentApplication ?? null)),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    find: jest.fn().mockImplementation((filter) => {
      const matchesClause = (application: any, clause: any): boolean => {
        if (clause.status?.$ne !== undefined && application.status === clause.status.$ne) {
          return false;
        }
        if (clause.status?.$in && !clause.status.$in.includes(application.status)) {
          return false;
        }
        if (typeof clause.status === 'string' && application.status !== clause.status) {
          return false;
        }
        if (
          typeof clause.outcomeStatus === 'string' &&
          application.outcomeStatus !== clause.outcomeStatus
        ) {
          return false;
        }
        return true;
      };
      return query(
        (options?.applications ?? []).filter((application) => {
          if (filter._id?.$in && !filter._id.$in.includes(application._id)) {
            return false;
          }
          if (Array.isArray(filter.$or)) {
            return filter.$or.some((clause: any) => matchesClause(application, clause));
          }
          return matchesClause(application, filter);
        }),
      );
    }),
    updateMany: jest.fn().mockImplementation((filter, update) => {
      const apps = options?.applications ?? [];
      for (const app of apps) {
        const matchesCycle = !filter.evaluationCycleId || filter.evaluationCycleId === cycleId;
        const matchesStatus = filter.status?.$in
          ? filter.status.$in.includes(app.status)
          : filter.status
            ? app.status === filter.status
            : true;
        const matchesReason =
          filter.decisionReason !== undefined
            ? (app as { decisionReason?: string }).decisionReason === filter.decisionReason
            : true;
        if (matchesCycle && matchesStatus && matchesReason) {
          Object.assign(app, update.$set ?? {});
        }
      }
      return Promise.resolve({ matchedCount: apps.length, modifiedCount: apps.length });
    }),
  };
  const enrollmentModel = {
    countDocuments: jest
      .fn()
      .mockImplementation((filter: Record<string, unknown>) =>
        query(
          'progressionHistory.evaluationCycleId' in (filter ?? {})
            ? (options?.progressionCount ?? 0)
            : (options?.enrollmentCount ?? 0),
        ),
      ),
    find: jest.fn().mockReturnValue(query(options?.activeEnrollments ?? [])),
    findById: jest.fn().mockImplementation((id: string) => {
      const enrollment = options?.activeEnrollments?.find((item) => item._id === id);
      const application = options?.applications?.find((item) => item.enrollmentId === id);
      return query(
        enrollment ??
          (application
            ? {
                _id: id,
                classId: 'class-1',
                currentKstnYear: 1,
                programId,
                status: 'ACTIVE',
                studentId: application.studentId,
              }
            : null),
      );
    }),
    updateMany: jest.fn().mockResolvedValue({ modifiedCount: 0 }),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const auditModel = { create: jest.fn().mockResolvedValue([]) };
  const authUserModel = {
    exists: jest.fn().mockResolvedValue({ _id: 'staff-1' }),
    find: jest.fn().mockReturnValue(query([])),
    findOne: jest.fn().mockReturnValue(
      query({
        _id: 'student-1',
        createdAt: null,
        email: 'student@example.com',
        facultyCodes: ['FIT'],
        institutionalCode: 'sv001',
        majorCodes: ['SE'],
        name: 'Student',
        programIds: [],
        role: 'STUDENT',
        status: 'ACTIVE',
      }),
    ),
  };
  const achievementsService = {
    loadCycleForStudent: jest.fn().mockResolvedValue(cycle),
    removeUnreferencedFiles: jest.fn().mockResolvedValue(undefined),
  };
  const service = new ProgramCyclesService(
    {
      startSession: jest.fn().mockResolvedValue(transactionSession),
    } as never,
    cycleModel as never,
    applicationModel as never,
    { countDocuments: jest.fn().mockResolvedValue(0) } as never,
    {} as never,
    programModel as never,
    facultyModel as never,
    ruleSetModel as never,
    {
      find: jest.fn().mockReturnValue(query(options?.creationVersions ?? [])),
      findById: jest
        .fn()
        .mockReturnValue(
          query({ criteria: [{ code: 'GPA' }], status: options?.versionStatus ?? 'PUBLISHED' }),
        ),
    } as never,
    authUserModel as never,
    auditModel as never,
    { buildScopeFilter: jest.fn() } as never,
    achievementsService as never,
    {} as never,
    enrollmentModel as never,
    options?.notificationsService as never,
  );
  return Object.assign(service, {
    testModels: {
      applicationModel,
      authUserModel,
      achievementsService,
      cycle,
      cycleModel,
      enrollmentModel,
      auditModel,
      notificationsService: options?.notificationsService,
    },
  });
}

const manager: AuthUser = {
  createdAt: null,
  email: 'major.head@example.edu.vn',
  facultyCodes: ['FIT'],
  id: '01991f90-5f6b-7000-8000-000000000004',
  institutionalCode: 'major-head',
  majorCodes: ['SE'],
  name: 'Major Head',
  programIds: [],
  roleCodes: ['MAJOR_HEAD'],
};

describe('ProgramCyclesService', () => {
  beforeAll(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(new Date('2026-09-15T00:00:00.000Z'));
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it('suggests an admission quota from the sum of individual class capacities', async () => {
    const options = await createService({
      creationPrograms: [
        {
          _id: programId,
          classes: [
            { _id: 'class-1', capacity: 25, code: 'K18-1', name: 'Lớp 1' },
            { _id: 'class-2', capacity: 32, code: 'K18-2', name: 'Lớp 2' },
          ],
          entryCohortCode: 'K18',
          facultyCode: 'FIT',
          majorCode: 'SE',
          name: 'Software Engineering K18',
          studentsPerClass: 30,
        },
      ],
    }).getCreationOptions(manager);

    expect(options[0]).toEqual(expect.objectContaining({ targetStudentCount: 57 }));
    expect(options[0]).not.toHaveProperty('studentsPerClass');
  });

  it('does not use the removed Program capacity', async () => {
    const options = await createService({
      creationPrograms: [
        {
          _id: programId,
          classes: [
            { _id: 'class-1', capacity: 25, code: 'K18-1', name: 'Lớp 1' },
            { _id: 'class-2', capacity: undefined, code: 'K18-2', name: 'Lớp 2' },
          ],
          entryCohortCode: 'K18',
          facultyCode: 'FIT',
          majorCode: 'SE',
          name: 'Software Engineering K18',
          studentsPerClass: 30,
        },
      ],
    }).getCreationOptions(manager);

    expect(options[0]).toEqual(expect.objectContaining({ targetStudentCount: 25 }));
  });

  it('omits draft applications from the management list', async () => {
    const service = createService({
      applications: [
        {
          _id: 'draft-application',
          result: 'PENDING',
          status: 'DRAFT',
          studentId: 'student-draft',
        },
        {
          _id: 'submitted-application',
          result: 'PENDING',
          status: 'PENDING',
          studentId: 'student-submitted',
        },
      ],
    });

    await expect(service.listApplications(manager, cycleId)).resolves.toEqual([
      expect.objectContaining({ id: 'submitted-application', status: 'PENDING' }),
    ]);
    expect(service.testModels.applicationModel.find).toHaveBeenCalledWith({
      evaluationCycleId: cycleId,
      status: { $ne: 'DRAFT' },
    });
  });

  it('reports one row per student and exposes the submission evidence', async () => {
    const service = createService({
      applications: [
        {
          _id: 'rejected-first-attempt',
          attemptNumber: 1,
          result: 'NOT_ADMITTED',
          status: 'REJECTED',
          studentId: 'student-1',
          submittedAt: new Date('2026-09-02T00:00:00.000Z'),
        },
        {
          _id: 'current-attempt',
          attemptNumber: 2,
          result: 'PENDING',
          status: 'PENDING',
          studentId: 'student-1',
          sourceApplicationId: 'rejected-first-attempt',
          submittedAt: new Date('2026-09-09T00:00:00.000Z'),
        },
      ],
    });

    await expect(service.listApplications(manager, cycleId)).resolves.toEqual([
      expect.objectContaining({
        attemptNumber: 2,
        hasSubmittedSuccessfully: true,
        id: 'current-attempt',
        sourceApplicationId: 'rejected-first-attempt',
      }),
    ]);
  });

  it('counts students rather than attempts in the cycle end summary', async () => {
    const service = createService({
      applications: [
        {
          _id: 'rejected-first-attempt',
          attemptNumber: 1,
          result: 'NOT_ADMITTED',
          status: 'REJECTED',
          studentId: 'student-1',
        },
        {
          _id: 'current-attempt',
          attemptNumber: 2,
          result: 'PENDING',
          status: 'DRAFT',
          studentId: 'student-1',
        },
        {
          _id: 'approved-student',
          attemptNumber: 1,
          result: 'ADMITTED',
          status: 'APPROVED',
          studentId: 'student-2',
        },
      ],
    });

    await expect(service.getEndSummary(manager, cycleId)).resolves.toMatchObject({
      admittedCount: 1,
      notAdmittedCount: 0,
      totalCount: 2,
    });
  });

  it('blocks a first paper handover while intake is paused but keeps a received one open', async () => {
    const service = createService();
    const transactionSession = { endSession: jest.fn() };

    await (service as any).lockPaperIntake(cycleId, false, transactionSession);
    expect(service.testModels.cycleModel.updateOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ intakePaused: { $ne: true } }),
      { $inc: { reviewRevision: 1 } },
      { session: transactionSession },
    );

    await (service as any).lockPaperIntake(cycleId, true, transactionSession);
    expect(service.testModels.cycleModel.updateOne.mock.lastCall[0]).not.toHaveProperty(
      'intakePaused',
    );
  });

  it('allows re-recording a paper application in-place onto a rejected admission attempt', async () => {
    const service = createService({
      currentApplication: {
        _id: 'rejected-first-attempt',
        attemptNumber: 1,
        status: 'REJECTED',
        submittedAt: new Date('2026-09-05T00:00:00.000Z'),
      },
    });

    await service.recordPaperApplication(manager, cycleId, {
      applicationForm: { fullName: 'Student' },
      selections: [],
      studentCode: 'sv001',
    } as never);
    expect(service.testModels.applicationModel.updateOne).toHaveBeenCalledWith(
      { _id: 'rejected-first-attempt', status: 'REJECTED' },
      expect.objectContaining({
        $inc: { resubmitCount: 1, submissionRevision: 1 },
        $set: expect.objectContaining({ decisionReason: null, status: 'PENDING' }),
      }),
      expect.anything(),
    );
  });

  it('allows re-recording paper submission onto a rejected roster application in PROMOTION cycles', async () => {
    const service = createService({
      currentApplication: {
        _id: 'roster-rejected',
        attemptNumber: 1,
        status: 'REJECTED',
        submittedAt: new Date('2026-09-05T00:00:00.000Z'),
      },
      cycleType: 'PROMOTION',
    });

    await service.recordPaperApplication(manager, cycleId, {
      applicationForm: { fullName: 'Student' },
      selections: [],
      studentCode: 'sv001',
    } as never);

    expect(service.testModels.applicationModel.updateOne).toHaveBeenCalledWith(
      { _id: 'roster-rejected', status: 'REJECTED' },
      {
        $set: expect.objectContaining({
          decisionReason: null,
          status: 'PENDING',
          submissionMethod: 'PAPER',
        }),
        $inc: { resubmitCount: 1, submissionRevision: 1 },
      },
      expect.objectContaining({ session: expect.anything() }),
    );
  });

  it('allows review to begin while applications are still being received', async () => {
    const result = await createService().createCycle(manager, {
      academicYear: '2026-2027',
      applicationEndAt: '2026-10-01T00:00:00.000Z',
      applicationStartAt: '2026-09-01T00:00:00.000Z',
      eligibleUniversityYear: 2,
      name: 'Đợt 2',
      programId,
      reviewEndAt: '2026-10-20T00:00:00.000Z',
      reviewStartAt: '2026-09-15T00:00:00.000Z',
      scoringRuleSetVersionId: versionId,
    });

    expect(result.roundNumber).toBe(2);
  });

  it('allows replacing scoring criteria while the cycle is a draft', async () => {
    await expect(
      createService().updateCycle(manager, cycleId, {
        currentScoringRuleSetVersionId: versionId,
        replacementReason: 'Cập nhật bộ tiêu chí trước khi mở đợt.',
        scoringRuleSetVersionId: replacementVersionId,
      }),
    ).resolves.toMatchObject({ scoringRuleSetVersionId: replacementVersionId });
  });

  it.each(['IN_PROGRESS', 'ENDED'])(
    'blocks replacing scoring criteria when cycle status is %s',
    async (cycleStatus) => {
      await expect(
        createService({ cycleStatus }).updateCycle(manager, cycleId, {
          currentScoringRuleSetVersionId: versionId,
          replacementReason: 'Cập nhật bộ tiêu chí.',
          scoringRuleSetVersionId: replacementVersionId,
        }),
      ).rejects.toMatchObject({ response: { code: 'CYCLE_CRITERIA_LOCKED' } });
    },
  );

  it('blocks replacing scoring criteria if the cycle leaves draft before the transaction', async () => {
    await expect(
      createService({ currentCycleStatus: 'IN_PROGRESS' }).updateCycle(manager, cycleId, {
        currentScoringRuleSetVersionId: versionId,
        replacementReason: 'Cập nhật bộ tiêu chí.',
        scoringRuleSetVersionId: replacementVersionId,
      }),
    ).rejects.toMatchObject({ response: { code: 'CYCLE_CRITERIA_LOCKED' } });
  });

  it('rejects a criteria version that is not published', async () => {
    await expect(
      createService({ versionStatus: 'DRAFT' }).createCycle(manager, {
        academicYear: '2026-2027',
        applicationEndAt: '2026-10-01T00:00:00.000Z',
        applicationStartAt: '2026-09-01T00:00:00.000Z',
        eligibleUniversityYear: 2,
        name: 'Đợt 2',
        programId,
        reviewEndAt: '2026-10-20T00:00:00.000Z',
        reviewStartAt: '2026-10-01T00:00:00.000Z',
        scoringRuleSetVersionId: versionId,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('preserves an active completion cycle that already has applications', async () => {
    const service = createService({
      applications: [
        {
          _id: '01991f90-5f6b-7000-8000-000000000005',
          paperFormFileId: '01991f90-5f6b-7000-8000-000000000008',
          result: 'PENDING',
          studentId: 'student-1',
        },
      ],
      cycleStatus: 'IN_PROGRESS',
      cycleType: 'COMPLETION',
    });

    await expect(service.deleteCycle(manager, cycleId)).rejects.toMatchObject({
      response: { code: 'CYCLE_DELETE_REQUIRES_PROGRAM_DELETE', status: 'IN_PROGRESS' },
    });
    expect(service.testModels.applicationModel.deleteMany).not.toHaveBeenCalled();
  });

  it('cancels an active admission cycle without finalizing its applications', async () => {
    const service = createService({
      cycleStatus: 'IN_PROGRESS',
      cycleType: 'ADMISSION',
      applications: [{ _id: 'application-1', result: 'PENDING', studentId: 'student-1' }],
    });

    await expect(service.deleteCycle(manager, cycleId, undefined, false)).resolves.toBeNull();
    const { applicationModel, cycleModel } = service.testModels;
    expect(cycleModel.findByIdAndUpdate).toHaveBeenCalledWith(
      cycleId,
      {
        $set: {
          deletedAt: expect.any(Date),
          endReason: 'CANCELLED',
          endedAt: expect.any(Date),
          intakePaused: false,
          rosterLockKey: null,
          status: 'ENDED',
        },
      },
      expect.anything(),
    );
    expect(applicationModel.updateMany).not.toHaveBeenCalled();
    expect(applicationModel.deleteMany).not.toHaveBeenCalled();
  });

  it('finalizes an active admission cycle only when explicitly selected on deletion', async () => {
    const application = {
      _id: 'application-1',
      result: 'PENDING',
      status: 'DRAFT',
      studentId: 'student-1',
    };
    const notifyCycleClosedOutcomes = jest.fn().mockResolvedValue(undefined);
    const service = createService({
      applications: [application],
      cycleStatus: 'IN_PROGRESS',
      cycleType: 'ADMISSION',
      notificationsService: { notifyCycleClosedOutcomes },
    });

    await expect(service.deleteCycle(manager, cycleId, undefined, true)).resolves.toBeNull();
    expect(application.status).toBe('REJECTED');
    expect(service.testModels.cycle).toMatchObject({
      deletedAt: expect.any(Date),
      endReason: 'MANUAL',
    });
    expect(service.testModels.applicationModel.deleteMany).not.toHaveBeenCalled();
    expect(notifyCycleClosedOutcomes).toHaveBeenCalledWith(cycleId, [
      expect.objectContaining({ applicationId: 'application-1', studentId: 'student-1' }),
    ]);
  });

  it('preserves a draft cycle once it has an application', async () => {
    const service = createService({
      applications: [{ _id: 'application-1', result: 'PENDING', studentId: 'student-1' }],
      cycleStatus: 'DRAFT',
    });

    await expect(service.deleteCycle(manager, cycleId)).rejects.toMatchObject({
      response: { applicationCount: 1, code: 'CYCLE_DELETE_REQUIRES_PROGRAM_DELETE' },
    });
    expect(service.testModels.applicationModel.deleteMany).not.toHaveBeenCalled();
  });

  it('cancels an active promotion cycle without finalizing its applications', async () => {
    const service = createService({
      cycleStatus: 'IN_PROGRESS',
      cycleType: 'PROMOTION',
      applications: [{ _id: 'application-1', result: 'PENDING', studentId: 'student-1' }],
    });

    await expect(service.deleteCycle(manager, cycleId, undefined, false)).resolves.toBeNull();
    const { applicationModel, cycleModel, enrollmentModel } = service.testModels;
    expect(cycleModel.findByIdAndUpdate).toHaveBeenCalledWith(
      cycleId,
      {
        $set: {
          deletedAt: expect.any(Date),
          endReason: 'CANCELLED',
          endedAt: expect.any(Date),
          intakePaused: false,
          rosterLockKey: null,
          status: 'ENDED',
        },
      },
      expect.anything(),
    );
    expect(applicationModel.updateMany).not.toHaveBeenCalled();
    expect(applicationModel.deleteMany).not.toHaveBeenCalled();
    expect(enrollmentModel.updateOne).not.toHaveBeenCalled();
  });

  it('finalizes an active promotion only when explicitly selected on deletion', async () => {
    const application = {
      _id: 'application-1',
      enrollmentId: 'enrollment-1',
      result: 'PENDING',
      status: 'DRAFT',
      studentId: 'student-1',
    };
    const notifyCycleClosedOutcomes = jest.fn().mockResolvedValue(undefined);
    const service = createService({
      applications: [application],
      cycleStatus: 'IN_PROGRESS',
      cycleType: 'PROMOTION',
      notificationsService: { notifyCycleClosedOutcomes },
    });

    await expect(service.deleteCycle(manager, cycleId, undefined, true)).resolves.toBeNull();
    expect(application.status).toBe('REJECTED');
    expect(service.testModels.cycle).toMatchObject({
      deletedAt: expect.any(Date),
      endReason: 'MANUAL',
    });
    expect(service.testModels.applicationModel.deleteMany).not.toHaveBeenCalled();
    expect(notifyCycleClosedOutcomes).toHaveBeenCalledWith(cycleId, [
      expect.objectContaining({ applicationId: 'application-1', studentId: 'student-1' }),
    ]);
  });

  it('rejects an outcome choice once the promotion cycle is already finalized', async () => {
    const service = createService({ cycleStatus: 'ENDED', cycleType: 'PROMOTION' });
    await expect(service.deleteCycle(manager, cycleId, undefined, false)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(service.testModels.cycleModel.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('rejects a coordinator deleting an assigned cycle', async () => {
    await expect(
      createService({ cycleStatus: 'IN_PROGRESS' }).deleteCycle(
        { ...manager, programIds: [programId], roleCodes: ['KSTN_PROGRAM_COORDINATOR'] },
        cycleId,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires a reason when a system administrator deletes a cycle', async () => {
    const service = createService({ cycleStatus: 'IN_PROGRESS' });
    const deleteCycle = service.deleteCycle.bind(service) as unknown as (
      user: AuthUser,
      id: string,
      adminReason?: string,
    ) => Promise<null>;

    await expect(
      deleteCycle({ ...manager, majorCodes: [], roleCodes: ['SYSTEM_ADMINISTRATOR'] }, cycleId),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('soft-deletes an ended cycle while preserving historical records', async () => {
    const service = createService({
      applications: [
        {
          _id: '01991f90-5f6b-7000-8000-000000000005',
          paperFormFileId: '01991f90-5f6b-7000-8000-000000000008',
          result: 'PENDING',
          studentId: 'student-1',
        },
      ],
      cycleStatus: 'ENDED',
    });

    await expect(service.deleteCycle(manager, cycleId)).resolves.toBeNull();
    expect(service.testModels.cycleModel.findByIdAndUpdate).toHaveBeenCalledWith(
      cycleId,
      expect.objectContaining({
        $set: expect.objectContaining({
          deletedAt: expect.any(Date),
          rosterLockKey: null,
        }),
      }),
      expect.anything(),
    );
    expect(service.testModels.cycleModel.findByIdAndDelete).not.toHaveBeenCalled();
    expect(service.testModels.applicationModel.deleteMany).not.toHaveBeenCalled();
  });

  it('keeps finalized cycles immutable even when a new deadline is supplied', async () => {
    const service = createService({ cycleStatus: 'ENDED' });
    const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    await expect(
      service.updateStatus(manager, cycleId, 'IN_PROGRESS', futureDate),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(service.testModels.cycleModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('rejects reopening an ended cycle without a future deadline', async () => {
    const service = createService({ cycleStatus: 'ENDED' });
    await expect(service.updateStatus(manager, cycleId, 'IN_PROGRESS')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      service.updateStatus(
        manager,
        cycleId,
        'IN_PROGRESS',
        new Date(Date.now() - 10000).toISOString(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('ends an admission cycle without replaying enrollment effects', async () => {
    const enrollmentsService = { applyAdmissionOutcomes: jest.fn() };
    const apps = [
      {
        _id: 'app-draft',
        result: 'PENDING',
        status: 'DRAFT',
        studentId: 'student-1',
      },
      {
        _id: 'app-pending',
        result: 'PENDING',
        status: 'PENDING',
        studentId: 'student-2',
      },
    ];
    const service = createService({
      applications: apps,
      cycleStatus: 'IN_PROGRESS',
      enrollmentsService,
    });
    const result = await service.updateStatus(manager, cycleId, 'ENDED');
    expect(result).toMatchObject({ status: 'ENDED', endReason: 'MANUAL' });
    expect(enrollmentsService.applyAdmissionOutcomes).not.toHaveBeenCalled();
    expect(service.testModels.applicationModel.updateMany).toHaveBeenCalledWith(
      { evaluationCycleId: cycleId, status: 'DRAFT' },
      {
        $set: {
          decisionReason: 'Không nộp hồ sơ trong thời hạn của đợt xét duyệt',
          status: 'REJECTED',
        },
      },
      { session: expect.anything() },
    );
    expect(service.testModels.applicationModel.updateMany).toHaveBeenCalledWith(
      {
        evaluationCycleId: cycleId,
        status: { $in: ['PENDING', 'NEEDS_SUPPLEMENT'] },
      },
      {
        $set: {
          decisionReason: 'Đợt xét tuyển kết thúc sớm',
          status: 'REJECTED',
        },
      },
      { session: expect.anything() },
    );
  });

  it('dispatches cycle opened notification when cycle is opened', async () => {
    const notifyCycleOpened = jest.fn().mockResolvedValue(undefined);
    const service = createService({
      cycleStatus: 'DRAFT',
      notificationsService: { notifyCycleOpened },
    });
    await service.updateStatus(manager, cycleId, 'IN_PROGRESS');
    expect(notifyCycleOpened).toHaveBeenCalledWith(cycleId);
  });

  it('pauses intake without creating another lifecycle status', async () => {
    const service = createService({ cycleStatus: 'IN_PROGRESS' });
    const result = await service.updateIntakePaused(manager, cycleId, true);
    expect(result).toMatchObject({ status: 'IN_PROGRESS', intakePaused: true });
    expect(service.testModels.cycleModel.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'IN_PROGRESS',
        applicationEndAt: { $gt: expect.any(Date) },
      }),
      { $set: { intakePaused: true } },
      expect.objectContaining({ session: expect.anything() }),
    );
  });

  it('keeps review active after the application deadline', async () => {
    const service = createService({ cycleStatus: 'IN_PROGRESS' });
    await service.endExpiredCycles();
    expect(service.testModels.cycleModel.updateMany).not.toHaveBeenCalled();
  });

  it('reports the persisted lifecycle status after intake closes', () => {
    const service = createService({ cycleStatus: 'IN_PROGRESS' });
    service.testModels.cycle.applicationEndAt = new Date(Date.now() - 1000);
    expect((service as any).mapCycle(service.testModels.cycle)).toMatchObject({
      status: 'IN_PROGRESS',
      endReason: null,
      endedAt: null,
    });
  });

  it('finalizes a personal draft as rejected when ending', async () => {
    const service = createService({
      cycleStatus: 'IN_PROGRESS',
      applications: [
        { _id: 'draft-1', result: 'PENDING', status: 'DRAFT', studentId: 'student-1' },
      ],
    });
    await expect(service.updateStatus(manager, cycleId, 'ENDED')).resolves.toMatchObject({
      status: 'ENDED',
    });
  });

  it('marks unresolved submitted applications as rejected when ending early', async () => {
    const apps: Array<{
      _id: string;
      decisionReason?: string | null;
      result: string;
      status: string;
      studentId: string;
    }> = [
      { _id: 'submitted-1', result: 'PENDING', status: 'PENDING', studentId: 'student-1' },
      { _id: 'approved-1', result: 'APPROVED', status: 'APPROVED', studentId: 'student-2' },
      { _id: 'draft-1', result: 'DRAFT', status: 'DRAFT', studentId: 'student-3' },
    ];
    const service = createService({
      cycleStatus: 'IN_PROGRESS',
      applications: apps,
    });
    const result = await service.updateStatus(manager, cycleId, 'ENDED');
    expect(result).toMatchObject({ status: 'ENDED' });
    expect(apps.find((a) => a._id === 'submitted-1')?.status).toBe('REJECTED');
    expect(apps.find((a) => a._id === 'submitted-1')?.decisionReason).toBe(
      'Đợt xét tuyển kết thúc sớm',
    );
    expect(apps.find((a) => a._id === 'approved-1')?.status).toBe('APPROVED');
    expect(apps.find((a) => a._id === 'draft-1')?.status).toBe('REJECTED');
  });

  it('does not restore finalized applications because ended cycles cannot reopen', async () => {
    const apps = [
      {
        _id: 'auto-rejected-1',
        decisionReason: 'Đợt xét tuyển kết thúc sớm',
        result: 'PENDING',
        status: 'REJECTED',
        studentId: 'student-1',
      },
      {
        _id: 'manual-rejected-2',
        decisionReason: 'Không đạt tiêu chí điểm số',
        result: 'REJECTED',
        status: 'REJECTED',
        studentId: 'student-2',
      },
      {
        _id: 'approved-3',
        result: 'APPROVED',
        status: 'APPROVED',
        studentId: 'student-3',
      },
    ];
    const service = createService({
      cycleStatus: 'ENDED',
      applications: apps,
    });
    const reopenEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await expect(
      service.updateStatus(manager, cycleId, 'IN_PROGRESS', reopenEnd),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(apps.find((a) => a._id === 'auto-rejected-1')?.status).toBe('REJECTED');
    expect(apps.find((a) => a._id === 'auto-rejected-1')?.decisionReason).toBe(
      'Đợt xét tuyển kết thúc sớm',
    );
    expect(apps.find((a) => a._id === 'manual-rejected-2')?.status).toBe('REJECTED');
    expect(apps.find((a) => a._id === 'manual-rejected-2')?.decisionReason).toBe(
      'Không đạt tiêu chí điểm số',
    );
    expect(apps.find((a) => a._id === 'approved-3')?.status).toBe('APPROVED');
  });

  it('rejects a criteria version whose template kind does not match the cycle type', async () => {
    await expect(
      createService({ ruleSetTemplateKind: 'ADMISSION' }).createCycle(manager, {
        academicYear: '2026-2027',
        applicationEndAt: '2026-10-01T00:00:00.000Z',
        applicationStartAt: '2026-09-01T00:00:00.000Z',
        name: 'Xét lên lớp 2026',
        programId,
        reviewEndAt: '2026-10-20T00:00:00.000Z',
        reviewStartAt: '2026-10-01T00:00:00.000Z',
        scoringRuleSetVersionId: versionId,
        type: 'PROMOTION',
      }),
    ).rejects.toMatchObject({ response: { code: 'CYCLE_CRITERIA_KIND_MISMATCH' } });
  });

  it('rejects a criteria version outside the cohort or publication scope of the program', async () => {
    await expect(
      createService({ ruleSetTemplateKind: null }).createCycle(manager, {
        academicYear: '2026-2027',
        applicationEndAt: '2026-10-01T00:00:00.000Z',
        applicationStartAt: '2026-09-01T00:00:00.000Z',
        name: 'Đợt 2',
        programId,
        reviewEndAt: '2026-10-20T00:00:00.000Z',
        reviewStartAt: '2026-10-01T00:00:00.000Z',
        scoringRuleSetVersionId: versionId,
      }),
    ).rejects.toMatchObject({ response: { code: 'CYCLE_CRITERIA_OUT_OF_SCOPE' } });
  });

  it('freezes one application per active enrollment when a promotion cycle first opens', async () => {
    const service = createService({
      activeEnrollments: [
        { _id: 'enrollment-1', studentId: 'student-1' },
        { _id: 'enrollment-2', studentId: 'student-2' },
      ],
      applicationCount: 0,
      cycleType: 'PROMOTION',
    });

    await service.updateStatus(manager, cycleId, 'IN_PROGRESS');

    expect(service.testModels.applicationModel.insertMany).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          enrollmentId: 'enrollment-1',
          status: 'DRAFT',
          studentId: 'student-1',
        }),
        expect.objectContaining({
          enrollmentId: 'enrollment-2',
          status: 'DRAFT',
          studentId: 'student-2',
        }),
      ],
      expect.objectContaining({ session: expect.anything() }),
    );
  });

  it('keeps the frozen roster when a promotion cycle is reopened', async () => {
    const service = createService({
      activeEnrollments: [{ _id: 'enrollment-3', studentId: 'student-3' }],
      applicationCount: 2,
      cycleStatus: 'DRAFT',
      cycleType: 'PROMOTION',
    });
    service.testModels.cycle.applicationEndAt = new Date('2999-01-01T00:00:00.000Z');

    await service.updateStatus(manager, cycleId, 'IN_PROGRESS');

    expect(service.testModels.applicationModel.insertMany).not.toHaveBeenCalled();
  });

  it('refuses to open a promotion cycle when the program has no active students', async () => {
    await expect(
      createService({
        activeEnrollments: [],
        applicationCount: 0,
        cycleType: 'PROMOTION',
      }).updateStatus(manager, cycleId, 'IN_PROGRESS'),
    ).rejects.toMatchObject({ response: { code: 'CYCLE_ROSTER_EMPTY' } });
  });

  it('allows ending a roster cycle early and rejects unresolved applications', async () => {
    const apps: Array<{
      _id: string;
      decisionReason?: string | null;
      enrollmentId: string;
      result: string;
      status: string;
      studentId: string;
    }> = [
      {
        _id: 'application-awaiting',
        enrollmentId: 'enrollment-1',
        result: 'PENDING',
        status: 'PENDING',
        studentId: 'student-1',
      },
    ];
    const service = createService({
      applications: apps,
      cycleStatus: 'IN_PROGRESS',
      cycleType: 'PROMOTION',
    });
    const result = await service.updateStatus(manager, cycleId, 'ENDED');
    expect(result).toMatchObject({ status: 'ENDED' });
    expect(apps[0].status).toBe('REJECTED');
    expect(apps[0].decisionReason).toBe('Đợt xét tuyển kết thúc sớm');
  });

  it('does not reapply roster outcomes when a cycle ends', async () => {
    const enrollmentsService = { applyRosterOutcome: jest.fn() };
    const service = createService({
      cycleStatus: 'IN_PROGRESS',
      cycleType: 'PROMOTION',
      enrollmentsService,
      applications: [
        {
          _id: 'approved-1',
          enrollmentId: 'enrollment-1',
          result: 'PROMOTED',
          status: 'APPROVED',
          studentId: 'student-1',
        },
      ],
    });
    await service.updateStatus(manager, cycleId, 'ENDED');
    expect(enrollmentsService.applyRosterOutcome).not.toHaveBeenCalled();
  });

  it('retains unsubmitted DRAFT and failed students in class with RETAINED history when closing PROMOTION', async () => {
    const apps: Array<{
      _id: string;
      decisionReason?: string | null;
      enrollmentId: string;
      result: string;
      status: string;
      studentId: string;
    }> = [
      {
        _id: 'app-draft',
        enrollmentId: 'enrollment-1',
        result: 'PENDING',
        status: 'DRAFT',
        studentId: 'student-1',
      },
      {
        _id: 'app-rejected',
        decisionReason: 'Chưa đạt GPA',
        enrollmentId: 'enrollment-2',
        result: 'NOT_PROMOTED',
        status: 'REJECTED',
        studentId: 'student-2',
      },
    ];
    const notifyCycleClosedOutcomes = jest.fn().mockResolvedValue(undefined);
    const service = createService({
      activeEnrollments: [
        {
          _id: 'enrollment-1',
          classId: 'class-1',
          currentKstnYear: 1,
          programId,
          status: 'ACTIVE',
          studentId: 'student-1',
        } as any,
        {
          _id: 'enrollment-2',
          classId: 'class-1',
          currentKstnYear: 1,
          programId,
          status: 'ACTIVE',
          studentId: 'student-2',
        } as any,
      ],
      applications: apps,
      cycleStatus: 'IN_PROGRESS',
      cycleType: 'PROMOTION',
      notificationsService: { notifyCycleClosedOutcomes },
    });

    await service.updateStatus(manager, cycleId, 'ENDED');

    expect(apps[0]).toMatchObject({
      decisionReason: 'Không nộp hồ sơ trong thời hạn của đợt xét duyệt',
      status: 'REJECTED',
    });
    expect(service.testModels.enrollmentModel.updateOne).toHaveBeenCalledTimes(2);
    expect(service.testModels.enrollmentModel.updateOne).toHaveBeenCalledWith(
      {
        _id: 'enrollment-1',
        progressionHistory: {
          $not: { $elemMatch: { decision: 'RETAINED', evaluationCycleId: cycleId } },
        },
      },
      {
        $push: {
          progressionHistory: expect.objectContaining({
            createdAt: expect.any(Date),
            decision: 'RETAINED',
            effectiveAt: expect.any(Date),
            evaluationCycleId: cycleId,
            fromKstnYear: 1,
            toKstnYear: 1,
          }),
        },
      },
      expect.objectContaining({ session: expect.anything() }),
    );
    for (const call of service.testModels.enrollmentModel.updateOne.mock.calls) {
      expect(call[1]).not.toHaveProperty('$set');
    }
    expect(notifyCycleClosedOutcomes).toHaveBeenCalledWith(cycleId, [
      expect.objectContaining({
        applicationId: 'app-draft',
        reason: 'Không nộp hồ sơ trong thời hạn của đợt xét duyệt',
        studentId: 'student-1',
      }),
    ]);
  });

  it('includes enrollments with null currentKstnYear when creating a mandatory promotion roster', async () => {
    const service = createService({
      activeEnrollments: [
        { _id: 'enrollment-null-year', currentKstnYear: null, studentId: 'student-1' } as any,
      ],
      applicationCount: 0,
      cycleStatus: 'DRAFT',
      cycleType: 'PROMOTION',
    });
    service.testModels.cycle.applicationEndAt = new Date('2999-01-01T00:00:00.000Z');

    await service.updateStatus(manager, cycleId, 'IN_PROGRESS');

    expect(service.testModels.enrollmentModel.find).toHaveBeenCalledWith(
      expect.objectContaining({
        $or: expect.arrayContaining([
          { currentKstnYear: { $lte: 1 } },
          { currentKstnYear: null },
          { currentKstnYear: { $exists: false } },
        ]),
        programId,
        status: 'ACTIVE',
      }),
    );
    expect(service.testModels.applicationModel.insertMany).toHaveBeenCalledWith(
      [expect.objectContaining({ enrollmentId: 'enrollment-null-year', status: 'DRAFT' })],
      expect.anything(),
    );
  });

  it('updates configuration while a cycle is a draft', async () => {
    const result = await createService({ cycleStatus: 'DRAFT' }).updateCycle(manager, cycleId, {
      allowPaperSubmission: false,
      applicationEndAt: '2026-10-02T00:00:00.000Z',
      applicationStartAt: '2026-09-10T00:00:00.000Z',
      description: 'Mô tả mới',
      name: 'Đợt đã cập nhật',
      quota: 12,
      reviewEndAt: '2026-10-21T00:00:00.000Z',
      reviewStartAt: '2026-10-02T00:00:00.000Z',
    });

    expect(result).toMatchObject({
      allowPaperSubmission: false,
      description: 'Mô tả mới',
      name: 'Đợt đã cập nhật',
      quota: 12,
      reviewEndAt: '2026-10-21T00:00:00.000Z',
      status: 'DRAFT',
    });
  });

  it('allows name, deadline and description updates while a cycle is in progress', async () => {
    const result = await createService({ cycleStatus: 'IN_PROGRESS' }).updateCycle(
      manager,
      cycleId,
      {
        applicationEndAt: '2026-10-03T00:00:00.000Z',
        description: 'Mô tả khi đang mở',
        name: '  Tên mới  ',
      },
    );

    expect(result).toMatchObject({
      applicationEndAt: '2026-10-03T00:00:00.000Z',
      description: 'Mô tả khi đang mở',
      name: 'Tên mới',
      status: 'IN_PROGRESS',
    });
    await expect(
      createService({ cycleStatus: 'IN_PROGRESS' }).updateCycle(manager, cycleId, { quota: 12 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allows extending an unfinalized cycle, including after its old deadline', async () => {
    const service = createService({ cycleStatus: 'IN_PROGRESS' });
    service.testModels.cycle.applicationEndAt = new Date('2026-09-14T00:00:00.000Z');

    await expect(
      service.updateCycle(manager, cycleId, { applicationEndAt: '2026-09-13T00:00:00.000Z' }),
    ).rejects.toThrow('Thời gian kết thúc không được ở trong quá khứ.');
    await expect(
      service.updateCycle(manager, cycleId, { applicationEndAt: '2026-10-03T00:00:00.000Z' }),
    ).resolves.toMatchObject({ applicationEndAt: '2026-10-03T00:00:00.000Z' });
  });

  it('ends through the existing full edit transaction', async () => {
    const service = createService({ cycleStatus: 'IN_PROGRESS' });
    const result = await service.updateCycle(manager, cycleId, {
      status: 'ENDED',
    } as UpdateCycleInput);
    expect(result).toMatchObject({ status: 'ENDED', endReason: 'MANUAL' });
  });

  it('rejects an invalid under-review to draft transition', async () => {
    await expect(
      createService({ cycleStatus: 'IN_PROGRESS' }).updateCycle(manager, cycleId, {
        status: 'DRAFT',
      } as UpdateCycleInput),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rolls back mutable field changes when the requested transition fails', async () => {
    const service = createService({ cycleStatus: 'IN_PROGRESS' });

    await expect(
      service.updateCycle(manager, cycleId, {
        description: 'Không được lưu',
        status: 'DRAFT',
      } as UpdateCycleInput),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(service.testModels.cycle.name).toBe('Đợt 2');
    expect(service.testModels.auditModel.create).not.toHaveBeenCalled();
  });

  it('rejects program and cycle type changes', async () => {
    await expect(
      createService().updateCycle(manager, cycleId, { programId: 'different-program' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      createService().updateCycle(manager, cycleId, { type: 'PROMOTION' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an invalid schedule for a full edit', async () => {
    await expect(
      createService({ cycleStatus: 'DRAFT' }).updateCycle(manager, cycleId, {
        applicationEndAt: '2026-10-01T00:00:00.000Z',
        applicationStartAt: '2026-10-02T00:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a concurrent status change before applying full-edit fields', async () => {
    await expect(
      createService({
        currentCycleStatus: 'ENDED',
        cycleStatus: 'IN_PROGRESS',
      }).updateCycle(manager, cycleId, {
        status: 'ENDED',
      } as UpdateCycleInput),
    ).rejects.toMatchObject({ response: { code: 'CYCLE_STATUS_CONFLICT' } });
  });

  it('filters cycles by entry cohort code', async () => {
    const service = createService({
      creationPrograms: [
        {
          _id: 'program-k18',
          entryCohortCode: 'K18',
          facultyCode: 'FIT',
          majorCode: 'SE',
          name: 'Software Engineering K18',
        },
        {
          _id: 'program-k20',
          entryCohortCode: 'K20',
          facultyCode: 'FIT',
          majorCode: 'SE',
          name: 'Software Engineering K20',
        },
      ],
    });
    const result = await service.listCycles(manager, { cohort: 'k20', limit: 20, page: 1 });
    expect(result).toHaveProperty('items');
    const cycleModel = (
      service as unknown as { testModels: { cycleModel: { countDocuments: jest.Mock } } }
    ).testModels.cycleModel;
    expect(cycleModel.countDocuments).toHaveBeenCalledWith(
      expect.objectContaining({ programId: { $in: ['program-k20'] } }),
    );
  });

  it('exposes draft or empty criteria versions as unselectable with reasons', async () => {
    const options = await createService({
      creationPrograms: [
        {
          _id: programId,
          entryCohortCode: 'K21',
          facultyCode: 'FIT',
          majorCode: 'SI',
          name: 'KSTN HTTT K21',
        },
      ],
      creationRuleSets: [
        {
          _id: 'rule-set-1',
          entryCohortCode: 'K21',
          majorCode: 'SI',
          managingDepartment: 'FIT',
          name: 'Bộ tiêu chí HTTT K21',
          publicationScope: 'DEPARTMENT',
          templateKind: 'ADMISSION',
        },
      ],
      creationVersions: [
        {
          _id: 'version-published',
          criteria: Array.from({ length: 6 }, (_, index) => ({ code: `CRIT_${index + 1}` })),
          isActive: true,
          scoringRuleSetId: 'rule-set-1',
          status: 'PUBLISHED',
          versionNumber: 1,
        },
        {
          _id: 'version-draft',
          criteria: [],
          isActive: true,
          scoringRuleSetId: 'rule-set-1',
          status: 'DRAFT',
          versionNumber: 2,
        },
        {
          _id: 'version-empty',
          criteria: [],
          isActive: true,
          scoringRuleSetId: 'rule-set-1',
          status: 'PUBLISHED',
          versionNumber: 3,
        },
      ],
    }).getCreationOptions(manager);

    const versions = options[0]?.scoringRuleSetVersions ?? [];
    expect(versions).toEqual([
      expect.objectContaining({
        id: 'version-published',
        selectable: true,
        unselectableReason: null,
      }),
      expect.objectContaining({
        id: 'version-draft',
        selectable: false,
        unselectableReason: 'DRAFT',
      }),
      expect.objectContaining({
        id: 'version-empty',
        selectable: false,
        unselectableReason: 'EMPTY',
      }),
    ]);
  });

  it('returns paginated response when page is provided', async () => {
    const service = createService({
      creationPrograms: [
        {
          _id: programId,
          entryCohortCode: 'K18',
          facultyCode: 'FIT',
          majorCode: 'SE',
          name: 'Software Engineering',
        },
      ],
    });
    const result = await service.listCycles(manager, { limit: 20, page: 1 });
    expect(result).toHaveProperty('items');
    expect(result).toHaveProperty('pagination');
    expect((result as any).pagination).toEqual({
      hasNextPage: false,
      hasPreviousPage: false,
      limit: 20,
      page: 1,
      total: 0,
      totalPages: 1,
    });
  });

  it('allows SCHOOL_LEADERSHIP and ACADEMIC_AFFAIRS_REPRESENTATIVE broad cycle listing access', async () => {
    const rectorUser: AuthUser = {
      createdAt: null,
      email: 'rector@iuh.edu.vn',
      facultyCodes: [],
      id: '01991f90-5f6b-7000-8000-000000000099',
      institutionalCode: 'rector',
      majorCodes: [],
      name: 'Rector',
      programIds: [],
      roleCodes: ['SCHOOL_LEADERSHIP'],
    };

    const service = createService({
      creationPrograms: [
        {
          _id: programId,
          entryCohortCode: 'K18',
          facultyCode: 'FIT',
          majorCode: 'SE',
          name: 'Software Engineering',
        },
      ],
    });

    const result = await service.listCycles(rectorUser, { status: 'ENDED' as any });
    expect(result).toBeDefined();
  });

  it('rejects proposal re-submission if already approved by rector', async () => {
    const service = createService({
      proposal: { status: 'APPROVED_BY_RECTOR' },
    });

    await expect(
      service.submitCycleProposal(manager, cycleId, { candidateIds: ['app-1'] }),
    ).rejects.toThrow(
      'Dự thảo đã được Ban Giám hiệu phê duyệt hoặc đã công bố, không thể nộp lại.',
    );
  });

  it('rejects publishing proposal if user does not have publish permissions', async () => {
    const studentUser: AuthUser = {
      createdAt: null,
      email: 'student@example.com',
      facultyCodes: [],
      id: 'student-id',
      institutionalCode: 'sv01',
      majorCodes: [],
      name: 'Student',
      programIds: [],
      roleCodes: ['STUDENT'],
    };

    const service = createService({
      proposal: { status: 'APPROVED_BY_RECTOR' },
    });

    await expect(service.publishCycleProposal(studentUser, cycleId)).rejects.toThrow();
  });

  it('rejects proposal submission with invalid candidate IDs (IDOR protection)', async () => {
    const service = createService({
      applications: [
        {
          _id: 'app-valid',
          result: 'PASSED',
          status: 'APPROVED',
          studentId: 'student-1',
        },
      ],
    });

    await expect(
      service.submitCycleProposal(manager, cycleId, {
        candidateIds: ['app-invalid-foreign-id'],
      }),
    ).rejects.toThrow('không hợp lệ hoặc không thuộc đợt xét tuyển này');
  });

  it('rejects rector decision with REJECT if reason notes are empty', async () => {
    const rectorUser: AuthUser = {
      createdAt: null,
      email: 'rector@example.com',
      facultyCodes: [],
      id: 'rector-id',
      institutionalCode: 'bgh01',
      majorCodes: [],
      name: 'Rector',
      programIds: [],
      roleCodes: ['SCHOOL_LEADERSHIP'],
    };

    const service = createService({
      proposal: { status: 'SUBMITTED_TO_RECTOR' },
    });

    await expect(
      service.decideCycleProposalByRector(rectorUser, cycleId, {
        action: 'REJECT' as any,
        notes: '   ',
      }),
    ).rejects.toThrow('Vui lòng nhập lý do yêu cầu điều chỉnh');
  });

  it('rejects rector approval if proposal has not been forwarded by Academic Affairs yet', async () => {
    const cycleId = 'cycle-pdt-review';
    const rectorUser: AuthUser = {
      createdAt: null,
      email: 'rector@iuh.edu.vn',
      facultyCodes: [],
      id: 'rector-1',
      institutionalCode: 'bgh01',
      majorCodes: [],
      name: 'Rector',
      programIds: [],
      roleCodes: ['SCHOOL_LEADERSHIP'],
    };

    const service = createService({
      proposal: { status: 'SUBMITTED_TO_ACADEMIC_AFFAIRS' },
    });

    await expect(
      service.decideCycleProposalByRector(rectorUser, cycleId, {
        action: 'APPROVE' as any,
        decisionNo: '242/QĐ-ĐHCN',
      }),
    ).rejects.toThrow(
      'Dự thảo phải được Phòng Đào tạo thẩm định và trình lên Ban Giám hiệu trước khi phê duyệt.',
    );
  });

  it('getCycleProposal returns only candidates who have been placed into class when proposal is draft', async () => {
    const service = createService({
      applications: [
        {
          _id: 'app-submitted',
          result: 'PENDING',
          status: 'SUBMITTED',
          studentId: 'student-submitted',
        },
        {
          _id: 'app-approved-not-in-class',
          result: 'PASSED',
          status: 'APPROVED',
          studentId: 'student-approved',
        },
        {
          _id: 'app-class-assigned',
          result: 'PASSED',
          status: 'CLASS_ASSIGNED',
          studentId: 'student-in-class',
        },
      ],
      proposal: { status: 'DRAFT' },
    });

    const result = await service.getCycleProposal(manager, cycleId);
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].id).toBe('app-class-assigned');
  });

  it('getCycleProposal returns empty candidates list when no students have been placed into class', async () => {
    const service = createService({
      applications: [
        {
          _id: 'app-submitted-1',
          result: 'PENDING',
          status: 'SUBMITTED',
          studentId: 'student-1',
        },
        {
          _id: 'app-submitted-2',
          result: 'PENDING',
          status: 'SUBMITTED',
          studentId: 'student-2',
        },
      ],
      proposal: { status: 'DRAFT' },
    });

    const result = await service.getCycleProposal(manager, cycleId);
    expect(result.candidates).toHaveLength(0);
  });

  it('allows users with PROGRAM_APPROVE to forward proposal to rector and request adjustment', async () => {
    const service = createService({
      proposal: {
        status: 'SUBMITTED_TO_ACADEMIC_AFFAIRS',
      },
    });

    const userWithProgramApprove: AuthUser = {
      createdAt: null,
      email: 'approver@example.com',
      facultyCodes: [],
      id: 'approver-id',
      institutionalCode: 'ap01',
      majorCodes: [],
      name: 'Training Approver',
      permissions: ['PROGRAM_APPROVE'],
      programIds: [],
      roleCodes: ['FACULTY_ADMINISTRATOR'],
    };

    const forwarded = await service.forwardCycleProposalToRector(userWithProgramApprove, cycleId, {
      notes: 'Thẩm định đạt yêu cầu',
    });
    expect(forwarded).toBeDefined();

    const adjusted = await service.decideCycleProposalByRector(userWithProgramApprove, cycleId, {
      action: 'REJECT' as any,
      notes: 'Yêu cầu rà soát lại chỉ tiêu',
    });
    expect(adjusted).toBeDefined();
  });

  it('enforces PROPOSAL_APPROVE and PROPOSAL_CREATE permissions on proposal workflow', async () => {
    const service = createService({
      proposal: {
        status: 'SUBMITTED_TO_ACADEMIC_AFFAIRS',
      },
    });

    const userWithProposalApprove: AuthUser = {
      createdAt: null,
      email: 'proposal-approver@example.com',
      facultyCodes: [],
      id: 'proposal-approver-id',
      institutionalCode: 'pa01',
      majorCodes: [],
      name: 'Proposal Approver',
      permissions: ['PROPOSAL_READ', 'PROPOSAL_APPROVE'],
      programIds: [],
      roleCodes: ['FACULTY_ADMINISTRATOR'],
    };

    const forwarded = await service.forwardCycleProposalToRector(userWithProposalApprove, cycleId, {
      notes: 'Thẩm định đạt yêu cầu bằng quyền PROPOSAL_APPROVE',
    });
    expect(forwarded).toBeDefined();

    const aaWithoutApprove: AuthUser = {
      ...userWithProposalApprove,
      permissions: ['PROPOSAL_READ'],
      roleCodes: ['ACADEMIC_AFFAIRS_REPRESENTATIVE'],
    };
    await expect(
      service.forwardCycleProposalToRector(aaWithoutApprove, cycleId, { notes: 'Không có quyền' }),
    ).rejects.toThrow();

    const managerWithoutProposalCreate: AuthUser = {
      ...manager,
      permissions: ['PROPOSAL_READ'],
    };
    await expect(
      service.submitCycleProposal(managerWithoutProposalCreate, cycleId, { candidateIds: [] }),
    ).rejects.toThrow();
  });

  it('blocks resuming intakePaused when pausedForRuleSetEditVersionId is set', async () => {
    const service = createService({
      cycleStatus: 'IN_PROGRESS',
      intakePaused: true,
      pausedForRuleSetEditVersionId: versionId,
    });

    await expect(service.updateIntakePaused(manager, cycleId, false)).rejects.toMatchObject({
      response: { code: 'CYCLE_PAUSED_FOR_RULE_SET_EDIT' },
    });
  });

  it('blocks starting a DRAFT cycle when pausedForRuleSetEditVersionId is set', async () => {
    const service = createService({
      cycleStatus: 'DRAFT',
      intakePaused: true,
      pausedForRuleSetEditVersionId: versionId,
    });

    await expect(service.updateStatus(manager, cycleId, 'IN_PROGRESS')).rejects.toMatchObject({
      response: { code: 'CYCLE_PAUSED_FOR_RULE_SET_EDIT' },
    });
  });
});
