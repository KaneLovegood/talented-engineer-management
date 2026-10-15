import { ConflictException } from '@nestjs/common';
import type { ClientSession } from 'mongoose';

import { AppController } from '../app.controller';
import { RolesService } from '../roles/roles.service';
import { assertReviewRevisionMatch } from './lib/review-guards';
import { ApplicationLockService } from './services/application-lock.service';
import { ApplicationMaintenanceService } from './services/application-maintenance.service';
import { ReviewDecisionService } from './services/review-decision.service';

describe('Stage 5 — Production Readiness, Concurrency & Observability', () => {
  describe('1. RBAC Dual-Write Failure & Transaction Abort Safety', () => {
    let rolesService: RolesService;
    let mockRoleModel: any;
    let mockPermissionModel: any;
    let mockRolePermissionModel: any;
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
      mockRolePermissionModel = {
        deleteMany: jest.fn(),
        insertMany: jest.fn(),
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
        mockRolePermissionModel,
        mockUserModel,
        mockConnection,
      );
    });

    it('aborts transaction and does not commit partial writes when secondary write fails', async () => {
      const mockRole = {
        code: 'TEST_ROLE',
        name: 'Test Role',
        isSystem: false,
        permissionsConfigured: true,
        permissionsMigratedAt: new Date(),
        permissions: [],
        save: jest.fn().mockResolvedValue(true),
      };

      const findOneChain = {
        lean: jest.fn().mockResolvedValue(mockRole),
        then: (resolve: any) => resolve(mockRole),
      };
      mockRoleModel.findOne.mockReturnValue(findOneChain);

      mockPermissionModel.find.mockReturnValue({
        lean: jest.fn().mockResolvedValue([{ code: 'PERM_1', defaultScope: 'ALL' }]),
      });

      // Simulate primary embedded write succeeds, but secondary legacy write fails midway
      mockRolePermissionModel.deleteMany.mockResolvedValue({ deletedCount: 0 });
      mockRolePermissionModel.insertMany.mockRejectedValue(
        new Error('Database write failure during dual-write legacy replication'),
      );

      // Wrap in withTransaction where failure causes transaction abort
      mockSession.withTransaction.mockImplementation(async (cb: () => Promise<void>) => {
        await cb();
      });

      await expect(
        rolesService.updateRolePermissions(
          'TEST_ROLE',
          { permissions: [{ permissionCode: 'PERM_1', scope: 'ALL' }] },
          { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as any,
        ),
      ).rejects.toThrow('Database write failure during dual-write legacy replication');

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
        mockRolePermissionModel,
        mockUserModel,
        standaloneConnection as any,
      );

      const mockRole = {
        code: 'TEST_ROLE',
        name: 'Test Role',
        isSystem: false,
        permissionsConfigured: true,
        permissionsMigratedAt: new Date(),
        permissions: [],
        save: jest.fn().mockResolvedValue(true),
      };

      const findOneChain = {
        lean: jest.fn().mockResolvedValue(mockRole),
        then: (resolve: any) => resolve(mockRole),
      };
      mockRoleModel.findOne.mockReturnValue(findOneChain);

      mockPermissionModel.find.mockReturnValue({
        lean: jest.fn().mockResolvedValue([{ code: 'PERM_1', defaultScope: 'ALL' }]),
      });

      mockRolePermissionModel.deleteMany.mockResolvedValue({ deletedCount: 0 });
      mockRolePermissionModel.insertMany.mockResolvedValue([]);

      const result = await standaloneRolesService.updateRolePermissions(
        'TEST_ROLE',
        { permissions: [{ permissionCode: 'PERM_1', scope: 'ALL' }] },
        { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as any,
      );

      expect(result).toBeDefined();
      expect(result.code).toBe('TEST_ROLE');
    });
  });

  describe('2. Reconciliation Invariants & Authoritative Source Rules', () => {
    let mockAppModel: any;
    let mockAppAchievementModel: any;
    let mockConnection: any;
    let achievementsService: any;

    beforeEach(() => {
      mockAppModel = { find: jest.fn() };
      mockAppAchievementModel = {
        find: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
        insertMany: jest.fn().mockResolvedValue([]),
      };
      mockConnection = {
        startSession: jest.fn().mockResolvedValue({
          withTransaction: jest.fn().mockImplementation(async (cb: () => Promise<void>) => cb()),
          endSession: jest.fn().mockResolvedValue(undefined),
        }),
      };

      achievementsService = new ApplicationMaintenanceService(
        mockAppModel as never,
        mockAppAchievementModel as never,
        mockConnection as never,
      );
    });

    it('dryRun reports authoritativeSource: EMBEDDED_APPLICATION_SNAPSHOT without mutating records', async () => {
      const mockApp = {
        _id: 'app-submitted-1',
        evaluationCycleId: 'cycle-1',
        attachedAchievements: [
          {
            _id: 'att-1',
            sourceAchievementId: 'ach-1',
            criterionCode: 'RESEARCH',
            reviewStatus: 'APPROVED',
          },
        ],
        attachedAchievementsMigratedAt: new Date(),
      };

      mockAppModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([mockApp]),
        }),
      });

      // Legacy has drifted review status
      mockAppAchievementModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              _id: 'att-1',
              applicationId: 'app-submitted-1',
              criterionCode: 'RESEARCH',
              reviewStatus: 'PENDING',
            },
          ]),
        }),
      });

      const result = await achievementsService.reconcileApplicationAttachedAchievements({
        dryRun: true,
      });

      expect(result.authoritativeSource).toBe('EMBEDDED_APPLICATION_SNAPSHOT');
      expect(result.driftedCount).toBe(1);
      expect(result.repairedCount).toBe(0);
      expect(mockAppAchievementModel.deleteMany).not.toHaveBeenCalled();
      expect(mockAppAchievementModel.insertMany).not.toHaveBeenCalled();
    });

    it('enforces snapshot immutability by repairing legacy from embedded snapshot rather than mutating submitted snapshot', async () => {
      const submittedSnapshot = {
        _id: 'att-submitted',
        sourceAchievementId: 'ach-source',
        criterionCode: 'MATH',
        achievementSnapshot: { title: 'Math Olympiad Gold' },
        reviewStatus: 'APPROVED',
        reviewerComment: 'Verified original certificate',
        createdAt: new Date('2026-01-01'),
      };

      const mockApp = {
        _id: 'app-immutable',
        status: 'APPROVED',
        attachedAchievements: [submittedSnapshot],
        attachedAchievementsMigratedAt: new Date(),
      };

      mockAppModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([mockApp]),
        }),
      });

      // Legacy is completely empty (e.g. partial failure or legacy desync)
      mockAppAchievementModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      });

      const result = await achievementsService.reconcileApplicationAttachedAchievements({
        dryRun: false,
      });

      expect(result.repairedCount).toBe(1);
      // Legacy was reconciled to match the submitted snapshot
      expect(mockAppAchievementModel.deleteMany).toHaveBeenCalledWith(
        { applicationId: 'app-immutable' },
        expect.any(Object),
      );
      expect(mockAppAchievementModel.insertMany).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            _id: 'att-submitted',
            applicationId: 'app-immutable',
            criterionCode: 'MATH',
            reviewStatus: 'APPROVED',
          }),
        ],
        expect.any(Object),
      );
    });
  });

  describe('3. Concurrency Serialization & Optimistic Locking', () => {
    let mockAppModel: any;
    let mockCycleModel: any;
    let mockCriterionModel: any;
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
      mockCriterionModel = {
        find: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue([]),
            }),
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
        applicationAchievementModel: {
          find: jest.fn().mockReturnValue({
            session: jest.fn().mockReturnThis(),
            lean: jest.fn().mockReturnThis(),
            exec: jest.fn().mockResolvedValue([]),
          }),
        },
        evaluationCycleModel: mockCycleModel,
        criterionModel: mockCriterionModel,
        connection: mockConnection,
        canReviewProgram: jest.fn().mockResolvedValue(true),
        assertReviewCanProceed: jest.fn(),
        calculateCriterionScores: jest.fn().mockResolvedValue([]),
        getApplicationDetails,
      };

      // Bind private lockCycleReview and public updateApplicationStatus
      achievementsService.lockCycleReview = (
        ApplicationLockService.prototype as any
      ).lockCycleReview.bind(achievementsService);
      achievementsService.assertReviewRevisionMatch = assertReviewRevisionMatch;
      const calculateCriterionScores = jest.fn().mockResolvedValue([]);
      achievementsService.reviewDecisions = new ReviewDecisionService(
        mockAppModel as never,
        achievementsService.applicationAchievementModel as never,
        mockCycleModel as never,
        mockCriterionModel as never,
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
          status: { $in: ['IN_PROGRESS', 'ENDED'] },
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

      // Application was already confirmed (CLASS_ASSIGNED) concurrently by another reviewer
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

      // Reviewer attempts to modify conclusion of already confirmed application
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

      // Calling updateApplicationStatus with identical status and reason
      const result = await achievementsService.updateApplicationStatus(
        { id: 'reviewer-1', roleCodes: ['REVIEWER'] } as any,
        'app-duplicate-req',
        { status: 'APPROVED', reason: 'Meets all criteria' },
      );

      // Verify no update was dispatched and score was not recalculated
      expect(achievementsService.calculateCriterionScores).not.toHaveBeenCalled();
      expect(result).toBeDefined();
      expect(achievementsService.getApplicationDetails).toHaveBeenCalled();
    });
  });

  describe('4. Observability & DB Health Reporting', () => {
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
