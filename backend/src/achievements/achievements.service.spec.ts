import { BadRequestException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { AchievementsService } from './achievements.service';

jest.mock('uuid', () => ({ v7: () => 'test-uuid-v7' }));

describe('AchievementsService Logic', () => {
  let service: AchievementsService;
  let authUserModel: any;
  let evaluationCycleModel: any;
  let ruleSetModel: any;
  let ruleSetVersionModel: any;
  let programModel: any;
  let criterionModel: any;

  beforeEach(() => {
    authUserModel = {
      findOne: jest.fn(),
    };
    evaluationCycleModel = {
      findOne: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      }),
      findOneAndUpdate: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          name: 'Đợt xét tuyển',
          type: 'ADMISSION',
          applicationStartAt: new Date(),
          applicationEndAt: new Date(),
        }),
      }),
    };
    ruleSetModel = {
      find: jest.fn().mockReturnValue({
        distinct: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(['ruleset-1']),
        }),
      }),
      findById: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: 'ruleset-1', programId: 'program-1', majorCode: 'CS' }),
        }),
      }),
    };
    ruleSetVersionModel = {
      findOne: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: 'version-1', scoringRuleSetId: 'ruleset-1' }),
        }),
      }),
      findById: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: 'version-1', scoringRuleSetId: 'ruleset-1', versionNumber: 1 }),
        }),
      }),
    };
    programModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ _id: 'program-1', majorCode: 'CS' }),
          }),
        }),
      }),
    };
    criterionModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([{ _id: 'crit-1', code: 'CS_RESEARCH' }]),
          }),
        }),
      }),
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
      {} as never,
      {} as never,
      evaluationCycleModel as never,
      programModel as never,
      criterionModel as never,
      ruleSetModel as never,
      ruleSetVersionModel as never,
      {} as never,
      {} as never,
      configService as never,
      authUserModel as never,
    );
  });

  describe('ensureActiveCycle constraints', () => {
    const user: AuthUser = {
      id: 'student-1',
      name: 'Student',
      email: 'student@example.com',
      institutionalCode: 'student',
      roleCodes: ['STUDENT'],
      facultyCodes: [],
      majorCodes: [],
      programIds: [],
      createdAt: null,
    };

    it('should throw BadRequestException if Major Head is not assigned', async () => {
      authUserModel.findOne
        .mockReturnValueOnce({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue(null), // Major Head count
          }),
        })
        .mockReturnValueOnce({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ id: 'coord-1' }), // Coordinator count
          }),
        });

      await expect(service.getActiveCycle(user)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if Coordinator is not assigned', async () => {
      authUserModel.findOne
        .mockReturnValueOnce({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ id: 'mh-1' }), // Major Head count
          }),
        })
        .mockReturnValueOnce({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue(null), // Coordinator count
          }),
        });

      await expect(service.getActiveCycle(user)).rejects.toThrow(BadRequestException);
    });

    it('should succeed and create cycle if both Major Head and Coordinator are assigned', async () => {
      authUserModel.findOne
        .mockReturnValueOnce({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ id: 'mh-1' }), // Major Head count
          }),
        })
        .mockReturnValueOnce({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ id: 'coord-1' }), // Coordinator count
          }),
        });

      const cycle = await service.getActiveCycle(user);
      expect(cycle).toBeDefined();
      expect(cycle.id).toBe('cycle-1');
    });
  });
});
