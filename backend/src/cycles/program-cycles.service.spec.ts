import { BadRequestException } from '@nestjs/common';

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
  applicationCount?: number;
  applications?: Array<{
    _id: string;
    rank?: number | null;
    result: string;
    studentId: string;
    submittedAt?: Date | null;
  }>;
  cycleStatus?: string;
  enrollmentsService?: { applyPublishedOutcome: jest.Mock };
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
    findById: jest.fn().mockReturnValue(
      query({ _id: programId, currentVersionId: versionId, majorCode: 'SE', status: 'ACTIVE' }),
    ),
  };
  return new ProgramCyclesService(
    { startSession: jest.fn().mockResolvedValue(session()) } as never,
    cycleModel as never,
    {
      countDocuments: jest.fn().mockResolvedValue(options?.applicationCount ?? 0),
      find: jest.fn().mockReturnValue(query(options?.applications ?? [])),
      updateMany: jest.fn().mockResolvedValue({}),
    } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    programModel as never,
    { exists: jest.fn().mockReturnValue(query({ _id: 'linked-version' })) } as never,
    { findById: jest.fn().mockReturnValue(query({ status: options?.versionStatus ?? 'PUBLISHED' })) } as never,
    { countDocuments: jest.fn().mockResolvedValue(1) } as never,
    {} as never,
    { create: jest.fn().mockResolvedValue([]) } as never,
    { buildScopeFilter: jest.fn() } as never,
    {} as never,
    options?.enrollmentsService as never,
  );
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

  it('blocks deleting a draft cycle with applications', async () => {
    await expect(createService({ applicationCount: 1 }).deleteCycle(manager, cycleId)).rejects.toMatchObject({
      response: { blockers: 1, code: 'CYCLE_DELETE_BLOCKED' },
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

    expect(enrollmentsService.applyPublishedOutcome.mock.calls.map(([input]) => input.studentId)).toEqual([
      'student-early',
      'student-late',
      'student-unranked',
    ]);
  });
});
