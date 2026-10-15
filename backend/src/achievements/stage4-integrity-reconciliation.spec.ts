import { isRolePermissionsMigrated } from '../auth/schemas/role.schema';
import { RolesService } from '../roles/roles.service';
import { ApplicationMaintenanceService } from './services/application-maintenance.service';

describe('Stage 4 — Data Integrity & Dual-Write Reconciliation', () => {
  describe('RolesService Reconciliation & Transaction Safety', () => {
    let rolesService: RolesService;
    let mockRoleModel: any;
    let mockPermissionModel: any;
    let mockRolePermissionModel: any;
    let mockUserModel: any;
    let mockConnection: any;

    beforeEach(() => {
      mockRoleModel = {
        find: jest.fn(),
        findOne: jest.fn(),
        create: jest.fn(),
        updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
        deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
      };

      mockPermissionModel = {
        bulkWrite: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([]),
        }),
      };

      mockRolePermissionModel = {
        deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
        updateOne: jest.fn().mockResolvedValue({}),
        insertMany: jest.fn().mockResolvedValue([]),
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      };

      mockUserModel = {
        aggregate: jest.fn().mockResolvedValue([]),
        countDocuments: jest.fn().mockResolvedValue(0),
        findById: jest.fn(),
      };

      const mockSession = {
        withTransaction: jest.fn().mockImplementation(async (work: () => Promise<void>) => work()),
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

    it('detects unmigrated and drifted roles in dryRun mode without modifying database', async () => {
      const mockRoles = [
        {
          code: 'ROLE_IN_SYNC',
          permissionsMigratedAt: new Date(),
          permissionsConfigured: true,
          permissions: [{ permissionCode: 'READ', scope: 'ALL', scopes: ['ALL'] }],
          save: jest.fn(),
        },
        {
          code: 'ROLE_DRIFTED',
          permissionsMigratedAt: new Date(),
          permissionsConfigured: true,
          permissions: [{ permissionCode: 'READ', scope: 'ALL', scopes: ['ALL'] }],
          save: jest.fn(),
        },
        {
          code: 'ROLE_UNMIGRATED',
          permissionsMigratedAt: null,
          permissionsConfigured: false,
          permissions: [],
          save: jest.fn(),
        },
      ];

      mockRoleModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockRoles),
      });

      const mockLegacyPerms = [
        { roleCode: 'ROLE_IN_SYNC', permissionCode: 'READ', scope: 'ALL', scopes: ['ALL'] },
        // ROLE_DRIFTED has an extra permission in legacy table
        { roleCode: 'ROLE_DRIFTED', permissionCode: 'READ', scope: 'ALL', scopes: ['ALL'] },
        { roleCode: 'ROLE_DRIFTED', permissionCode: 'WRITE', scope: 'ALL', scopes: ['ALL'] },
      ];

      mockRolePermissionModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockLegacyPerms),
        }),
      });

      const result = await rolesService.reconcileRolePermissions({ dryRun: true });

      expect(result.totalRoles).toBe(3);
      expect(result.inSyncCount).toBe(1);
      expect(result.driftedCount).toBe(2);
      expect(result.repairedCount).toBe(0);
      expect(result.discrepancies).toEqual([
        {
          roleCode: 'ROLE_DRIFTED',
          issue: 'COUNT_MISMATCH',
          embeddedCount: 1,
          legacyCount: 2,
        },
        {
          roleCode: 'ROLE_UNMIGRATED',
          issue: 'UNMIGRATED_ROLE',
          embeddedCount: 0,
          legacyCount: 0,
        },
      ]);
      expect(mockRolePermissionModel.deleteMany).not.toHaveBeenCalled();
    });

    it('heals drifted role permissions when dryRun is false', async () => {
      const roleToHeal = {
        code: 'ROLE_DRIFTED',
        permissionsMigratedAt: new Date(),
        permissionsConfigured: true,
        permissions: [
          { permissionCode: 'READ', scope: 'ALL', scopes: ['ALL'] },
          { permissionCode: 'WRITE', scope: 'OWN', scopes: ['OWN'] },
        ],
        save: jest.fn().mockResolvedValue(true),
      };

      mockRoleModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([roleToHeal]),
      });

      mockRolePermissionModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]), // Missing legacy records
        }),
      });

      const result = await rolesService.reconcileRolePermissions({ dryRun: false });

      expect(result.driftedCount).toBe(1);
      expect(result.repairedCount).toBe(1);
      expect(mockRolePermissionModel.deleteMany).toHaveBeenCalled();
      expect(mockRolePermissionModel.insertMany).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ roleCode: 'ROLE_DRIFTED', permissionCode: 'READ' }),
          expect.objectContaining({ roleCode: 'ROLE_DRIFTED', permissionCode: 'WRITE' }),
        ]),
        expect.any(Object),
      );
      expect(roleToHeal.save).toHaveBeenCalled();
    });

    it('batch queries legacy permissions in backfillRoleEmbeddedPermissions using $in', async () => {
      const unmigratedRole1 = {
        code: 'ROLE_A',
        permissionsMigratedAt: null,
        permissionsConfigured: true,
        save: jest.fn().mockResolvedValue(true),
      };
      const unmigratedRole2 = {
        code: 'ROLE_B',
        permissionsMigratedAt: null,
        permissionsConfigured: true,
        save: jest.fn().mockResolvedValue(true),
      };

      mockRoleModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([unmigratedRole1, unmigratedRole2]),
      });

      mockRolePermissionModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            { roleCode: 'ROLE_A', permissionCode: 'VIEW', scope: 'ALL', scopes: ['ALL'] },
            { roleCode: 'ROLE_B', permissionCode: 'EDIT', scope: 'MAJOR', scopes: ['MAJOR'] },
          ]),
        }),
      });

      const result = await rolesService.backfillRoleEmbeddedPermissions();

      expect(result.migratedCount).toBe(2);
      expect(mockRolePermissionModel.find).toHaveBeenCalledWith({
        roleCode: { $in: ['ROLE_A', 'ROLE_B'] },
      });
      expect(isRolePermissionsMigrated(unmigratedRole1)).toBe(true);
      expect(isRolePermissionsMigrated(unmigratedRole2)).toBe(true);
    });
  });

  describe('AchievementsService Application Attached Reconciliation', () => {
    let mockAppModel: any;
    let mockAppAchievementModel: any;
    let mockConnection: any;
    let service: any;

    beforeEach(() => {
      mockAppModel = {
        find: jest.fn(),
      };
      mockAppAchievementModel = {
        find: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ deletedCount: 1 }),
        insertMany: jest.fn().mockResolvedValue([]),
      };
      const mockSession = {
        withTransaction: jest.fn().mockImplementation(async (work: () => Promise<void>) => work()),
        endSession: jest.fn().mockResolvedValue(undefined),
      };
      mockConnection = {
        startSession: jest.fn().mockResolvedValue(mockSession),
      };

      // Lightweight instance for reconciliation method testing
      service = {
        applicationModel: mockAppModel,
        applicationAchievementModel: mockAppAchievementModel,
        connection: mockConnection,
      };
      // Bind method from ApplicationMaintenanceService prototype
      service.reconcileApplicationAttachedAchievements =
        ApplicationMaintenanceService.prototype.reconcileApplicationAttachedAchievements.bind(
          service,
        );
    });

    it('detects count mismatch and review status drift in dryRun mode', async () => {
      const mockApps = [
        {
          _id: 'app-sync',
          evaluationCycleId: 'cycle-1',
          attachedAchievements: [
            {
              _id: 'row-1',
              sourceAchievementId: 'ach-1',
              criterionCode: 'ENG',
              reviewStatus: 'APPROVED',
            },
          ],
          attachedAchievementsMigratedAt: new Date(),
        },
        {
          _id: 'app-count-mismatch',
          evaluationCycleId: 'cycle-1',
          attachedAchievements: [
            {
              _id: 'row-2',
              sourceAchievementId: 'ach-2',
              criterionCode: 'MATH',
              reviewStatus: 'PENDING',
            },
          ],
          attachedAchievementsMigratedAt: new Date(),
        },
        {
          _id: 'app-status-mismatch',
          evaluationCycleId: 'cycle-1',
          attachedAchievements: [
            {
              _id: 'row-3',
              sourceAchievementId: 'ach-3',
              criterionCode: 'ENG',
              reviewStatus: 'APPROVED',
            },
          ],
          attachedAchievementsMigratedAt: new Date(),
        },
      ];

      mockAppModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockApps),
        }),
      });

      const mockLegacy = [
        {
          _id: 'row-1',
          applicationId: 'app-sync',
          criterionCode: 'ENG',
          reviewStatus: 'APPROVED',
        },
        // app-count-mismatch has 0 legacy rows
        // app-status-mismatch has different status in legacy
        {
          _id: 'row-3',
          applicationId: 'app-status-mismatch',
          criterionCode: 'ENG',
          reviewStatus: 'REJECTED',
        },
      ];

      mockAppAchievementModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockLegacy),
        }),
      });

      const result = await service.reconcileApplicationAttachedAchievements({ dryRun: true });

      expect(result.totalApplicationsChecked).toBe(3);
      expect(result.inSyncCount).toBe(1);
      expect(result.driftedCount).toBe(2);
      expect(result.repairedCount).toBe(0);
      expect(result.discrepancies).toEqual([
        {
          applicationId: 'app-count-mismatch',
          issue: 'COUNT_MISMATCH',
          attachedCount: 1,
          legacyCount: 0,
        },
        {
          applicationId: 'app-status-mismatch',
          issue: 'REVIEW_STATUS_MISMATCH',
          attachedCount: 1,
          legacyCount: 1,
        },
      ]);
      expect(mockAppAchievementModel.deleteMany).not.toHaveBeenCalled();
    });

    it('heals drifted application achievements inside transaction when dryRun is false', async () => {
      const mockApp = {
        _id: 'app-drift',
        attachedAchievements: [
          {
            _id: 'row-1',
            sourceAchievementId: 'ach-1',
            criterionCode: 'ENG',
            achievementSnapshot: { title: 'TOEFL' },
            reviewStatus: 'APPROVED',
            reviewerComment: 'Good',
            createdAt: new Date(),
          },
        ],
        attachedAchievementsMigratedAt: new Date(),
      };

      mockAppModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([mockApp]),
        }),
      });

      mockAppAchievementModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]), // Missing legacy records
        }),
      });

      const result = await service.reconcileApplicationAttachedAchievements({ dryRun: false });

      expect(result.driftedCount).toBe(1);
      expect(result.repairedCount).toBe(1);
      expect(mockAppAchievementModel.deleteMany).toHaveBeenCalledWith(
        { applicationId: 'app-drift' },
        expect.any(Object),
      );
      expect(mockAppAchievementModel.insertMany).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            _id: 'row-1',
            applicationId: 'app-drift',
            reviewStatus: 'APPROVED',
          }),
        ],
        expect.any(Object),
      );
    });
  });
});
