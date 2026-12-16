import { ProgramsRepository } from '../../../src/programs/programs.repository';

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

describe('ProgramsRepository', () => {
  it('embeds initial classes with distinct capacities on the Program document and records audit', async () => {
    const session = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
    };
    const program = { _id: 'program-1', save: jest.fn() };
    const auditModel = { create: jest.fn().mockResolvedValue([]) };
    const programModel = { create: jest.fn().mockResolvedValue([program]) };
    const Repository = ProgramsRepository as unknown as new (
      ...args: unknown[]
    ) => ProgramsRepository;
    const repository = new Repository(
      { startSession: jest.fn().mockResolvedValue(session) },
      {},
      auditModel,
      {},
      programModel,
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

    expect(programModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          classes: [
            expect.objectContaining({
              _id: 'generated-uuid-v7',
              capacity: 25,
              code: 'DHKTPM18AKSTN',
              isAnnounced: false,
              name: 'Lớp DHKTPM18AKSTN',
            }),
            expect.objectContaining({
              _id: 'generated-uuid-v7',
              capacity: 32,
              code: 'DHKTPM18BKSTN',
              isAnnounced: false,
              name: 'Lớp DHKTPM18BKSTN',
            }),
          ],
          code: 'KSTN_KTPM_K18',
        }),
      ],
      { session },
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

  it('resolves active majors and class capacities from embedded faculty/program arrays', async () => {
    const facultyModel = {
      find: jest.fn().mockReturnValue(
        query([
          {
            code: 'FIT',
            majors: [
              { _id: 'm1', code: 'SE', isActive: true, name: 'Kỹ thuật phần mềm' },
              { _id: 'm2', code: 'OLD', isActive: false, name: 'Ngành cũ' },
            ],
          },
        ]),
      ),
      findOne: jest.fn().mockReturnValue(
        query({
          code: 'FIT',
          majors: [{ _id: 'm1', code: 'SE', isActive: true, name: 'Kỹ thuật phần mềm' }],
        }),
      ),
    };
    const programModel = {
      find: jest.fn().mockReturnValue(
        query([
          {
            _id: 'program-1',
            classes: [
              { _id: 'c1', capacity: 25, code: 'A', name: 'A' },
              { _id: 'c2', capacity: 32, code: 'B', name: 'B' },
            ],
          },
        ]),
      ),
    };
    const Repository = ProgramsRepository as unknown as new (
      ...args: unknown[]
    ) => ProgramsRepository;
    const repository = new Repository({}, facultyModel, {}, {}, programModel);

    await expect(repository.findActiveMajors(['FIT'])).resolves.toEqual([
      { _id: 'm1', code: 'SE', facultyCode: 'FIT', isActive: true, name: 'Kỹ thuật phần mềm' },
    ]);
    await expect(
      repository.findActiveMajorInScope('SE', { facultyCodes: ['FIT'], majorCodes: ['SE'] }),
    ).resolves.toEqual({
      _id: 'm1',
      code: 'SE',
      facultyCode: 'FIT',
      isActive: true,
      name: 'Kỹ thuật phần mềm',
    });
    await expect(repository.findClassCapacitiesByProgramIds(['program-1'])).resolves.toEqual([
      { _id: 'program-1', capacities: [25, 32] },
    ]);
  });
});
