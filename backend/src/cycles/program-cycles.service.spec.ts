import { BadRequestException, ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { ProgramCyclesService } from './program-cycles.service';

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
const cycleId = '01991f90-5f6b-7000-8000-000000000003';

function query(result: unknown) {
  return {
    exec: jest.fn().mockResolvedValue(result),
    lean: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    session: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
  };
}

function session() {
  return {
    endSession: jest.fn(),
    withTransaction: async (callback: () => Promise<void>) => callback(),
  };
}

function createService(options?: {
  applications?: Array<{
    _id: string;
    paperFormFileId?: string | null;
    rank?: number | null;
    result: string;
    status?: string;
    studentId: string;
    submittedAt?: Date | null;
  }>;
  cycleStatus?: string;
  enrollmentCount?: number;
  enrollmentsService?: { applyPublishedOutcome: jest.Mock; assertAdmissionCapacity?: jest.Mock };
  progressionCount?: number;
  versionStatus?: string;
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
    quota: null,
    reviewEndAt: new Date('2026-10-20T00:00:00.000Z'),
    reviewStartAt: new Date('2026-10-01T00:00:00.000Z'),
    roundNumber: 2,
    scoringRuleSetVersionId: versionId,
    status: options?.cycleStatus ?? 'DRAFT',
    type: 'ADMISSION',
    toObject: () => cycle,
  };
  const cycleModel = {
    create: jest.fn().mockResolvedValue([cycle]),
    findById: jest.fn().mockReturnValue(query(cycle)),
    findByIdAndDelete: jest.fn().mockResolvedValue(cycle),
    findByIdAndUpdate: jest.fn().mockImplementation((_id, update) =>
      Promise.resolve({
        ...cycle,
        closedAt: update.$set.closedAt,
        publishedAt: update.$set.publishedAt,
        status: update.$set.status,
      }),
    ),
    findOne: jest.fn().mockReturnValue(query({ roundNumber: 1 })),
  };
  const programModel = {
    findById: jest
      .fn()
      .mockReturnValue(
        query({ _id: programId, currentVersionId: versionId, majorCode: 'SE', status: 'ACTIVE' }),
      ),
  };
  const applicationModel = {
    countDocuments: jest.fn().mockReturnValue(query(1)),
    deleteMany: jest.fn().mockResolvedValue({}),
    find: jest
      .fn()
      .mockImplementation((filter) =>
        query(
          filter.status?.$ne === undefined
            ? (options?.applications ?? [])
            : (options?.applications ?? []).filter(
                (application) => application.status !== filter.status.$ne,
              ),
        ),
      ),
    updateMany: jest.fn().mockResolvedValue({}),
  };
  const applicationAchievementModel = { deleteMany: jest.fn().mockResolvedValue({}) };
  const auditModel = { create: jest.fn().mockResolvedValue([]) };
  const achievementsService = { removeUnreferencedFiles: jest.fn().mockResolvedValue(undefined) };
  const service = new ProgramCyclesService(
    { startSession: jest.fn().mockResolvedValue(session()) } as never,
    cycleModel as never,
    applicationModel as never,
    applicationAchievementModel as never,
    {} as never,
    {} as never,
    {} as never,
    programModel as never,
    { exists: jest.fn().mockReturnValue(query({ _id: 'linked-version' })) } as never,
    {
      findById: jest.fn().mockReturnValue(query({ status: options?.versionStatus ?? 'PUBLISHED' })),
    } as never,
    { countDocuments: jest.fn().mockResolvedValue(1) } as never,
    {} as never,
    auditModel as never,
    { buildScopeFilter: jest.fn() } as never,
    achievementsService as never,
    options?.enrollmentsService as never,
    { countDocuments: jest.fn().mockReturnValue(query(options?.enrollmentCount ?? 0)) } as never,
    { countDocuments: jest.fn().mockReturnValue(query(options?.progressionCount ?? 0)) } as never,
  );
  return Object.assign(service, {
    testModels: {
      applicationAchievementModel,
      applicationModel,
      achievementsService,
      cycle,
      cycleModel,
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
          status: 'SUBMITTED',
          studentId: 'student-submitted',
        },
      ],
    });

    await expect(service.listApplications(manager, cycleId)).resolves.toEqual([
      expect.objectContaining({ id: 'submitted-application', status: 'SUBMITTED' }),
    ]);
    expect(service.testModels.applicationModel.find).toHaveBeenCalledWith({
      evaluationCycleId: cycleId,
      status: { $ne: 'DRAFT' },
    });
  });

  it('assigns the next round number within a program, academic year, and type', async () => {
    const result = await createService().createCycle(manager, {
      academicYear: '2026-2027',
      applicationEndAt: '2026-10-01T00:00:00.000Z',
      applicationStartAt: '2026-09-01T00:00:00.000Z',
      eligibleUniversityYear: 2,
      name: 'Đợt 2',
      programId,
      reviewEndAt: '2026-10-20T00:00:00.000Z',
      reviewStartAt: '2026-10-01T00:00:00.000Z',
      scoringRuleSetVersionId: versionId,
    });

    expect(result.roundNumber).toBe(2);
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

  it('deletes a closed cycle with its applications and snapshots', async () => {
    const service = createService({
      applications: [
        {
          _id: '01991f90-5f6b-7000-8000-000000000005',
          paperFormFileId: '01991f90-5f6b-7000-8000-000000000008',
          result: 'PENDING',
          studentId: 'student-1',
        },
      ],
      cycleStatus: 'CLOSED',
    });

    await expect(service.deleteCycle(manager, cycleId)).resolves.toBeNull();
    expect(service.testModels.applicationAchievementModel.deleteMany).toHaveBeenCalledWith(
      { applicationId: { $in: ['01991f90-5f6b-7000-8000-000000000005'] } },
      expect.objectContaining({ session: expect.anything() }),
    );
    expect(service.testModels.applicationModel.deleteMany).toHaveBeenCalledWith(
      { evaluationCycleId: cycleId },
      expect.objectContaining({ session: expect.anything() }),
    );
    expect(service.testModels.achievementsService.removeUnreferencedFiles).toHaveBeenCalledWith([
      '01991f90-5f6b-7000-8000-000000000008',
    ]);
  });

  it('rejects a coordinator deleting an assigned cycle', async () => {
    await expect(
      createService({ cycleStatus: 'CLOSED' }).deleteCycle(
        { ...manager, programIds: [programId], roleCodes: ['KSTN_PROGRAM_COORDINATOR'] },
        cycleId,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires a reason when a system administrator deletes a cycle', async () => {
    const service = createService({ cycleStatus: 'CLOSED' });
    const deleteCycle = service.deleteCycle.bind(service) as unknown as (
      user: AuthUser,
      id: string,
      adminReason?: string,
    ) => Promise<null>;

    await expect(
      deleteCycle({ ...manager, majorCodes: [], roleCodes: ['SYSTEM_ADMINISTRATOR'] }, cycleId),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks deleting a closed cycle with enrollment history', async () => {
    await expect(
      createService({ cycleStatus: 'CLOSED', enrollmentCount: 1 }).deleteCycle(manager, cycleId),
    ).rejects.toMatchObject({
      response: { code: 'CYCLE_DELETE_BLOCKED', enrollmentCount: 1 },
    });
  });

  it('blocks deletion when the cycle is reopened before the transaction starts', async () => {
    const service = createService({ cycleStatus: 'CLOSED' });
    service.testModels.cycleModel.findById
      .mockReturnValueOnce(query(service.testModels.cycle))
      .mockReturnValueOnce(query({ ...service.testModels.cycle, status: 'OPEN' }));

    await expect(service.deleteCycle(manager, cycleId)).rejects.toMatchObject({
      response: { code: 'CYCLE_DELETE_BLOCKED', status: 'OPEN' },
    });
  });

  it('creates an enrollment when admission results are published', async () => {
    const enrollmentsService = { applyPublishedOutcome: jest.fn().mockResolvedValue({}) };
    await createService({
      applications: [
        {
          _id: '01991f90-5f6b-7000-8000-000000000005',
          result: 'ADMITTED',
          studentId: '01991f90-5f6b-7000-8000-000000000005',
        },
      ],
      cycleStatus: 'RESULT_READY',
      enrollmentsService,
    }).updateStatus(manager, cycleId, 'PUBLISHED');

    expect(enrollmentsService.applyPublishedOutcome).toHaveBeenCalledWith(
      expect.objectContaining({
        programId,
        result: 'ADMITTED',
        type: 'ADMISSION',
      }),
      expect.anything(),
    );
  });

  it('finalizes unresolved applications and verifies admission capacity before locking results', async () => {
    const enrollmentsService = {
      applyPublishedOutcome: jest.fn().mockResolvedValue({}),
      assertAdmissionCapacity: jest.fn().mockResolvedValue({}),
    };
    const service = createService({
      applications: [
        {
          _id: 'application-pending',
          result: 'PENDING',
          status: 'SUBMITTED',
          studentId: 'student-pending',
        },
        {
          _id: 'application-admitted',
          result: 'ADMITTED',
          status: 'APPROVED',
          studentId: 'student-admitted',
        },
      ],
      cycleStatus: 'UNDER_REVIEW',
      enrollmentsService,
    });

    await service.updateStatus(manager, cycleId, 'RESULT_READY');

    expect(service.testModels.applicationModel.updateMany).toHaveBeenCalledWith(
      {
        evaluationCycleId: cycleId,
        status: { $in: ['SUBMITTED', 'RESUBMITTED', 'NEEDS_SUPPLEMENT'] },
      },
      { $set: { result: 'NOT_ADMITTED', status: 'REJECTED' } },
      expect.objectContaining({ session: expect.anything() }),
    );
    expect(enrollmentsService.assertAdmissionCapacity).toHaveBeenCalledWith(
      programId,
      1,
      expect.anything(),
    );
  });

  it('publishes admitted students in rank order, then submission order', async () => {
    const enrollmentsService = { applyPublishedOutcome: jest.fn().mockResolvedValue({}) };
    await createService({
      applications: [
        {
          _id: 'application-late',
          rank: 1,
          result: 'ADMITTED',
          studentId: 'student-late',
          submittedAt: new Date('2026-09-02T00:00:00.000Z'),
        },
        {
          _id: 'application-unranked',
          rank: null,
          result: 'ADMITTED',
          studentId: 'student-unranked',
          submittedAt: new Date('2026-09-01T00:00:00.000Z'),
        },
        {
          _id: 'application-early',
          rank: 1,
          result: 'ADMITTED',
          studentId: 'student-early',
          submittedAt: new Date('2026-09-01T00:00:00.000Z'),
        },
      ],
      cycleStatus: 'RESULT_READY',
      enrollmentsService,
    }).updateStatus(manager, cycleId, 'PUBLISHED');

    expect(
      enrollmentsService.applyPublishedOutcome.mock.calls.map(([input]) => input.studentId),
    ).toEqual(['student-early', 'student-late', 'student-unranked']);
  });
});
