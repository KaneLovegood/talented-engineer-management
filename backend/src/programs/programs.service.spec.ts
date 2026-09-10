import { ConflictException, ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import type { CreateProgramDto } from './dto/create-program.dto';
import type { ProgramsRepository } from './programs.repository';
import { ProgramsService } from './programs.service';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn() }),
  },
}));

const majorHead: AuthUser = {
  createdAt: null,
  email: 'major-head@iuh.edu.vn',
  facultyCodes: ['FIT'],
  id: 'major-head-1',
  institutionalCode: 'major-head-1',
  majorCodes: ['SE'],
  name: 'Major Head',
  programIds: [],
  roleCodes: ['MAJOR_HEAD'],
};

describe('ProgramsService createProgram', () => {
  it('persists the class codes supplied by the user', async () => {
    const repository = {
      createProgram: jest.fn().mockResolvedValue({
        program: {
          _id: '01991f90-5f6b-7000-8000-000000000001',
          code: 'KSTN_KTPM_K18',
          entryCohortCode: 'K18',
          entryYear: 2022,
          name: 'KSTN Kỹ thuật phần mềm K18',
          status: 'DRAFT',
        },
        version: {
          _id: '01991f90-5f6b-7000-8000-000000000002',
          versionCode: '1.0',
        },
      }),
      findActiveMajorInScope: jest.fn().mockResolvedValue({
        code: 'KTPM',
        facultyCode: 'FIT',
        name: 'Kỹ thuật phần mềm',
      }),
    };
    const service = new ProgramsService(repository as unknown as ProgramsRepository, {} as never);

    await service.createProgram(
      {
        classes: [{ code: 'KTPM18NHOM1' }, { code: 'KTPM18NHOM2' }],
        code: 'KSTN_KTPM_K18',
        entryCohortCode: 'K18',
        majorCode: 'KTPM',
        name: 'KSTN Kỹ thuật phần mềm K18',
        studentsPerClass: 20,
      } as unknown as CreateProgramDto,
      majorHead,
    );

    expect(repository.createProgram).toHaveBeenCalledWith(
      expect.objectContaining({
        initialClasses: [
          { code: 'KTPM18NHOM1', name: 'Lớp KTPM18NHOM1' },
          { code: 'KTPM18NHOM2', name: 'Lớp KTPM18NHOM2' },
        ],
        studentsPerClass: 20,
      }),
    );
  });

  it('persists a normalized Entry Cohort Code and its derived entry year', async () => {
    const repository = {
      createProgram: jest.fn().mockResolvedValue({
        program: {
          _id: '01991f90-5f6b-7000-8000-000000000001',
          code: 'SE_K18',
          entryCohortCode: 'K18',
          entryYear: 2022,
          name: 'KSTN Software Engineering K18',
          status: 'DRAFT',
        },
        version: {
          _id: '01991f90-5f6b-7000-8000-000000000002',
          versionCode: '1.0',
        },
      }),
      findActiveMajorInScope: jest
        .fn()
        .mockResolvedValue({ code: 'SE', facultyCode: 'FIT', name: 'Software Engineering' }),
    };
    const service = new ProgramsService(repository as unknown as ProgramsRepository, {} as never);
    const input = {
      classes: [{ code: 'SE18A' }],
      code: 'SE_K18',
      entryCohortCode: 'k18',
      majorCode: 'SE',
      name: 'KSTN Software Engineering K18',
      studentsPerClass: 20,
    } as unknown as CreateProgramDto;

    const result = await service.createProgram(input, majorHead);

    expect(repository.createProgram).toHaveBeenCalledWith(
      expect.objectContaining({ entryCohortCode: 'K18', entryYear: 2022 }),
    );
    expect(result).toEqual(expect.objectContaining({ entryCohortCode: 'K18', entryYear: 2022 }));
  });

  it('returns conflict when the Major and Entry Cohort Code pair already exists', async () => {
    const repository = {
      createProgram: jest.fn().mockRejectedValue({
        code: 11000,
        keyPattern: { entryCohortCode: 1, majorCode: 1 },
      }),
      findActiveMajorInScope: jest
        .fn()
        .mockResolvedValue({ code: 'SE', facultyCode: 'FIT', name: 'Software Engineering' }),
    };
    const service = new ProgramsService(repository as unknown as ProgramsRepository, {} as never);
    const input = {
      classes: [{ code: 'SE18A' }],
      code: 'SE_K18',
      entryCohortCode: 'K18',
      majorCode: 'SE',
      name: 'KSTN Software Engineering K18',
      studentsPerClass: 20,
    } as CreateProgramDto;

    try {
      await service.createProgram(input, majorHead);
      throw new Error('Expected duplicate Program identity to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getStatus()).toBe(409);
      expect((error as ConflictException).message).toBe(
        'Chương trình của ngành và khóa tuyển sinh này đã tồn tại.',
      );
    }
  });
});

describe('ProgramsService coordinator scope', () => {
  it('filters Programs by canonical Program UUIDs', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const repository = {
      findPrograms: jest.fn().mockResolvedValue([]),
    };
    const service = new ProgramsService(repository as unknown as ProgramsRepository, {} as never);

    await service.listPrograms({
      ...majorHead,
      majorCodes: [],
      programIds: [programId],
      roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    });

    expect(repository.findPrograms).toHaveBeenCalledWith({ _id: { $in: [programId] } });
  });
});

describe('ProgramsService incrementTalentedEngineerYear', () => {
  it('allows an assigned coordinator to increment the Program year', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const repository = {
      findProgramById: jest.fn().mockResolvedValue({ _id: programId, majorCode: 'SE' }),
      incrementTalentedEngineerYear: jest
        .fn()
        .mockResolvedValue({ _id: programId, talentedEngineerYear: 2 }),
    };
    const service = new ProgramsService(repository as unknown as ProgramsRepository, {} as never);
    const coordinator: AuthUser = {
      ...majorHead,
      majorCodes: [],
      programIds: [programId],
      roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    };

    await expect(service.incrementTalentedEngineerYear(programId, coordinator)).resolves.toEqual({
      id: programId,
      talentedEngineerYear: 2,
    });
    expect(repository.incrementTalentedEngineerYear).toHaveBeenCalledWith(programId, coordinator);
  });
});

describe('ProgramsService deletion', () => {
  it('delegates a Program with closed cycles to the transactional deletion flow', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const repository = {
      deleteProgram: jest.fn().mockResolvedValue(['paper-file-1']),
      findProgramById: jest.fn().mockResolvedValue({ _id: programId, majorCode: 'SE' }),
    };
    const achievementsService = { removeUnreferencedFiles: jest.fn().mockResolvedValue(undefined) };
    const Service = ProgramsService as unknown as new (...args: unknown[]) => ProgramsService;
    const service = new Service(repository, achievementsService);

    await expect(service.deleteProgram(programId, majorHead)).resolves.toEqual({
      message: 'Đã xóa chương trình thành công.',
    });
    expect(repository.deleteProgram).toHaveBeenCalledWith(programId, majorHead, undefined);
    expect(achievementsService.removeUnreferencedFiles).toHaveBeenCalledWith(['paper-file-1']);
  });

  it('requires a reason when a system administrator deletes a Program', async () => {
    const repository = {
      deleteProgram: jest.fn().mockResolvedValue([]),
      findProgramById: jest.fn().mockResolvedValue({ _id: 'program-1', majorCode: 'SE' }),
    };
    const Service = ProgramsService as unknown as new (...args: unknown[]) => ProgramsService;
    const service = new Service(repository, {
      removeUnreferencedFiles: jest.fn().mockResolvedValue(undefined),
    });

    await expect(
      service.deleteProgram('program-1', {
        ...majorHead,
        majorCodes: [],
        roleCodes: ['SYSTEM_ADMINISTRATOR'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
