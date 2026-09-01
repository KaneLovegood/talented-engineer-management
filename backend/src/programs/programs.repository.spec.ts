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

describe('ProgramsRepository deletion', () => {
  it('removes the deleted Program UUID from user assignments in the same transaction', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const session = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
    };
    const authUserModel = { updateMany: jest.fn().mockResolvedValue(undefined) };
    const programModel = { findByIdAndDelete: jest.fn().mockResolvedValue(undefined) };
    const programVersionModel = { deleteMany: jest.fn().mockResolvedValue(undefined) };
    const repository = new ProgramsRepository(
      { startSession: jest.fn().mockResolvedValue(session) } as never,
      {} as never,
      {} as never,
      {} as never,
      authUserModel as never,
      programModel as never,
      programVersionModel as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await repository.deleteProgram(programId);

    expect(authUserModel.updateMany).toHaveBeenCalledWith(
      { programIds: programId },
      { $pull: { programIds: programId } },
      { session },
    );
    expect(programVersionModel.deleteMany).toHaveBeenCalledWith({ programId }, { session });
    expect(programModel.findByIdAndDelete).toHaveBeenCalledWith(programId, { session });
    expect(session.endSession).toHaveBeenCalled();
  });
});

describe('ProgramsRepository createProgram', () => {
  it('creates the generated classes and records their codes in the Program transaction audit', async () => {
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
    const Repository = ProgramsRepository as unknown as new (...args: unknown[]) => ProgramsRepository;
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
        { code: 'DHKTPM18AKSTN', name: 'Lớp DHKTPM18AKSTN' },
        { code: 'DHKTPM18BKSTN', name: 'Lớp DHKTPM18BKSTN' },
      ],
      majorCode: 'KTPM',
      name: 'KSTN Kỹ thuật phần mềm K18',
      scoringRuleSetVersionIds: ['rule-version-1'],
      studentsPerClass: 20,
      totalKstnYears: 3,
    });

    expect(classModel.create).toHaveBeenCalledWith(
      [
        { code: 'DHKTPM18AKSTN', name: 'Lớp DHKTPM18AKSTN', programId: 'program-1' },
        { code: 'DHKTPM18BKSTN', name: 'Lớp DHKTPM18BKSTN', programId: 'program-1' },
      ],
      { session },
    );
    expect(auditModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          afterState: expect.objectContaining({
            initialClassCodes: ['DHKTPM18AKSTN', 'DHKTPM18BKSTN'],
          }),
        }),
      ],
      { session },
    );
  });
});
