import { ProgramsRepository } from './programs.repository';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn() }),
  },
}));

function query(result: unknown) {
  return {
    exec: jest.fn().mockResolvedValue(result),
    lean: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    session: jest.fn().mockReturnThis(),
  };
}

describe('ProgramsRepository deletion', () => {
  it('cascades deletable cycles, applications, and empty classes in the Program transaction', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const cycleId = '01991f90-5f6b-7000-8000-000000000002';
    const applicationId = '01991f90-5f6b-7000-8000-000000000003';
    const session = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
    };
    const authUserModel = { updateMany: jest.fn().mockResolvedValue(undefined) };
    const auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    const programModel = { findByIdAndDelete: jest.fn().mockResolvedValue(undefined) };
    const programVersionModel = { deleteMany: jest.fn().mockResolvedValue(undefined) };
    const cycleModel = {
      deleteMany: jest.fn().mockResolvedValue(undefined),
      find: jest.fn().mockReturnValue(query([{ _id: cycleId, status: 'CLOSED' }])),
    };
    const applicationModel = {
      deleteMany: jest.fn().mockResolvedValue(undefined),
      find: jest.fn().mockReturnValue(query([{ _id: applicationId, paperFormFileId: null }])),
    };
    const classModel = { deleteMany: jest.fn().mockResolvedValue(undefined) };
    const applicationAchievementModel = { deleteMany: jest.fn().mockResolvedValue(undefined) };
    const enrollmentModel = {
      countDocuments: jest.fn().mockReturnValue(query(0)),
      deleteMany: jest.fn().mockResolvedValue(undefined),
      find: jest.fn().mockReturnValue({ distinct: jest.fn().mockReturnValue(query([])) }),
    };
    const progressionHistoryModel = { deleteMany: jest.fn().mockResolvedValue(undefined) };
    const repository = new ProgramsRepository(
      { startSession: jest.fn().mockResolvedValue(session) } as never,
      {} as never,
      {} as never,
      auditModel as never,
      authUserModel as never,
      programModel as never,
      programVersionModel as never,
      cycleModel as never,
      applicationModel as never,
      classModel as never,
      applicationAchievementModel as never,
      enrollmentModel as never,
      progressionHistoryModel as never,
    );

    await repository.deleteProgram(programId, {
      id: 'major-head-1',
      roleCodes: ['MAJOR_HEAD'],
    } as never);

    expect(authUserModel.updateMany).toHaveBeenCalledWith(
      { programIds: programId },
      { $pull: { programIds: programId } },
      { session },
    );
    expect(programVersionModel.deleteMany).toHaveBeenCalledWith({ programId }, { session });
    expect(applicationAchievementModel.deleteMany).toHaveBeenCalledWith(
      { applicationId: { $in: [applicationId] } },
      { session },
    );
    expect(applicationModel.deleteMany).toHaveBeenCalledWith(
      { evaluationCycleId: { $in: [cycleId] } },
      { session },
    );
    expect(cycleModel.deleteMany).toHaveBeenCalledWith({ _id: { $in: [cycleId] } }, { session });
    expect(classModel.deleteMany).toHaveBeenCalledWith({ programId }, { session });
    expect(programModel.findByIdAndDelete).toHaveBeenCalledWith(programId, { session });
    expect(auditModel.create).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'DELETE',
          entityId: cycleId,
          entityType: 'PROGRAM_CYCLE',
        }),
        expect.objectContaining({
          action: 'DELETE_PROGRAM',
          entityId: programId,
          entityType: 'PROGRAM',
        }),
      ]),
      { ordered: true, session },
    );
    expect(session.endSession).toHaveBeenCalled();
  });

  it('deletes a Program with an in-progress cycle without deleting scoring', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const session = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
    };
    const programModel = { findByIdAndDelete: jest.fn().mockResolvedValue(undefined) };
    const cycleModel = {
      deleteMany: jest.fn().mockResolvedValue(undefined),
      find: jest.fn().mockReturnValue(query([{ _id: 'cycle-1', status: 'IN_PROGRESS' }])),
    };
    const Repository = ProgramsRepository as unknown as new (
      ...args: unknown[]
    ) => ProgramsRepository;
    const repository = new Repository(
      { startSession: jest.fn().mockResolvedValue(session) },
      {},
      {},
      { create: jest.fn().mockResolvedValue(undefined) },
      { updateMany: jest.fn().mockResolvedValue(undefined) },
      programModel,
      { deleteMany: jest.fn().mockResolvedValue(undefined) },
      cycleModel,
      {
        deleteMany: jest.fn().mockResolvedValue(undefined),
        find: jest.fn().mockReturnValue(query([])),
      },
      { deleteMany: jest.fn().mockResolvedValue(undefined) },
      { deleteMany: jest.fn().mockResolvedValue(undefined) },
      {
        find: jest.fn().mockReturnValue({ distinct: jest.fn().mockReturnValue(query([])) }),
        deleteMany: jest.fn(),
      },
      { deleteMany: jest.fn() },
    );

    await repository.deleteProgram(programId, {
      id: 'major-head-1',
      roleCodes: ['MAJOR_HEAD'],
    } as never);
    expect(programModel.findByIdAndDelete).toHaveBeenCalled();
  });

  it('deletes enrollments with the Program', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const session = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
    };
    const programModel = { findByIdAndDelete: jest.fn().mockResolvedValue(undefined) };
    const Repository = ProgramsRepository as unknown as new (
      ...args: unknown[]
    ) => ProgramsRepository;
    const repository = new Repository(
      { startSession: jest.fn().mockResolvedValue(session) },
      {},
      {},
      { create: jest.fn().mockResolvedValue(undefined) },
      { updateMany: jest.fn().mockResolvedValue(undefined) },
      programModel,
      { deleteMany: jest.fn().mockResolvedValue(undefined) },
      {
        deleteMany: jest.fn().mockResolvedValue(undefined),
        find: jest.fn().mockReturnValue(query([])),
      },
      {
        deleteMany: jest.fn().mockResolvedValue(undefined),
        find: jest.fn().mockReturnValue(query([])),
      },
      { deleteMany: jest.fn().mockResolvedValue(undefined) },
      { deleteMany: jest.fn().mockResolvedValue(undefined) },
      {
        find: jest
          .fn()
          .mockReturnValue({ distinct: jest.fn().mockReturnValue(query(['enrollment-1'])) }),
        deleteMany: jest.fn(),
      },
      { deleteMany: jest.fn() },
    );

    await repository.deleteProgram(programId, {
      id: 'major-head-1',
      roleCodes: ['MAJOR_HEAD'],
    } as never);
    expect(programModel.findByIdAndDelete).toHaveBeenCalled();
  });
});

describe('ProgramsRepository createProgram', () => {
  it('persists distinct class capacities and records them in the Program transaction audit', async () => {
    const session = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
    };
    const program = { _id: 'program-1', save: jest.fn() };
    const version = { _id: 'version-1', versionCode: '1.0' };
    const auditModel = { create: jest.fn().mockResolvedValue([]) };
    const classModel = { create: jest.fn().mockResolvedValue([]) };
    const programModel = { create: jest.fn().mockResolvedValue([program]) };
    const programVersionModel = { create: jest.fn().mockResolvedValue([version]) };
    const Repository = ProgramsRepository as unknown as new (
      ...args: unknown[]
    ) => ProgramsRepository;
    const repository = new Repository(
      { startSession: jest.fn().mockResolvedValue(session) },
      {},
      {},
      auditModel,
      {},
      programModel,
      programVersionModel,
      {},
      {},
      classModel,
    );

    await repository.createProgram({
      actorRole: 'MAJOR_HEAD',
      actorUserId: 'major-head-1',
      code: 'KSTN_KTPM_K18',
      entryCohortCode: 'K18',
      entryYear: 2022,
      facultyCode: 'FIT',
      initialClasses: [
        { capacity: 25, code: 'DHKTPM18AKSTN', name: 'Lớp DHKTPM18AKSTN' },
        { capacity: 32, code: 'DHKTPM18BKSTN', name: 'Lớp DHKTPM18BKSTN' },
      ],
      majorCode: 'KTPM',
      name: 'KSTN Kỹ thuật phần mềm K18',
    });

    expect(classModel.create).toHaveBeenCalledWith(
      [
        {
          capacity: 25,
          code: 'DHKTPM18AKSTN',
          name: 'Lớp DHKTPM18AKSTN',
          programId: 'program-1',
        },
        {
          capacity: 32,
          code: 'DHKTPM18BKSTN',
          name: 'Lớp DHKTPM18BKSTN',
          programId: 'program-1',
        },
      ],
      { ordered: true, session },
    );
    expect(auditModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          afterState: expect.objectContaining({
            initialClasses: [
              { capacity: 25, code: 'DHKTPM18AKSTN' },
              { capacity: 32, code: 'DHKTPM18BKSTN' },
            ],
          }),
        }),
      ],
      { session },
    );
  });
});
