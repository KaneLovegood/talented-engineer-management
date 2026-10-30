import { ForbiddenException } from '@nestjs/common';

import { RolesService } from './roles.service';

describe('RolesService', () => {
  let service: RolesService;
  let mockRoleModel: any;
  let mockPermissionModel: any;
  let mockRolePermissionModel: any;
  let mockUserModel: any;

  beforeEach(() => {
    mockRoleModel = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      updateMany: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    };

    mockPermissionModel = {
      bulkWrite: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([]),
        }),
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
      countDocuments: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(0) }),
      find: jest.fn(),
      findById: jest.fn(),
    };

    service = new RolesService(
      mockRoleModel,
      mockPermissionModel,
      mockRolePermissionModel,
      mockUserModel,
    );
  });

  describe('backfillRoleEmbeddedPermissions', () => {
    it('backfills unmigrated roles and skips migrated roles', async () => {
      const mockUnmigratedRole = {
        code: 'TEST_UNMIGRATED',
        permissionsConfigured: true,
        permissions: undefined,
        permissionsMigratedAt: null,
        save: jest.fn().mockResolvedValue(true),
      };

      const mockMigratedRole = {
        code: 'TEST_MIGRATED',
        permissionsConfigured: true,
        permissions: [{ permissionCode: 'USER_READ', scope: 'ALL', scopes: ['ALL'] }],
        permissionsMigratedAt: new Date(),
        save: jest.fn().mockResolvedValue(true),
      };

      mockRoleModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([mockUnmigratedRole, mockMigratedRole]),
      });

      mockRolePermissionModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              permissionCode: 'PROGRAM_READ',
              scope: 'ALL',
              scopes: ['ALL'],
            },
          ]),
        }),
      });

      const result = await service.backfillRoleEmbeddedPermissions();

      expect(result.migratedCount).toBe(1);
      expect(mockUnmigratedRole.permissions).toEqual([
        { permissionCode: 'PROGRAM_READ', scope: 'ALL', scopes: ['ALL'] },
      ]);
      expect(mockUnmigratedRole.permissionsMigratedAt).toBeInstanceOf(Date);
      expect(mockUnmigratedRole.save).toHaveBeenCalled();
      expect(mockMigratedRole.save).not.toHaveBeenCalled();
    });
  });

  describe('listRoles', () => {
    it('reads embedded permissions directly without querying rolePermissionModel when migrated', async () => {
      mockRoleModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([
            {
              code: 'DEPARTMENT_STAFF',
              name: 'Staff',
              permissionsConfigured: true,
              permissionsMigratedAt: new Date(),
              permissions: [
                { permissionCode: 'USER_READ', scope: 'ALL', scopes: ['ALL'] },
                { permissionCode: 'PROGRAM_READ', scope: 'FACULTY', scopes: ['FACULTY'] },
              ],
            },
          ]),
        }),
      });

      mockUserModel.aggregate.mockResolvedValue([{ _id: 'DEPARTMENT_STAFF', count: 5 }]);

      const roles = await service.listRoles();

      expect(roles).toHaveLength(1);
      expect(roles[0].permissionCount).toBe(2);
      expect(roles[0].userCount).toBe(5);
      expect(mockRolePermissionModel.find).not.toHaveBeenCalled();
    });
  });

  describe('updateRolePermissions', () => {
    it('dual-writes both to role_permissions and embedded role.permissions', async () => {
      const mockRoleDoc = {
        code: 'CUSTOM_ROLE',
        permissionsConfigured: false,
        permissions: [],
        permissionsMigratedAt: null,
        save: jest.fn().mockResolvedValue(true),
      };

      mockRoleModel.findOne.mockResolvedValue(mockRoleDoc);

      // getRoleByCode mock response
      jest.spyOn(service, 'getRoleByCode').mockResolvedValue({
        code: 'CUSTOM_ROLE',
        name: 'Custom',
        permissions: [
          { permissionCode: 'CRITERIA_READ', scope: 'ALL' as any, scopes: ['ALL'] as any },
        ],
      } as any);

      await service.updateRolePermissions('CUSTOM_ROLE', {
        permissions: [
          {
            permissionCode: 'CRITERIA_READ',
            scope: 'ALL',
            scopes: ['ALL'],
          },
        ],
      });

      expect(mockRolePermissionModel.deleteMany).toHaveBeenCalledWith({ roleCode: 'CUSTOM_ROLE' });
      expect(mockRolePermissionModel.insertMany).toHaveBeenCalledWith([
        {
          roleCode: 'CUSTOM_ROLE',
          permissionCode: 'CRITERIA_READ',
          scope: 'ALL',
          scopes: ['ALL'],
        },
      ]);
      expect(mockRoleDoc.permissions).toEqual([
        {
          permissionCode: 'CRITERIA_READ',
          scope: 'ALL',
          scopes: ['ALL'],
        },
      ]);
      expect(mockRoleDoc.permissionsMigratedAt).toBeInstanceOf(Date);
      expect(mockRoleDoc.permissionsConfigured).toBe(true);
      expect(mockRoleDoc.save).toHaveBeenCalled();
    });
  });

  describe('listRoleMembers', () => {
    it('returns only the minimum member fields and scopes faculty administrators', async () => {
      mockRoleModel.findOne.mockReturnValue({
        lean: jest.fn().mockResolvedValue({ code: 'FACULTY_STAFF', name: 'Cán bộ khoa' }),
      });
      const exec = jest.fn().mockResolvedValue([
        {
          _id: { toString: () => 'member-1' },
          institutionalCode: 'gv001',
          institutionalEmail: 'gv001@iuh.edu.vn',
          name: 'Nguyễn Văn A',
          facultyCodes: ['FIT'],
          majorCodes: ['SE'],
          status: 'ACTIVE',
          passwordHash: 'must-not-leak',
        },
      ]);
      mockUserModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({ lean: jest.fn().mockReturnValue({ exec }) }),
            }),
          }),
        }),
      });
      mockUserModel.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(1) });

      const result = await service.listRoleMembers(
        'faculty_staff',
        {
          id: 'admin-1',
          roleCodes: ['FACULTY_ADMINISTRATOR'],
          facultyCodes: ['FIT'],
          majorCodes: [],
        } as any,
        { limit: 20, page: 1 },
      );

      expect(mockUserModel.find).toHaveBeenCalledWith({
        role: 'FACULTY_STAFF',
        facultyCodes: { $in: ['FIT'] },
      });
      expect(result.items).toEqual([
        {
          id: 'member-1',
          institutionalCode: 'gv001',
          name: 'Nguyễn Văn A',
          email: 'gv001@iuh.edu.vn',
          facultyCodes: ['FIT'],
          majorCodes: ['SE'],
          status: 'ACTIVE',
        },
      ]);
      expect(result.items[0]).not.toHaveProperty('passwordHash');
      expect(result.pagination.total).toBe(1);
    });

    it('rejects protected roles before querying members', async () => {
      await expect(
        service.listRoleMembers('STUDENT', {
          id: 'admin-1',
          roleCodes: ['SYSTEM_ADMINISTRATOR'],
          facultyCodes: [],
          majorCodes: [],
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockUserModel.find).not.toHaveBeenCalled();
    });
  });
});
