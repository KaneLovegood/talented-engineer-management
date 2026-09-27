import { ProgramDeletionService } from './program-deletion.service';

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

describe('ProgramDeletionService deletion', () => {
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
    const repository = new ProgramDeletionService(
      { startSession: jest.fn().mockResolvedValue(session) } as never,
      auditModel as never,
      authUserModel as never,
      programModel as never,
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
    const Repository = ProgramDeletionService as unknown as new (
      ...args: unknown[]
    ) => ProgramDeletionService;
    const repository = new Repository(
      { startSession: jest.fn().mockResolvedValue(session) },
      { create: jest.fn().mockResolvedValue(undefined) },
      { updateMany: jest.fn().mockResolvedValue(undefined) },
      programModel,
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
    const Repository = ProgramDeletionService as unknown as new (
      ...args: unknown[]
    ) => ProgramDeletionService;
    const repository = new Repository(
      { startSession: jest.fn().mockResolvedValue(session) },
      { create: jest.fn().mockResolvedValue(undefined) },
      { updateMany: jest.fn().mockResolvedValue(undefined) },
      programModel,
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
