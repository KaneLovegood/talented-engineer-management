import { ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { AchievementsService } from './achievements.service';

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

describe('AchievementsService Logic', () => {
  let service: AchievementsService;
  let authUserModel: any;
  let achievementFileModel: any;
  let evaluationCycleModel: any;
  let fileModel: any;
  let applicationModel: any;
  let programModel: any;

  beforeEach(() => {
    authUserModel = {
      findOne: jest.fn(),
    };
    evaluationCycleModel = {
      findById: jest.fn(),
    };
    applicationModel = {
      countDocuments: jest.fn(),
      findById: jest.fn(),
      findOne: jest.fn(),
    };
    achievementFileModel = {
      countDocuments: jest.fn(),
    };
    programModel = {
      findById: jest.fn(),
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([{ _id: 'program-1' }]),
          }),
        }),
      }),
    };
    fileModel = {
      findById: jest.fn(),
    };

    const configService = {
      get: jest.fn().mockReturnValue('test-uploads'),
    };
    const connection = {
      model: jest.fn().mockReturnValue(authUserModel),
    };

    service = new AchievementsService(
      connection as never,
      {} as never,
      {} as never,
      fileModel as never,
      achievementFileModel as never,
      {} as never,
      applicationModel as never,
      {} as never,
      evaluationCycleModel as never,
      programModel as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {
        isEnabled: jest.fn().mockReturnValue(false),
        uploadFile: jest.fn(),
        getFileStream: jest.fn(),
        deleteFile: jest.fn(),
      } as never,
      configService as never,
      authUserModel as never,
      {} as never,
      {} as never,
    );
  });

  describe('loadCycleForStudent', () => {
    const user: AuthUser = {
      id: 'student-1',
      name: 'Student',
      email: 'student@example.com',
      institutionalCode: 'student',
      roleCodes: ['STUDENT'],
      facultyCodes: [],
      majorCodes: ['CS'],
      programIds: ['program-1'],
      createdAt: null,
    };

    it('should throw NotFoundException if cycle is not found', async () => {
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.loadCycleForStudent(user, 'invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException if user is not eligible for cycle program', async () => {
      const now = new Date();
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-2',
          applicationStartAt: new Date(now.getTime() - 10000),
          applicationEndAt: new Date(now.getTime() + 10000),
          status: 'OPEN',
        }),
      });
      programModel.findById.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: 'program-2', majorCode: 'OTHER' }),
        }),
      });

      await expect(service.loadCycleForStudent(user, 'cycle-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('removeUnreferencedFiles', () => {
    it('keeps a paper file still linked by an application', async () => {
      achievementFileModel.countDocuments.mockResolvedValue(0);
      applicationModel.countDocuments.mockResolvedValue(1);
      await service.removeUnreferencedFiles(['file-1']);

      expect(fileModel.findById).not.toHaveBeenCalled();
    });
  });

  describe('updateApplicationStatus', () => {
    const reviewer: AuthUser = {
      createdAt: null,
      email: 'reviewer@example.com',
      facultyCodes: [],
      id: 'reviewer-1',
      institutionalCode: 'reviewer',
      majorCodes: [],
      name: 'Reviewer',
      programIds: ['program-1'],
      roleCodes: ['MAJOR_HEAD'],
    };

    it('overwrites an admitted result when the reviewer changes the decision to rejected', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'ADMITTED',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'APPROVED',
      };
      applicationModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(application) });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'UNDER_REVIEW' }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await service.updateApplicationStatus(reviewer, 'application-1', { status: 'REJECTED' });

      expect(application).toMatchObject({ result: 'NOT_ADMITTED', status: 'REJECTED' });
    });

    it('rejects a reviewer decision after results are finalized', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          evaluationCycleId: 'cycle-1',
          save: jest.fn().mockResolvedValue(undefined),
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'RESULT_READY' }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await expect(
        service.updateApplicationStatus(reviewer, 'application-1', { status: 'APPROVED' }),
      ).rejects.toMatchObject({
        response: { code: 'CYCLE_RESULTS_LOCKED' },
      });
    });

    it('rejects an achievement review after results are finalized', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ evaluationCycleId: 'cycle-1' }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'RESULT_READY' }),
      });

      (service as any).applicationAchievementModel = {
        findOne: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ reviewStatus: 'PENDING', save: jest.fn() }),
        }),
      };
      (service as any).studentAchievementModel = {
        findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      };

      await expect(
        service.updateAchievementReviewStatus(reviewer, 'application-1', 'achievement-1', {
          status: 'APPROVED',
        }),
      ).rejects.toMatchObject({
        response: { code: 'CYCLE_RESULTS_LOCKED' },
      });
    });
  });
});
