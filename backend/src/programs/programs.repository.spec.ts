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
