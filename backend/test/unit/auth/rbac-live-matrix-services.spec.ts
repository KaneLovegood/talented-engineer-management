import { ForbiddenException } from '@nestjs/common';

import { AcademicUnitsService } from '../../../src/academic-units/academic-units.service';
import { AchievementEvidenceService } from '../../../src/achievements/services/achievement-evidence.service';
import { ReviewScoreService } from '../../../src/achievements/services/review-score.service';
import type { RoleCode } from '../../../src/auth/auth.types';
import { CycleAccess } from '../../../src/cycles/services/cycle-access';
import { CycleProposalList } from '../../../src/cycles/services/cycle-proposal-list';
import { CycleQueries } from '../../../src/cycles/services/cycle-queries';
import { ProgramClassesService } from '../../../src/program-classes/program-classes.service';
import { ProgramsService } from '../../../src/programs/programs.service';
import { CriterionTemplateService } from '../../../src/scoring/criterion-template.service';
import { ScoringAccessScope } from '../../../src/scoring/services/scoring-access-scope';
import { TemplateLibraryService } from '../../../src/template-library/template-library.service';
import { makeLiveUser } from './rbac-live-matrix.fixtures';

describe('All-Roles Service-Level Scope & RBAC Consistency', () => {
  it('allows FACULTY_LEADERSHIP_REPRESENTATIVE to update own faculty and blocks other faculty', async () => {
    const facultyModel = {
      findOneAndUpdate: jest.fn(() => ({
        exec: jest.fn().mockResolvedValue({ code: 'FIT', name: 'Khoa CNTT (Updated)' }),
      })),
    };
    const service = new AcademicUnitsService(facultyModel as never, {} as never, {} as never);
    const flr = makeLiveUser('FACULTY_LEADERSHIP_REPRESENTATIVE');

    await expect(
      service.updateFaculty(flr, 'FIT', { name: 'Khoa CNTT (Updated)' }),
    ).resolves.toBeDefined();
    await expect(service.updateFaculty(flr, 'FME', { name: 'Other' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows MAJOR_HEAD with MAJOR_CREATE to create major in own faculty and blocks other faculty', async () => {
    const facultyModel = {
      findOne: jest.fn(() => ({
        select: jest.fn(() => ({
          lean: jest.fn(() => ({ exec: jest.fn().mockResolvedValue(null) })),
        })),
      })),
      updateOne: jest.fn(() => ({ exec: jest.fn().mockResolvedValue({ matchedCount: 1 }) })),
    };
    const service = new AcademicUnitsService(facultyModel as never, {} as never, {} as never);
    const majorHead = makeLiveUser('MAJOR_HEAD');

    await expect(
      service.createMajor(majorHead, { code: 'AI', facultyCode: 'FIT', name: 'Trí tuệ nhân tạo' }),
    ).resolves.toMatchObject({ code: 'AI', facultyCode: 'FIT' });
    await expect(
      service.createMajor(majorHead, { code: 'ME', facultyCode: 'FME', name: 'Cơ khí' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows KSTN_PROGRAM_COORDINATOR (programIds: [], majorCodes: [SE]) across classes, programs, cycles, proposals & templates', async () => {
    const coordinator = makeLiveUser('KSTN_PROGRAM_COORDINATOR');
    const seProgram = { _id: 'prog-se-1', code: 'FIT_SE_K21', facultyCode: 'FIT', majorCode: 'SE' };
    const csProgram = { _id: 'prog-cs-1', code: 'FIT_CS_K21', facultyCode: 'FIT', majorCode: 'CS' };

    const classRepo = {
      findProgram: jest.fn((id: string) =>
        Promise.resolve(id === seProgram._id ? seProgram : csProgram),
      ),
      listClasses: jest.fn().mockResolvedValue([]),
      countStudentsByClassIds: jest.fn().mockResolvedValue(new Map()),
    };
    const classService = new ProgramClassesService(classRepo as never);
    await expect(classService.listClasses(coordinator, seProgram._id)).resolves.toEqual([]);
    await expect(classService.listClasses(coordinator, csProgram._id)).rejects.toThrow(
      ForbiddenException,
    );

    const progRepo = {
      findProgramById: jest.fn().mockResolvedValue(seProgram),
      incrementTalentedEngineerYear: jest
        .fn()
        .mockResolvedValue({ _id: seProgram._id, talentedEngineerYear: 2 }),
    };
    const progService = new ProgramsService(progRepo as never, {} as never, {} as never);
    await expect(
      progService.incrementTalentedEngineerYear(seProgram._id, coordinator),
    ).resolves.toEqual({ id: seProgram._id, talentedEngineerYear: 2 });

    const cycleModel = {
      findById: jest.fn(() => ({
        exec: jest
          .fn()
          .mockResolvedValue({ _id: 'cyc-1', programId: seProgram._id, deletedAt: null }),
      })),
    };
    const programModel = {
      findById: jest.fn(() => ({ exec: jest.fn().mockResolvedValue(seProgram) })),
      find: jest.fn(() => ({
        lean: jest.fn(() => ({ exec: jest.fn().mockResolvedValue([seProgram]) })),
      })),
    };
    const cycleAccess = new CycleAccess(cycleModel as never, programModel as never);
    await expect(cycleAccess.requireCycleInReadScope(coordinator, 'cyc-1')).resolves.toMatchObject({
      _id: 'cyc-1',
    });

    const proposalCycleModel = {
      find: jest.fn(() => ({
        sort: jest.fn(() => ({
          lean: jest.fn(() => ({
            exec: jest.fn().mockResolvedValue([
              {
                _id: 'cyc-1',
                programId: seProgram._id,
                name: 'Đợt 1',
                status: 'IN_PROGRESS',
                proposal: { status: 'SUBMITTED_TO_ACADEMIC_AFFAIRS', proposedCandidateIds: ['a1'] },
              },
            ]),
          })),
        })),
      })),
    };
    const emptyFindModel = {
      find: jest.fn(() => ({
        select: jest.fn(() => ({
          lean: jest.fn(() => ({ exec: jest.fn().mockResolvedValue([]) })),
        })),
      })),
    };
    const proposalList = new CycleProposalList(
      proposalCycleModel as never,
      programModel as never,
      emptyFindModel as never,
      emptyFindModel as never,
      emptyFindModel as never,
    );
    const queue = await proposalList.listCycleProposals(coordinator);
    expect(queue.items).toHaveLength(1);

    const templateModel = {
      create: jest.fn((doc) => {
        const saved = { ...doc, createdAt: new Date(), updatedAt: new Date() };
        return Promise.resolve({ ...saved, toObject: () => saved });
      }),
    };
    const templateService = new TemplateLibraryService(templateModel as never, {} as never);
    await expect(
      templateService.create(coordinator, {
        name: 'Mẫu ngành SE',
        publicationScope: 'SECTOR',
        majorCode: 'SE',
        templateType: 'CRITERIA',
      } as never),
    ).resolves.toMatchObject({ majorCode: 'SE' });
  });

  it('allows ACADEMIC_AFFAIRS, SCHOOL_LEADERSHIP, FACULTY_LEADERSHIP on CriterionTemplateService, ScoringAccessScope & AchievementEvidenceService', async () => {
    const ctModel = {
      find: jest.fn(() => ({
        sort: jest.fn(() => ({
          lean: jest.fn(() => ({ exec: jest.fn().mockResolvedValue([]) })),
        })),
      })),
    };
    const ctService = new CriterionTemplateService(ctModel as never);
    for (const role of [
      'ACADEMIC_AFFAIRS_REPRESENTATIVE',
      'SCHOOL_LEADERSHIP',
      'FACULTY_LEADERSHIP_REPRESENTATIVE',
    ] as RoleCode[]) {
      await expect(ctService.list(makeLiveUser(role))).resolves.toEqual([]);
    }

    const scopeHelper = new ScoringAccessScope(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(
      scopeHelper.getRuleSetScopeFilter(makeLiveUser('ACADEMIC_AFFAIRS_REPRESENTATIVE')),
    ).resolves.toEqual({});

    const mockFile = {
      _id: 'f-1',
      originalName: 'cert.pdf',
      mimeType: 'application/pdf',
      storageKey: 'k',
    };
    const configService = { get: jest.fn().mockReturnValue(undefined) };
    const fileModel = {
      findOne: jest.fn(() => ({
        select: jest.fn(() => ({ exec: jest.fn().mockResolvedValue(mockFile) })),
      })),
    };
    const studentAchievementModel = {
      findOne: jest.fn(() => ({
        lean: jest.fn(() => ({
          exec: jest.fn().mockResolvedValue({ _id: 'ach-1', studentId: 'stu-1' }),
        })),
      })),
    };
    const applicationModel = {
      find: jest.fn(() => ({
        select: jest.fn(() => ({
          lean: jest.fn(() => ({
            exec: jest.fn().mockResolvedValue([{ evaluationCycleId: 'cyc-1' }]),
          })),
        })),
      })),
    };
    const cycleModel = {
      find: jest.fn(() => ({
        select: jest.fn(() => ({
          lean: jest.fn(() => ({
            exec: jest.fn().mockResolvedValue([{ programId: 'prog-se-1' }]),
          })),
        })),
      })),
    };
    const programModel = {
      find: jest.fn(() => ({
        select: jest.fn(() => ({
          lean: jest.fn(() => ({
            exec: jest.fn().mockResolvedValue([{ facultyCode: 'FIT', majorCode: 'SE' }]),
          })),
        })),
      })),
    };
    const fileStorage = { resolveFileStream: jest.fn().mockResolvedValue('stream') };
    const evidenceService = new AchievementEvidenceService(
      configService as never,
      {} as never,
      {} as never,
      fileModel as never,
      studentAchievementModel as never,
      applicationModel as never,
      cycleModel as never,
      programModel as never,
      {} as never,
      fileStorage as never,
      {} as never,
      {} as never,
    );

    for (const role of [
      'SCHOOL_LEADERSHIP',
      'ACADEMIC_AFFAIRS_REPRESENTATIVE',
      'FACULTY_LEADERSHIP_REPRESENTATIVE',
    ] as RoleCode[]) {
      await expect(
        evidenceService.getEvidenceDownload(makeLiveUser(role), 'f-1'),
      ).resolves.toMatchObject({ originalName: 'cert.pdf' });
    }
  });

  it('allows FACULTY_ADMINISTRATOR full faculty cycle history and SCHOOL_LEADERSHIP manual criterion scoring when granted PROGRAM_CYCLE_APPROVE', async () => {
    const facultyAdmin = makeLiveUser('FACULTY_ADMINISTRATOR');
    const progModel = {
      find: jest.fn(() => ({
        select: jest.fn(() => ({
          lean: jest.fn(() => ({
            exec: jest.fn().mockResolvedValue([{ _id: 'prog-se-1', entryCohortCode: 'K21' }]),
          })),
        })),
      })),
    };
    const cycleModel = {
      find: jest.fn(() => ({
        sort: jest.fn(() => ({
          lean: jest.fn(() => ({ exec: jest.fn().mockResolvedValue([]) })),
        })),
      })),
    };
    const cycleQueries = new CycleQueries(
      cycleModel as never,
      progModel as never,
      {} as never,
      {} as never,
      { buildScopeFilter: () => ({ facultyCode: { $in: ['FIT'] } }) } as never,
      {} as never,
      { canManageCycles: () => false } as never,
    );
    await cycleQueries.listCycles(facultyAdmin, { status: 'ENDED' as never });
    expect(cycleModel.find).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ENDED', programId: { $in: ['prog-se-1'] } }),
    );

    const reviewScore = new ReviewScoreService(
      { findById: jest.fn(() => ({ exec: jest.fn().mockResolvedValue(null) })) } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(
      reviewScore.updateSingleCriterionScore(
        makeLiveUser('SCHOOL_LEADERSHIP'),
        'missing-app',
        'GPA',
        {
          isAutoScored: false,
          score: 9,
        },
      ),
    ).rejects.toThrow('Không tìm thấy hồ sơ.');
  });
});
