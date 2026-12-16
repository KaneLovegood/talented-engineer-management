import { ConflictException } from '@nestjs/common';
import type { ClientSession } from 'mongoose';

import { assertReviewRevisionMatch } from '../../../src/achievements/lib/review-guards';
import { ApplicationLockService } from '../../../src/achievements/services/application-lock.service';
import { ReviewDecisionService } from '../../../src/achievements/services/review-decision.service';
import { AppController } from '../../../src/app.controller';
import { RolesService } from '../../../src/roles/roles.service';

describe('Stage 5 — Production Readiness, Concurrency & Observability', () => {
  describe('1. RBAC Transaction & Standalone Fallback Safety', () => {
    let rolesService: RolesService;
    let mockRoleModel: any;
    let mockPermissionModel: any;
    let mockUserModel: any;
    let mockConnection: any;
    let mockSession: any;

    beforeEach(() => {
      mockRoleModel = {
        findOne: jest.fn(),
        updateOne: jest.fn(),
      };
      mockPermissionModel = {
        find: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) }),
      };
      mockUserModel = {
        countDocuments: jest.fn().mockResolvedValue(0),
      };
      mockSession = {
        withTransaction: jest.fn().mockImplementation(async (cb: () => Promise<void>) => cb()),
        endSession: jest.fn().mockResolvedValue(undefined),
      };
      mockConnection = {
        startSession: jest.fn().mockResolvedValue(mockSession),
      };

      rolesService = new RolesService(
        mockRoleModel,
        mockPermissionModel,
        mockUserModel,
        mockConnection,
      );
    });

    it('aborts transaction and closes session when embedded role save fails', async () => {
      const mockRole = {
        code: 'TEST_ROLE',
        name: 'Test Role',
        isSystem: false,
        permissionsConfigured: true,
        permissions: [],
        save: jest.fn().mockRejectedValue(new Error('Database write failure during role save')),
      };

      const findOneChain = {
        lean: jest.fn().mockResolvedValue(mockRole),
        then: (resolve: any) => resolve(mockRole),
      };
      mockRoleModel.findOne.mockReturnValue(findOneChain);

      await expect(
        rolesService.updateRolePermissions(
          'TEST_ROLE',
          { permissions: [{ permissionCode: 'PERM_1', scope: 'ALL' }] },
          { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as any,
        ),
      ).rejects.toThrow('Database write failure during role save');

      expect(mockSession.endSession).toHaveBeenCalled();
    });

    it('falls back to non-transactional execution gracefully when standalone MongoDB does not support replica set transactions', async () => {
      const standaloneConnection = {
        startSession: jest.fn().mockResolvedValue({
          withTransaction: jest
            .fn()
            .mockRejectedValue(
              new Error('Transaction numbers are only allowed on a replica set member or mongos'),
            ),
          endSession: jest.fn().mockResolvedValue(undefined),
        }),
      };

      const standaloneRolesService = new RolesService(
        mockRoleModel,
        mockPermissionModel,
        mockUserModel,
        standaloneConnection as any,
      );

      const mockRole = {
        code: 'TEST_ROLE',
        name: 'Test Role',
        isSystem: false,
        permissionsConfigured: true,
        permissions: [],
        save: jest.fn().mockResolvedValue(true),
      };

      const findOneChain = {
        lean: jest.fn().mockResolvedValue(mockRole),
        then: (resolve: any) => resolve(mockRole),
      };
      mockRoleModel.findOne.mockReturnValue(findOneChain);

      const result = await standaloneRolesService.updateRolePermissions(
        'TEST_ROLE',
        { permissions: [{ permissionCode: 'PERM_1', scope: 'ALL' }] },
        { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as any,
      );

      expect(result).toBeDefined();
      expect(result.code).toBe('TEST_ROLE');
    });
  });

  describe('2. Concurrency Serialization & Optimistic Locking', () => {
    let mockAppModel: any;
    let mockCycleModel: any;
    let mockRuleSetVersionModel: any;
    let mockConnection: any;
    let achievementsService: any;

    beforeEach(() => {
      mockAppModel = {
        findById: jest.fn(),
        updateOne: jest.fn(),
      };
      mockCycleModel = {
        findById: jest.fn(),
        updateOne: jest.fn(),
      };
      mockRuleSetVersionModel = {
        findById: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          session: jest.fn().mockReturnThis(),
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ criteria: [] }),
          }),
        }),
      };
      mockConnection = {
        startSession: jest.fn().mockResolvedValue({
          withTransaction: jest.fn().mockImplementation(async (cb: () => Promise<void>) => cb()),
          endSession: jest.fn().mockResolvedValue(undefined),
        }),
      };

      const getApplicationDetails = jest
        .fn()
        .mockResolvedValue({ id: 'app-id', status: 'APPROVED' });
      achievementsService = {
        applicationModel: mockAppModel,
        evaluationCycleModel: mockCycleModel,
        ruleSetVersionModel: mockRuleSetVersionModel,
        connection: mockConnection,
        canReviewProgram: jest.fn().mockResolvedValue(true),
        assertReviewCanProceed: jest.fn(),
        calculateCriterionScores: jest.fn().mockResolvedValue([]),
        getApplicationDetails,
      };

      achievementsService.lockCycleReview = (
        ApplicationLockService.prototype as any
      ).lockCycleReview.bind(achievementsService);
      achievementsService.assertReviewRevisionMatch = assertReviewRevisionMatch;
      const calculateCriterionScores = jest.fn().mockResolvedValue([]);
      achievementsService.reviewDecisions = new ReviewDecisionService(
        mockAppModel as never,
        mockCycleModel as never,
        mockRuleSetVersionModel as never,
        mockConnection as never,
        {} as never,
        { canReviewProgram: jest.fn().mockResolvedValue(true) } as never,
        { calculateCriterionScores } as never,
        new ApplicationLockService({} as never, mockCycleModel as never),
        {
          createSystemAdminReviewAudit: jest.fn().mockResolvedValue(undefined),
          recordApplicationTransition: jest.fn().mockResolvedValue({}),
          snapshotApplicationState: jest.fn().mockReturnValue({}),
        } as never,
        {
          getApplicationDetails,
        } as never,
      );
      achievementsService.calculateCriterionScores = calculateCriterionScores;
      achievementsService.updateApplicationStatus =
        achievementsService.reviewDecisions.updateApplicationStatus.bind(
          achievementsService.reviewDecisions,
        );
    });

    it('lockCycleReview acquires exclusive write lock by incrementing reviewRevision under transaction session', async () => {
      const mockSession = {} as ClientSession;
      mockCycleModel.updateOne.mockResolvedValue({ matchedCount: 1 });

      await achievementsService.lockCycleReview('cycle-123', mockSession);

      expect(mockCycleModel.updateOne).toHaveBeenCalledWith(
        {
          _id: 'cycle-123',
          applicationStartAt: { $lte: expect.any(Date) },
          status: 'IN_PROGRESS',
        },
        { $inc: { reviewRevision: 1 } },
        { session: mockSession },
      );
    });

    it('lockCycleReview throws ConflictException CYCLE_REVIEW_NOT_ACTIVE if cycle is not active', async () => {
      const mockSession = {} as ClientSession;
      mockCycleModel.updateOne.mockResolvedValue({ matchedCount: 0 });

      await expect(
        achievementsService.lockCycleReview('inactive-cycle', mockSession),
      ).rejects.toThrow(ConflictException);
    });

    it('simultaneous review transition conflicts are rejected with ConflictException when status is not allowed', async () => {
      const activeCycle = {
        _id: 'cycle-1',
        programId: 'prog-1',
        status: 'IN_PROGRESS',
        applicationStartAt: new Date(Date.now() - 100000),
      };
      mockCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(activeCycle),
      });
      mockCycleModel.updateOne.mockResolvedValue({ matchedCount: 1 });

      const currentApp = {
        _id: 'app-concurrent',
        evaluationCycleId: 'cycle-1',
        status: 'CLASS_ASSIGNED',
        decisionReason: 'Class assigned',
      };

      const chainableQuery = {
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(currentApp),
      };
      mockAppModel.findById.mockReturnValue(chainableQuery);

      await expect(
        achievementsService.updateApplicationStatus(
          { id: 'reviewer-2', roleCodes: ['REVIEWER'] } as any,
          'app-concurrent',
          { status: 'APPROVED', reason: 'Attempted overwrite' },
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('repeated review submission with identical decision is strictly idempotent (no duplicate transition)', async () => {
      const activeCycle = {
        _id: 'cycle-1',
        programId: 'prog-1',
        status: 'IN_PROGRESS',
        applicationStartAt: new Date(Date.now() - 100000),
      };
      mockCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(activeCycle),
      });
      mockCycleModel.updateOne.mockResolvedValue({ matchedCount: 1 });

      const currentApp = {
        _id: 'app-duplicate-req',
        evaluationCycleId: 'cycle-1',
        status: 'APPROVED',
        decisionReason: 'Meets all criteria',
      };

      const chainableQuery = {
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(currentApp),
      };
      mockAppModel.findById.mockReturnValue(chainableQuery);

      const result = await achievementsService.updateApplicationStatus(
        { id: 'reviewer-1', roleCodes: ['REVIEWER'] } as any,
        'app-duplicate-req',
        { status: 'APPROVED', reason: 'Meets all criteria' },
      );

      expect(achievementsService.calculateCriterionScores).not.toHaveBeenCalled();
      expect(result).toBeDefined();
      expect(achievementsService.getApplicationDetails).toHaveBeenCalled();
    });
  });

  describe('3. Observability & DB Health Reporting', () => {
    it('AppController.getHealth reports database: connected when connection.readyState is 1', () => {
      const mockConnectedConnection = { readyState: 1 } as any;
      const controller = new AppController(mockConnectedConnection);

      const health = controller.getHealth();

      expect(health.status).toBe('ok');
      expect(health.database).toBe('connected');
      expect(typeof health.uptime).toBe('number');
      expect(typeof health.timestamp).toBe('string');
    });

    it('AppController.getHealth reports database: disconnected when connection.readyState is 0', () => {
      const mockDisconnectedConnection = { readyState: 0 } as any;
      const controller = new AppController(mockDisconnectedConnection);

      const health = controller.getHealth();

      expect(health.status).toBe('ok');
      expect(health.database).toBe('disconnected');
    });

    it('AppController.getHealth omits database field when connection is not injected', () => {
      const controller = new AppController();

      const health = controller.getHealth();

      expect(health.status).toBe('ok');
      expect(health.database).toBeUndefined();
    });
  });
});
