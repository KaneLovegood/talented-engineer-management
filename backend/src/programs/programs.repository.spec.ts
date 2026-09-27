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

describe('ProgramsRepository createProgram', () => {
  it('persists distinct class capacities and records them in the Program transaction audit', async () => {
    const session = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
    };
    const program = { _id: 'program-1', save: jest.fn() };
    const auditModel = { create: jest.fn().mockResolvedValue([]) };
    const classModel = { create: jest.fn().mockResolvedValue([]) };
    const programModel = { create: jest.fn().mockResolvedValue([program]) };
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
