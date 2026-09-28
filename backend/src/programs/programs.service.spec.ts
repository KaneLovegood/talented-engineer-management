import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import type { AuthUser } from '../auth/auth.types';
import { CreateProgramClassDto, type CreateProgramDto } from './dto/create-program.dto';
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

const systemAdmin: AuthUser = {
  ...majorHead,
  majorCodes: [],
  roleCodes: ['SYSTEM_ADMINISTRATOR'],
};

describe('ProgramsService createProgram', () => {
  it('requires a positive integer capacity for every initial class', async () => {
    await expect(
      validate(plainToInstance(CreateProgramClassDto, { code: 'KTPM18NHOM1' })),
    ).resolves.not.toHaveLength(0);
    await expect(
      validate(plainToInstance(CreateProgramClassDto, { capacity: 0, code: 'KTPM18NHOM1' })),
    ).resolves.not.toHaveLength(0);
    await expect(
      validate(plainToInstance(CreateProgramClassDto, { capacity: 25, code: 'KTPM18NHOM1' })),
    ).resolves.toHaveLength(0);
  });

  it('persists the distinct class capacities supplied by the user', async () => {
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
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await service.createProgram(
      {
        classes: [
          { capacity: 25, code: 'KTPM18NHOM1' },
          { capacity: 32, code: 'KTPM18NHOM2' },
        ],
        code: 'KSTN_KTPM_K18',
        entryCohortCode: 'K18',
        majorCode: 'KTPM',
        name: 'KSTN Kỹ thuật phần mềm K18',
      } as unknown as CreateProgramDto,
      majorHead,
    );

    expect(repository.createProgram).toHaveBeenCalledWith(
      expect.objectContaining({
        initialClasses: [
          { capacity: 25, code: 'KTPM18NHOM1', name: 'Lớp KTPM18NHOM1' },
          { capacity: 32, code: 'KTPM18NHOM2', name: 'Lớp KTPM18NHOM2' },
        ],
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
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );
    const input = {
      classes: [{ capacity: 20, code: 'SE18A' }],
      code: 'SE_K18',
      entryCohortCode: 'k18',
      majorCode: 'SE',
      name: 'KSTN Software Engineering K18',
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
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );
    const input = {
      classes: [{ capacity: 20, code: 'SE18A' }],
      code: 'SE_K18',
      entryCohortCode: 'K18',
      majorCode: 'SE',
      name: 'KSTN Software Engineering K18',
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
  it('exposes total capacity from individual classes for dashboard summaries', async () => {
    const repository = {
      findActiveFaculties: jest.fn().mockResolvedValue([]),
      findActiveMajors: jest.fn().mockResolvedValue([]),
      findClassCapacitiesByProgramIds: jest
        .fn()
        .mockResolvedValue([{ _id: 'program-1', capacities: [25, 32] }]),
      findPrograms: jest.fn().mockResolvedValue([
        {
          _id: 'program-1',
          code: 'SE_K18',
          createdAt: new Date('2026-09-01T00:00:00.000Z'),
          entryCohortCode: 'K18',
          entryYear: 2022,
          facultyCode: 'FIT',
          majorCode: 'SE',
          name: 'Software Engineering K18',
          status: 'ACTIVE',
          studentsPerClass: 30,
          talentedEngineerYear: 1,
        },
      ]),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(service.listPrograms(majorHead)).resolves.toEqual([
      expect.objectContaining({ id: 'program-1', totalClassCapacity: 57 }),
    ]);
  });

  it('filters Programs by canonical Program UUIDs', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const repository = {
      findPrograms: jest.fn().mockResolvedValue([]),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await service.listPrograms({
      ...majorHead,
      majorCodes: [],
      programIds: [programId],
      roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    });

    expect(repository.findPrograms).toHaveBeenCalledWith({
      _id: { $in: [programId] },
      archivedAt: null,
    });
  });
});

describe('ProgramsService archive', () => {
  it('archives an inactive Program and restores it without activating it', async () => {
    const repository = {
      findProgramById: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', majorCode: 'SE', status: 'INACTIVE' }),
      setArchivedAt: jest
        .fn()
        .mockResolvedValueOnce({ archivedAt: new Date('2026-09-21T00:00:00Z'), status: 'INACTIVE' })
        .mockResolvedValueOnce({ archivedAt: null, status: 'INACTIVE' }),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(service.setArchived('program-1', majorHead, true)).resolves.toMatchObject({
      status: 'INACTIVE',
      archivedAt: '2026-09-21T00:00:00.000Z',
    });
    await expect(service.setArchived('program-1', majorHead, false)).resolves.toMatchObject({
      status: 'INACTIVE',
      archivedAt: null,
    });
  });

  it('rejects archiving an active Program', async () => {
    const repository = {
      findProgramById: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', majorCode: 'SE', status: 'ACTIVE' }),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );
    await expect(service.setArchived('program-1', majorHead, true)).rejects.toThrow(
      ConflictException,
    );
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
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );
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

describe('ProgramsService updateTalentedEngineerYear', () => {
  it('allows setting the Program year to a specific value', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const repository = {
      findProgramById: jest.fn().mockResolvedValue({ _id: programId, majorCode: 'SE' }),
      setTalentedEngineerYear: jest
        .fn()
        .mockResolvedValue({ _id: programId, talentedEngineerYear: 3 }),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(service.updateTalentedEngineerYear(programId, 3, majorHead)).resolves.toEqual({
      id: programId,
      talentedEngineerYear: 3,
    });
    expect(repository.setTalentedEngineerYear).toHaveBeenCalledWith(programId, 3, majorHead);
  });

  it('rejects non-positive year numbers', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const service = new ProgramsService({} as never, {} as never, {} as never as never);

    await expect(service.updateTalentedEngineerYear(programId, 0, majorHead)).rejects.toThrow(
      'Năm Kỹ sư tài năng phải là số nguyên dương.',
    );
  });
});

describe('ProgramsService updateProgramDetails', () => {
  const programId = '01991f90-5f6b-7000-8000-000000000001';
  const program = {
    _id: programId,
    code: 'SE_K18',
    description: 'Before',
    entryCohortCode: 'K18',
    entryYear: 2022,
    facultyCode: 'FIT',
    majorCode: 'SE',
    name: 'Software Engineering K18',
    status: 'DRAFT',
  };

  it.each(['DRAFT', 'INACTIVE'])(
    'derives faculty from the selected major in %s',
    async (status) => {
      const repository = {
        findProgramById: jest.fn().mockResolvedValue({ ...program, status }),
        findActiveMajorInScope: jest.fn().mockResolvedValue({ code: 'ME', facultyCode: 'FME' }),
        updateProgramDetails: jest
          .fn()
          .mockResolvedValue({ ...program, status, majorCode: 'ME', facultyCode: 'FME' }),
      };
      const service = new ProgramsService(repository as never, {} as never, {} as never);
      await service.updateProgramDetails(programId, { majorCode: 'ME' }, systemAdmin);
      expect(repository.updateProgramDetails).toHaveBeenCalledWith(
        programId,
        { majorCode: 'ME', facultyCode: 'FME' },
        systemAdmin,
      );
    },
  );

  it.each([{ facultyCode: 'FME' }, { facultyCode: 'FME', majorCode: 'SE' }])(
    'rejects a mismatched faculty and major: %j',
    async (dto) => {
      const repository = {
        findProgramById: jest.fn().mockResolvedValue(program),
        findActiveMajorInScope: jest.fn().mockResolvedValue({ code: 'SE', facultyCode: 'FIT' }),
        updateProgramDetails: jest.fn(),
      };
      const service = new ProgramsService(repository as never, {} as never, {} as never);
      await expect(service.updateProgramDetails(programId, dto, systemAdmin)).rejects.toMatchObject(
        { status: 400 },
      );
      expect(repository.updateProgramDetails).not.toHaveBeenCalled();
    },
  );

  it('rejects an unavailable major and accepts faculty-only when it matches the current major', async () => {
    const repository = {
      findProgramById: jest.fn().mockResolvedValue(program),
      findActiveMajorInScope: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValue({ code: 'SE', facultyCode: 'FIT' }),
      updateProgramDetails: jest.fn().mockResolvedValue(program),
    };
    const service = new ProgramsService(repository as never, {} as never, {} as never);
    await expect(
      service.updateProgramDetails(programId, { majorCode: 'MISSING' }, systemAdmin),
    ).rejects.toMatchObject({ status: 404 });
    await service.updateProgramDetails(programId, { facultyCode: 'FIT' }, systemAdmin);
    expect(repository.updateProgramDetails).toHaveBeenCalledWith(
      programId,
      { facultyCode: 'FIT' },
      systemAdmin,
    );
  });

  it.each([
    ['code', { code: 'SE_K18_ACTIVE' }, majorHead],
    ['entry cohort', { entryCohortCode: 'K19' }, majorHead],
    ['faculty', { facultyCode: 'FME' }, systemAdmin],
    ['major', { majorCode: 'CS' }, systemAdmin],
  ])('forbids changing %s when the Program is active', async (_field, dto, user) => {
    const repository = {
      findProgramById: jest.fn().mockResolvedValue({ ...program, status: 'ACTIVE' }),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(service.updateProgramDetails(programId, dto, user)).rejects.toThrow(
      'Không thể thay đổi mã chương trình, khóa áp dụng, khoa hoặc ngành khi chương trình đang hoạt động.',
    );
  });

  it('allows changing mutable details when the Program is active', async () => {
    const dto = { name: 'Software Engineering K18 updated' };
    const repository = {
      findProgramById: jest.fn().mockResolvedValue({ ...program, status: 'ACTIVE' }),
      updateProgramDetails: jest.fn().mockResolvedValue({ ...program, ...dto, status: 'ACTIVE' }),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await service.updateProgramDetails(programId, dto, majorHead);

    expect(repository.updateProgramDetails).toHaveBeenCalledWith(programId, dto, majorHead);
  });

  it('updates mutable metadata for the assigned Major Head', async () => {
    const repository = {
      findProgramById: jest.fn().mockResolvedValue(program),
      updateProgramDetails: jest.fn().mockResolvedValue({
        ...program,
        code: 'SE_K18_A',
        description: 'After',
        entryCohortCode: 'K19',
        entryYear: 2023,
        name: 'Software Engineering K18 A',
      }),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );
    const dto = {
      code: 'SE_K18_A',
      description: 'After',
      entryCohortCode: 'K19',
      majorCode: 'SE',
      name: 'Software Engineering K18 A',
    };

    await expect(service.updateProgramDetails(programId, dto, majorHead)).resolves.toEqual({
      code: 'SE_K18_A',
      description: 'After',
      entryCohortCode: 'K19',
      entryYear: 2023,
      id: programId,
      name: 'Software Engineering K18 A',
    });
    expect(repository.updateProgramDetails).toHaveBeenCalledWith(
      programId,
      {
        code: 'SE_K18_A',
        description: 'After',
        entryCohortCode: 'K19',
        entryYear: 2023,
        name: 'Software Engineering K18 A',
      },
      majorHead,
    );
  });

  it('forbids changing entryCohortCode when program is not DRAFT', async () => {
    const repository = {
      findProgramById: jest.fn().mockResolvedValue({
        ...program,
        status: 'PUBLISHED',
      }),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(
      service.updateProgramDetails(programId, { entryCohortCode: 'K20' }, majorHead),
    ).rejects.toThrow('Chỉ có thể thay đổi khóa khi chương trình ở trạng thái bản nháp (DRAFT).');
  });

  it('forbids a Major Head outside the Program major', async () => {
    const repository = { findProgramById: jest.fn().mockResolvedValue(program) };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(
      service.updateProgramDetails(
        programId,
        { name: 'Updated name' },
        { ...majorHead, majorCodes: ['CS'] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows system admin to update facultyCode and majorCode', async () => {
    const repository = {
      findActiveMajorInScope: jest.fn().mockResolvedValue({ code: 'CS', facultyCode: 'FIT' }),
      findProgramById: jest.fn().mockResolvedValue(program),
      updateProgramDetails: jest.fn().mockResolvedValue({
        ...program,
        code: 'CS_K18',
        facultyCode: 'FIT',
        majorCode: 'CS',
      }),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(
      service.updateProgramDetails(programId, { facultyCode: 'FIT', majorCode: 'CS' }, systemAdmin),
    ).resolves.toEqual({
      code: 'CS_K18',
      description: 'Before',
      entryCohortCode: 'K18',
      entryYear: 2022,
      id: programId,
      name: 'Software Engineering K18',
      talentedEngineerYear: undefined,
    });
    expect(repository.updateProgramDetails).toHaveBeenCalledWith(
      programId,
      { facultyCode: 'FIT', majorCode: 'CS' },
      systemAdmin,
    );
  });

  it('forbids non-admin from updating facultyCode or majorCode', async () => {
    const repository = { findProgramById: jest.fn().mockResolvedValue(program) };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(
      service.updateProgramDetails(programId, { majorCode: 'CS' }, majorHead),
    ).rejects.toThrow(ForbiddenException);
  });

  it('returns the repository duplicate-code conflict', async () => {
    const repository = {
      findProgramById: jest.fn().mockResolvedValue(program),
      updateProgramDetails: jest
        .fn()
        .mockRejectedValue(new ConflictException('Mã chương trình đã tồn tại.')),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(
      service.updateProgramDetails(programId, { code: 'CS_K18' }, majorHead),
    ).rejects.toThrow('Mã chương trình đã tồn tại.');
  });

  it('returns not found when the Program does not exist', async () => {
    const repository = { findProgramById: jest.fn().mockResolvedValue(null) };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    await expect(
      service.updateProgramDetails(programId, { name: 'Updated name' }, majorHead),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ProgramsService deletion', () => {
  it('blocks deletion of an active Program', async () => {
    const repository = {
      deleteProgram: jest.fn(),
      findProgramById: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', majorCode: 'SE', status: 'ACTIVE' }),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );
    await expect(
      service.deleteProgram('program-1', majorHead, { password: 'secret' }),
    ).rejects.toThrow(ConflictException);
    expect(repository.deleteProgram).not.toHaveBeenCalled();
  });

  it('delegates a Program with closed cycles to the transactional deletion flow', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const repository = {
      deleteProgram: jest.fn().mockResolvedValue(['paper-file-1']),
      findProgramById: jest
        .fn()
        .mockResolvedValue({ _id: programId, majorCode: 'SE', status: 'INACTIVE' }),
      passwordMatches: jest.fn().mockResolvedValue(true),
    };
    const achievementsService = { removeUnreferencedFiles: jest.fn().mockResolvedValue(undefined) };
    const Service = ProgramsService as unknown as new (...args: unknown[]) => ProgramsService;
    const service = new Service(repository, achievementsService, repository);

    await expect(
      service.deleteProgram(programId, majorHead, { password: 'secret' }),
    ).resolves.toEqual({
      message: 'Đã xóa chương trình thành công.',
    });
    expect(repository.deleteProgram).toHaveBeenCalledWith(programId, majorHead, undefined);
    expect(achievementsService.removeUnreferencedFiles).toHaveBeenCalledWith(['paper-file-1']);
  });

  it('requires a reason when a system administrator deletes a Program', async () => {
    const repository = {
      deleteProgram: jest.fn().mockResolvedValue([]),
      findProgramById: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', majorCode: 'SE', status: 'INACTIVE' }),
    };
    const Service = ProgramsService as unknown as new (...args: unknown[]) => ProgramsService;
    const service = new Service(repository, {
      removeUnreferencedFiles: jest.fn().mockResolvedValue(undefined),
    });

    await expect(
      service.deleteProgram(
        'program-1',
        {
          ...majorHead,
          majorCodes: [],
          roleCodes: ['SYSTEM_ADMINISTRATOR'],
        },
        { password: 'secret' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects deletion when confirmation password is incorrect', async () => {
    const repository = {
      deleteProgram: jest.fn(),
      findProgramById: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', majorCode: 'SE', status: 'INACTIVE' }),
      passwordMatches: jest.fn().mockResolvedValue(false),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );
    await expect(
      service.deleteProgram('program-1', majorHead, { password: 'wrong-password' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(repository.deleteProgram).not.toHaveBeenCalled();
  });

  it('blocks deletion of a DRAFT program if history exists', async () => {
    const repository = {
      deleteProgram: jest.fn(),
      findProgramById: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', majorCode: 'SE', status: 'DRAFT' }),
      getDeletionImpact: jest.fn().mockResolvedValue({
        applicationCount: 1,
        classCount: 2,
        cycleCounts: { draft: 0, inProgress: 0, published: 0, total: 0 },
        enrollmentCount: 0,
        progressionHistoryCount: 0,
      }),
      passwordMatches: jest.fn().mockResolvedValue(true),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );
    await expect(
      service.deleteProgram('program-1', majorHead, { password: 'secret' }),
    ).rejects.toThrow(ConflictException);
    expect(repository.deleteProgram).not.toHaveBeenCalled();
  });

  it('allows deletion of a DRAFT program with initial classes when no history exists', async () => {
    const repository = {
      deleteProgram: jest.fn().mockResolvedValue([]),
      findProgramById: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', majorCode: 'SE', status: 'DRAFT' }),
      getDeletionImpact: jest.fn().mockResolvedValue({
        applicationCount: 0,
        classCount: 2,
        cycleCounts: { draft: 0, inProgress: 0, published: 0, total: 0 },
        enrollmentCount: 0,
        progressionHistoryCount: 0,
      }),
      passwordMatches: jest.fn().mockResolvedValue(true),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {
        removeUnreferencedFiles: jest.fn().mockResolvedValue(undefined),
      } as never,
      repository as unknown as ProgramsRepository as never,
    );
    await expect(
      service.deleteProgram('program-1', majorHead, { password: 'secret' }),
    ).resolves.toEqual({
      message: 'Đã xóa chương trình thành công.',
    });
    expect(repository.deleteProgram).toHaveBeenCalledWith('program-1', majorHead, undefined);
  });

  it('returns deletion impact for authorized major head', async () => {
    const program = { _id: 'program-1', majorCode: 'SE', status: 'INACTIVE' };
    const impact = {
      applicationCount: 5,
      classCount: 2,
      cycleCounts: { draft: 0, inProgress: 1, published: 1, total: 2 },
      enrollmentCount: 3,
      program: { code: 'SE_K18', id: 'program-1', name: 'SE K18', status: 'INACTIVE' },
      progressionHistoryCount: 2,
      scoringVersions: ['version-1'],
    };
    const repository = {
      findProgramById: jest.fn().mockResolvedValue(program),
      getDeletionImpact: jest.fn().mockResolvedValue(impact),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );
    await expect(service.getDeletionImpact('program-1', majorHead)).resolves.toEqual(impact);
    expect(repository.getDeletionImpact).toHaveBeenCalledWith(program);
  });
});

describe('ProgramsService listPrograms pagination', () => {
  it('returns paginated response when page parameter is provided', async () => {
    const programDoc = {
      _id: 'p-1',
      code: 'SE_K18',
      createdAt: new Date(),
      description: 'Desc',
      entryCohortCode: 'K18',
      entryYear: 2022,
      facultyCode: 'FIT',
      majorCode: 'SE',
      name: 'Software Engineering K18',
      status: 'ACTIVE',
      talentedEngineerYear: 3,
    };
    const repository = {
      countPrograms: jest.fn().mockResolvedValue(1),
      findActiveFaculties: jest
        .fn()
        .mockResolvedValue([{ code: 'FIT', name: 'Công nghệ thông tin' }]),
      findActiveMajors: jest
        .fn()
        .mockResolvedValue([{ code: 'SE', facultyCode: 'FIT', name: 'Kỹ thuật phần mềm' }]),
      findClassCapacitiesByProgramIds: jest.fn().mockResolvedValue([]),
      findProgramsWithPagination: jest.fn().mockResolvedValue([programDoc]),
    };
    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      repository as unknown as ProgramsRepository as never,
    );

    const result = await service.listPrograms(systemAdmin, { limit: 20, page: 1 });
    expect(result).toHaveProperty('items');
    expect(result).toHaveProperty('pagination');
    expect((result as any).pagination).toEqual({
      hasNextPage: false,
      hasPreviousPage: false,
      limit: 20,
      page: 1,
      total: 1,
      totalPages: 1,
    });
    expect((result as any).items).toHaveLength(1);
    expect(repository.findProgramsWithPagination).toHaveBeenCalled();
  });
});
