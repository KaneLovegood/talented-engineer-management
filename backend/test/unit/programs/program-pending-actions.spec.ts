import type { AuthUser } from '../../../src/auth/auth.types';
import {
  getPendingActionStatusesForUser,
  isAcademicAffairsUser,
  isSchoolLeadershipUser,
  type PendingAcademicAffairsAction,
  type ProgramPendingActionsService,
} from '../../../src/programs/program-pending-actions.service';
import type { ProgramsRepository } from '../../../src/programs/programs.repository';
import { ProgramsService } from '../../../src/programs/programs.service';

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

const baseUser: AuthUser = {
  createdAt: null,
  email: 'user@iuh.edu.vn',
  facultyCodes: [],
  id: 'user-1',
  institutionalCode: 'u01',
  majorCodes: [],
  name: 'User',
  programIds: [],
  roleCodes: [],
};

function makeProgramDoc(
  id: string,
  name: string,
  classes: Array<{ _id: string; code: string }> = [],
) {
  return {
    _id: id,
    classes,
    code: id.toUpperCase(),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    description: '',
    entryCohortCode: 'K18',
    entryYear: 2022,
    facultyCode: 'FIT',
    majorCode: 'SE',
    name,
    status: 'ACTIVE',
    talentedEngineerYear: 1,
  };
}

describe('Academic Affairs program prioritization', () => {
  it('identifies Academic Affairs users without matching School Leadership or System Admin', () => {
    expect(
      isAcademicAffairsUser({ ...baseUser, roleCodes: ['ACADEMIC_AFFAIRS_REPRESENTATIVE'] }),
    ).toBe(true);
    expect(
      isAcademicAffairsUser({
        ...baseUser,
        permissions: ['PROPOSAL_APPROVE'],
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      }),
    ).toBe(true);
    expect(
      isAcademicAffairsUser({
        ...baseUser,
        permissions: ['PROPOSAL_READ'],
        roleCodes: ['ACADEMIC_AFFAIRS_REPRESENTATIVE'],
      }),
    ).toBe(false);
    expect(
      isAcademicAffairsUser({
        ...baseUser,
        permissions: ['PROGRAM_APPROVE'],
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      }),
    ).toBe(true);
    expect(
      isSchoolLeadershipUser({
        ...baseUser,
        permissions: ['PROPOSAL_READ'],
        roleCodes: ['SCHOOL_LEADERSHIP'],
      }),
    ).toBe(false);
    expect(
      isAcademicAffairsUser({
        ...baseUser,
        permissions: ['PROGRAM_APPROVE'],
        roleCodes: ['SCHOOL_LEADERSHIP'],
      }),
    ).toBe(false);
    expect(
      isAcademicAffairsUser({
        ...baseUser,
        permissions: ['PROGRAM_APPROVE'],
        roleCodes: ['SYSTEM_ADMINISTRATOR'],
      }),
    ).toBe(false);
    expect(isAcademicAffairsUser({ ...baseUser, roleCodes: ['MAJOR_HEAD'] })).toBe(false);
    expect(isSchoolLeadershipUser({ ...baseUser, roleCodes: ['SCHOOL_LEADERSHIP'] })).toBe(true);
    expect(
      isSchoolLeadershipUser({
        ...baseUser,
        roleCodes: ['SCHOOL_LEADERSHIP', 'SYSTEM_ADMINISTRATOR'],
      }),
    ).toBe(false);
    expect(
      getPendingActionStatusesForUser({ ...baseUser, roleCodes: ['SCHOOL_LEADERSHIP'] }),
    ).toEqual(['SUBMITTED_TO_RECTOR']);
  });

  it('places programs needing Academic Affairs action first in paginated responses', async () => {
    const academicAffairsUser: AuthUser = {
      ...baseUser,
      roleCodes: ['ACADEMIC_AFFAIRS_REPRESENTATIVE'],
    };
    const pendingMap = new Map<string, PendingAcademicAffairsAction>([
      [
        'prog-pending',
        {
          cycleId: 'cycle-1',
          cycleName: 'Đợt 1',
          status: 'SUBMITTED_TO_ACADEMIC_AFFAIRS',
        },
      ],
    ]);

    const pendingDoc = makeProgramDoc('prog-pending', 'Chương trình chờ duyệt', [
      { _id: 'class-1', code: 'DHKTPM18AKSTN' },
    ]);
    const regularDoc = makeProgramDoc('prog-regular', 'Chương trình bình thường');

    const repository = {
      countPrograms: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2),
      findActiveFaculties: jest.fn().mockResolvedValue([{ code: 'FIT', name: 'Khoa CNTT' }]),
      findActiveMajors: jest
        .fn()
        .mockResolvedValue([{ code: 'SE', facultyCode: 'FIT', name: 'Kỹ thuật phần mềm' }]),
      findClassCapacitiesByProgramIds: jest.fn().mockResolvedValue([]),
      findProgramsWithPagination: jest
        .fn()
        .mockResolvedValueOnce([pendingDoc])
        .mockResolvedValueOnce([regularDoc]),
    };
    const pendingActionsService = {
      findPendingActionsByProgramId: jest.fn().mockResolvedValue(pendingMap),
    };

    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      {} as never,
      pendingActionsService as unknown as ProgramPendingActionsService,
    );

    const result = (await service.listPrograms(academicAffairsUser, {
      limit: 5,
      page: 1,
    })) as {
      items: Array<{
        id: string;
        pendingAcademicAffairsAction?: PendingAcademicAffairsAction | null;
      }>;
      pendingActionCount?: number;
    };

    expect(result.pendingActionCount).toBe(1);
    expect(result.items.map((item) => item.id)).toEqual(['prog-pending', 'prog-regular']);
    expect(result.items[0].pendingAcademicAffairsAction?.status).toBe(
      'SUBMITTED_TO_ACADEMIC_AFFAIRS',
    );
    expect(result.items[0].pendingAcademicAffairsAction?.primaryClassId).toBe('class-1');
    expect(result.items[1].pendingAcademicAffairsAction).toBeNull();
  });

  it('does not query Academic Affairs pending actions for non-AA roles', async () => {
    const majorHead: AuthUser = { ...baseUser, facultyCodes: ['FIT'], roleCodes: ['MAJOR_HEAD'] };
    const repository = {
      countPrograms: jest.fn().mockResolvedValue(1),
      findActiveFaculties: jest.fn().mockResolvedValue([]),
      findActiveMajors: jest.fn().mockResolvedValue([]),
      findClassCapacitiesByProgramIds: jest.fn().mockResolvedValue([]),
      findProgramsWithPagination: jest
        .fn()
        .mockResolvedValue([makeProgramDoc('prog-1', 'Chương trình 1')]),
    };
    const pendingActionsService = {
      findPendingActionsByProgramId: jest.fn(),
    };

    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      {} as never,
      pendingActionsService as unknown as ProgramPendingActionsService,
    );

    await service.listPrograms(majorHead, { limit: 5, page: 1 });
    expect(pendingActionsService.findPendingActionsByProgramId).not.toHaveBeenCalled();
  });

  it('places SUBMITTED_TO_RECTOR programs first for SCHOOL_LEADERSHIP', async () => {
    const rectorUser: AuthUser = { ...baseUser, roleCodes: ['SCHOOL_LEADERSHIP'] };
    const pendingMap = new Map<string, PendingAcademicAffairsAction>([
      [
        'prog-rector',
        {
          cycleId: 'cycle-rector',
          cycleName: 'Đợt 1',
          status: 'SUBMITTED_TO_RECTOR',
        },
      ],
    ]);
    const repository = {
      countPrograms: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2),
      findActiveFaculties: jest.fn().mockResolvedValue([{ code: 'FIT', name: 'Khoa CNTT' }]),
      findActiveMajors: jest
        .fn()
        .mockResolvedValue([{ code: 'SE', facultyCode: 'FIT', name: 'Kỹ thuật phần mềm' }]),
      findClassCapacitiesByProgramIds: jest.fn().mockResolvedValue([]),
      findProgramsWithPagination: jest
        .fn()
        .mockResolvedValueOnce([
          makeProgramDoc('prog-rector', 'Chương trình chờ duyệt BGH', [
            { _id: 'class-rector', code: 'DHKTPM18AKSTN' },
          ]),
        ])
        .mockResolvedValueOnce([makeProgramDoc('prog-other', 'Chương trình khác')]),
    };
    const pendingActionsService = {
      findPendingActionsByProgramId: jest.fn().mockResolvedValue(pendingMap),
    };

    const service = new ProgramsService(
      repository as unknown as ProgramsRepository,
      {} as never,
      {} as never,
      pendingActionsService as unknown as ProgramPendingActionsService,
    );

    const result = (await service.listPrograms(rectorUser, { limit: 5, page: 1 })) as {
      items: Array<{
        id: string;
        pendingAcademicAffairsAction?: PendingAcademicAffairsAction | null;
      }>;
      pendingActionCount?: number;
    };

    expect(pendingActionsService.findPendingActionsByProgramId).toHaveBeenCalledWith([
      'SUBMITTED_TO_RECTOR',
    ]);
    expect(result.pendingActionCount).toBe(1);
    expect(result.items.map((item) => item.id)).toEqual(['prog-rector', 'prog-other']);
    expect(result.items[0].pendingAcademicAffairsAction?.status).toBe('SUBMITTED_TO_RECTOR');
    expect(result.items[0].pendingAcademicAffairsAction?.primaryClassId).toBe('class-rector');
  });
});
