import { ForbiddenException } from '@nestjs/common';

import { migrateStudentAndProposalPermissions } from '../../../src/roles/rbac-permission-migration.util';
import { RolesService } from '../../../src/roles/roles.service';

describe('RolesService', () => {
  let service: RolesService;
  let mockRoleModel: any;
  let mockPermissionModel: any;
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

    mockUserModel = {
      aggregate: jest.fn().mockResolvedValue([]),
      countDocuments: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(0) }),
      find: jest.fn(),
      findById: jest.fn(),
    };

    service = new RolesService(mockRoleModel, mockPermissionModel, mockUserModel);
  });

  describe('listRoles', () => {
    it('reads embedded permissions directly from RoleEntity', async () => {
      mockRoleModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([
            {
              code: 'DEPARTMENT_STAFF',
              name: 'Staff',
              permissionsConfigured: true,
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
    });
  });

  describe('updateRolePermissions', () => {
    it('saves embedded permissions directly on role.permissions', async () => {
      const mockRoleDoc = {
        code: 'CUSTOM_ROLE',
        permissionsConfigured: false,
        permissions: [],
        save: jest.fn().mockResolvedValue(true),
      };

      mockRoleModel.findOne.mockResolvedValue(mockRoleDoc);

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

      expect(mockRoleDoc.permissions).toEqual([
        {
          permissionCode: 'CRITERIA_READ',
          scope: 'ALL',
          scopes: ['ALL'],
        },
      ]);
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

  describe('migrateStudentAndProposalPermissions', () => {
    it('migrates legacy PROGRAM_APPROVE and performs one-time backfill for STUDENT and PROPOSAL', async () => {
      const aaRole = {
        code: 'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        permissions: [
          { permissionCode: 'PROGRAM_APPROVE', scope: 'ALL', scopes: ['ALL'] },
          { permissionCode: 'MAJOR_READ', scope: 'ALL', scopes: ['ALL'] },
          { permissionCode: 'PROGRAM_CYCLE_READ', scope: 'ALL', scopes: ['ALL'] },
        ],
        save: jest.fn().mockResolvedValue(true),
        scopeType: 'ALL',
      };
      const majorHeadRole = {
        code: 'MAJOR_HEAD',
        permissions: [
          { permissionCode: 'MAJOR_READ', scope: 'MAJOR', scopes: ['MAJOR'] },
          { permissionCode: 'PROGRAM_CYCLE_READ', scope: 'MAJOR', scopes: ['MAJOR'] },
        ],
        save: jest.fn().mockResolvedValue(true),
        scopeType: 'MAJOR',
      };
      mockRoleModel.find
        .mockResolvedValueOnce([aaRole])
        .mockResolvedValueOnce([aaRole, majorHeadRole]);
      mockUserModel.updateMany = jest.fn().mockResolvedValue({ modifiedCount: 0 });

      const changed = await migrateStudentAndProposalPermissions({
        hadProposalCatalog: false,
        hadStudentCatalog: false,
        roleModel: mockRoleModel,
        userModel: mockUserModel,
      });

      expect(changed).toBe(true);
      expect(aaRole.permissions.map((p) => p.permissionCode)).toEqual(
        expect.arrayContaining(['PROPOSAL_READ', 'PROPOSAL_APPROVE', 'STUDENT_READ']),
      );
      expect(aaRole.permissions.map((p) => p.permissionCode)).not.toContain('PROGRAM_APPROVE');
      expect(majorHeadRole.permissions.map((p) => p.permissionCode)).toEqual(
        expect.arrayContaining([
          'STUDENT_READ',
          'STUDENT_CREATE',
          'STUDENT_UPDATE',
          'STUDENT_DELETE',
          'PROPOSAL_READ',
          'PROPOSAL_CREATE',
        ]),
      );
    });

    it('does not re-grant revoked STUDENT or PROPOSAL permissions after catalogs already exist', async () => {
      mockRoleModel.find.mockResolvedValueOnce([]);
      mockUserModel.updateMany = jest.fn().mockResolvedValue({ modifiedCount: 0 });

      const changed = await migrateStudentAndProposalPermissions({
        hadProposalCatalog: true,
        hadStudentCatalog: true,
        roleModel: mockRoleModel,
        userModel: mockUserModel,
      });

      expect(changed).toBe(false);
      expect(mockRoleModel.find).toHaveBeenCalledTimes(1);
    });
  });
});
