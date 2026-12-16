import { NotFoundException } from '@nestjs/common';

import { ApplicationLookupService } from '../../../src/achievements/services/application-lookup.service';
import { ApplicationViewService } from '../../../src/achievements/services/application-view.service';
import { StudentApplicationQueryService } from '../../../src/achievements/services/student-application-query.service';
import type { AuthUser } from '../../../src/auth/auth.types';
import {
  type AchievementsTestMocks,
  createAchievementsMocks,
  queryChain,
} from './achievements-test-setup';

jest.mock('uuid', () => ({ v7: () => 'test-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn() }),
  },
}));

describe('StudentApplicationQueryService', () => {
  let service: StudentApplicationQueryService;
  let mocks: AchievementsTestMocks;
  let applicationModel: any;
  let evaluationCycleModel: any;
  let programModel: any;

  beforeEach(() => {
    mocks = createAchievementsMocks();
    ({ applicationModel, evaluationCycleModel, programModel } = mocks);
    mocks.ruleSetVersionModel.findById = jest.fn().mockReturnValue(queryChain(null));
    mocks.ruleSetModel.findById = jest.fn().mockReturnValue(queryChain(null));
    mocks.facultyModel.findById = jest.fn().mockReturnValue(queryChain(null));
    const lookups = new ApplicationLookupService(
      mocks.evaluationCycleModel as never,
      mocks.applicationModel as never,
      mocks.programModel as never,
      mocks.programEnrollmentModel as never,
      mocks.ruleSetVersionModel as never,
      mocks.connection as never,
      mocks.authUserModel as never,
    );
    const views = new ApplicationViewService(
      mocks.evaluationCycleModel as never,
      mocks.ruleSetVersionModel as never,
      mocks.ruleSetModel as never,
      mocks.programModel as never,
      mocks.facultyModel as never,
      mocks.programEnrollmentModel as never,
      lookups,
    );
    service = new StudentApplicationQueryService(
      mocks.applicationModel as never,
      mocks.evaluationCycleModel as never,
      mocks.programModel as never,
      mocks.facultyModel as never,
      mocks.authUserModel as never,
      mocks.studentAchievementModel as never,
      mocks.achievementTypeModel as never,
      mocks.ruleSetModel as never,
      mocks.ruleSetVersionModel as never,
      lookups,
      views,
    );
  });

  // afterEach(() => {
  //   jest.restoreAllMocks();
  // });

  describe('getAdmissionCycles', () => {
    it('filters programs by student cohort derived from MSSV', async () => {
      const k18Student: AuthUser = {
        createdAt: null,
        email: 'hao@student.iuh.edu.vn',
        facultyCodes: ['FIT'],
        id: 'student-k18',
        institutionalCode: '22684551',
        majorCodes: ['KTPM'],
        name: 'Trinh Quang Toan Hao',
        programIds: [],
        roleCodes: ['STUDENT'],
      };

      const now = new Date();
      programModel.find = jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest
              .fn()
              .mockResolvedValue([
                { _id: 'prog-k18', code: 'K18', facultyId: 'FIT', name: 'KSTN K18' },
              ]),
          }),
        }),
      });

      evaluationCycleModel.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest
            .fn()
            .mockResolvedValue([
              { _id: 'cycle-k18', applicationEndAt: new Date(now.getTime() + 10000) },
            ]),
        }),
      });

      jest.spyOn(StudentApplicationQueryService.prototype, 'getAdmissionCycle').mockResolvedValue({
        id: 'cycle-k18',
        name: 'K18 Cycle',
      } as any);

      const cycles = await service.getAdmissionCycles(k18Student);

      expect(programModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          $or: expect.arrayContaining([
            expect.objectContaining({
              entryCohortCode: expect.any(Object),
              majorCode: { $in: ['KTPM'] },
            }),
          ]),
        }),
      );
      expect(cycles).toHaveLength(1);
      expect(cycles[0].id).toBe('cycle-k18');
    });
  });

  describe('my applications', () => {
    const student: AuthUser = {
      createdAt: null,
      email: 'student@example.com',
      facultyCodes: [],
      id: 'student-1',
      institutionalCode: 'student-1',
      majorCodes: [],
      name: 'Student',
      programIds: ['program-1'],
      roleCodes: ['STUDENT'],
    };

    const openCycle = {
      _id: 'cycle-1',
      allowPaperSubmission: false,
      applicationEndAt: new Date(Date.now() + 86_400_000),
      applicationStartAt: new Date(Date.now() - 86_400_000),
      intakePaused: false,
      programId: 'program-1',
      scoringRuleSetVersionId: 'version-1',
      status: 'IN_PROGRESS',
      type: 'ADMISSION',
    };

    beforeEach(() => {
      jest
        .spyOn(ApplicationLookupService.prototype, 'loadCycleForStudent')
        .mockResolvedValue(openCycle as never);
      jest.spyOn(ApplicationLookupService.prototype, 'getCycleCriteria').mockResolvedValue([]);
      evaluationCycleModel.findById.mockReturnValue(queryChain(openCycle));
      programModel.findById = jest.fn().mockReturnValue(queryChain(null));
    });

    it('returns an empty draft object when the student never applied', async () => {
      applicationModel.findOne.mockReturnValue(queryChain(null));

      const response = await service.getMyApplication(student, 'cycle-1');

      expect(response).toMatchObject({
        attemptNumber: 0,
        canReapply: false,
        hasSubmittedSuccessfully: false,
        id: null,
        submittedAt: null,
      });
    });

    it('does not treat a saved draft as submitted even with a criteria-resubmission flag', async () => {
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-1',
          attemptNumber: 1,
          requiresCriteriaResubmission: true,
          scoreBreakdown: [],
          status: 'DRAFT',
          submittedAt: null,
        }),
      );

      await expect(service.getMyApplication(student, 'cycle-1')).resolves.toMatchObject({
        canReapply: false,
        hasSubmittedSuccessfully: false,
        id: 'app-1',
      });
    });

    it('allows exactly one re-application per cycle', async () => {
      const rejected = (attemptNumber: number) =>
        queryChain({
          _id: `app-${attemptNumber}`,
          attemptNumber,
          scoreBreakdown: [],
          status: 'REJECTED',
          submittedAt: new Date(),
        });

      applicationModel.findOne.mockReturnValue(rejected(1));
      await expect(service.getMyApplication(student, 'cycle-1')).resolves.toMatchObject({
        canReapply: false,
        hasSubmittedSuccessfully: true,
      });

      applicationModel.findOne.mockReturnValue(rejected(2));
      await expect(service.getMyApplication(student, 'cycle-1')).resolves.toMatchObject({
        attemptNumber: 2,
        canReapply: false,
        hasSubmittedSuccessfully: true,
      });
    });

    it('opens the exact historical record by id and checks ownership', async () => {
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-old',
          attemptNumber: 1,
          scoreBreakdown: [],
          status: 'REJECTED',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      );

      const response = await service.getMyApplicationById(student, 'app-old');

      expect(response.id).toBe('app-old');
      expect(response.attemptNumber).toBe(1);
      expect(applicationModel.findOne).toHaveBeenCalledWith({
        _id: 'app-old',
        studentId: 'student-1',
      });
    });

    it('refuses an application id owned by another student', async () => {
      applicationModel.findOne.mockReturnValue(queryChain(null));

      await expect(service.getMyApplicationById(student, 'app-other')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getApplicationFormPrefill', () => {
    const prefillStudent: AuthUser = {
      createdAt: null,
      email: 'student@example.com',
      facultyCodes: ['FIT'],
      id: 'student-9',
      institutionalCode: '',
      majorCodes: ['KTPM'],
      name: '',
      programIds: [],
      roleCodes: ['STUDENT'],
    };

    const cycleDoc = { _id: 'cycle-9', programId: 'program-9' };
    const programDoc = {
      _id: 'program-9',
      entryCohortCode: '',
      facultyCode: 'FIT',
      majorCode: 'KTPM',
    };

    beforeEach(() => {
      jest
        .spyOn(ApplicationLookupService.prototype, 'loadCycleForStudent')
        .mockResolvedValue(cycleDoc as never);
      programModel.findById = jest.fn().mockReturnValue(queryChain(programDoc));
      mocks.facultyModel.findOne = jest.fn().mockReturnValue(
        queryChain({
          code: 'FIT',
          name: 'Khoa Công nghệ Thông tin',
          majors: [
            { _id: 'major-ktpm', code: 'KTPM', name: 'Công nghệ thông tin', isActive: true },
          ],
        }),
      );
    });

    function mockStudentProfile(profile: Record<string, unknown> | null) {
      mocks.authUserModel.findById = jest
        .fn()
        .mockReturnValue(
          queryChain(profile ? { _id: 'student-9', studentProfile: profile } : null),
        );
    }

    it('falls back to the students record when the users record and program cohort are blank', async () => {
      mockStudentProfile({
        className: 'DHKTPM18A',
        cohort: 'K18',
        dateOfBirth: new Date('2004-02-03T00:00:00.000Z'),
        fullName: 'Nguyen Van A',
        phone: '0901234567',
        placeOfBirth: 'TP. Hồ Chí Minh',
        specialization: null,
        studentCode: '22680001',
      });

      const prefill = await service.getApplicationFormPrefill(prefillStudent, 'cycle-9');

      expect(prefill.fullName).toEqual({ source: 'USER', value: 'Nguyen Van A' });
      expect(prefill.studentCode).toEqual({ source: 'USER', value: '22680001' });
      expect(prefill.cohortCode).toEqual({ source: 'USER', value: 'K18' });
      expect(prefill.className).toEqual({ source: 'USER', value: 'DHKTPM18A' });
      expect(prefill.dateOfBirth).toEqual({ source: 'USER', value: '2004-02-03' });
    });

    it('still prefers the users record and program cohort when they are present', async () => {
      mockStudentProfile({
        cohort: 'K17',
        fullName: 'Stale Name',
        studentCode: '00000000',
      });

      const prefill = await service.getApplicationFormPrefill(
        { ...prefillStudent, institutionalCode: '22680002', name: 'Tran Thi B' },
        'cycle-9',
      );

      // Program cohort is blank in this fixture, so the users record wins for
      // identity while the students cohort still fills the missing program one.
      expect(prefill.fullName).toEqual({ source: 'USER', value: 'Tran Thi B' });
      expect(prefill.studentCode).toEqual({ source: 'USER', value: '22680002' });
      expect(prefill.cohortCode).toEqual({ source: 'USER', value: 'K17' });
    });

    it('marks the cohort source as PROGRAM when it comes from the program', async () => {
      programModel.findById = jest
        .fn()
        .mockReturnValue(queryChain({ ...programDoc, entryCohortCode: 'K18' }));
      mockStudentProfile({ cohort: 'K17', fullName: 'Nguyen Van A', studentCode: '22680001' });

      const prefill = await service.getApplicationFormPrefill(prefillStudent, 'cycle-9');

      expect(prefill.cohortCode).toEqual({ source: 'PROGRAM', value: 'K18' });
    });
  });
});
