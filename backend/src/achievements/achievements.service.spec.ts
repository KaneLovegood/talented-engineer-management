import { ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { AchievementsService } from './achievements.service';

jest.mock('uuid', () => ({ v7: () => 'test-uuid-v7' }));

describe('AchievementsService Logic', () => {
  let service: AchievementsService;
  let authUserModel: any;
  let evaluationCycleModel: any;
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
      findOne: jest.fn(),
    };
    programModel = {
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
      {} as never,
      {} as never,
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
});
