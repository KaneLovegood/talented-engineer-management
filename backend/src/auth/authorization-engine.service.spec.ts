import type { AuthUser } from './auth.types';
import { AuthorizationEngineService } from './authorization-engine.service';

describe('AuthorizationEngineService', () => {
  let service: AuthorizationEngineService;
  let mockDelegationModel: any;
  let mockRoleAssignmentModel: any;
  let mockRolePermissionModel: any;
  let mockRoleModel: any;
  let mockProgramModel: any;
  let mockMajorModel: any;

  beforeEach(() => {
    mockDelegationModel = {
      findOne: jest.fn(),
    };
    mockRoleAssignmentModel = {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      }),
      findOne: jest.fn(),
    };
    mockRolePermissionModel = {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      }),
    };
    mockProgramModel = {
      findOne: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockImplementation(() =>
            Promise.resolve({
              code: 'FIT_SE_K18',
              majorCode: 'SE',
              facultyCode: 'FIT',
            }),
          ),
        }),
      }),
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockImplementation(() =>
              Promise.resolve([
                {
                  _id: 'FIT_SE_K18',
                  code: 'FIT_SE_K18',
                  majorCode: 'SE',
                  facultyCode: 'FIT',
                },
              ]),
            ),
          }),
        }),
      }),
    };
    mockMajorModel = {
      findOne: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockImplementation(() =>
            Promise.resolve({
              code: 'SE',
              facultyCode: 'FIT',
            }),
          ),
        }),
      }),
    };
    mockRoleModel = {
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      }),
      findOne: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      }),
    };

    service = new AuthorizationEngineService(
      mockDelegationModel,
      mockRoleAssignmentModel,
      mockRolePermissionModel,
      mockRoleModel,
      mockProgramModel,
      mockMajorModel,
    );
  });

  it('should ALLOW SYSTEM_ADMINISTRATOR unconditionally', async () => {
    const adminUser: AuthUser = {
      id: 'admin-1',
      name: 'System Admin',
      email: 'admin@iuh.edu.vn',
      institutionalCode: 'ADMIN01',
      roleCodes: ['SYSTEM_ADMINISTRATOR'],
      facultyCodes: [],
      majorCodes: [],
      programIds: [],
      createdAt: null,
    };

    const res = await service.evaluate({
      user: adminUser,
      permissionCode: 'PROGRAM_CREATE',
      resource: 'PROGRAM',
      action: 'CREATE',
    });

    expect(res.allowed).toBe(true);
  });

  it('should DENY when user lacks base permission for their role', async () => {
    const facultyAdmin: AuthUser = {
      id: 'fa-1',
      name: 'Faculty Admin',
      email: 'fa@iuh.edu.vn',
      institutionalCode: 'FA01',
      roleCodes: ['FACULTY_ADMINISTRATOR'],
      facultyCodes: ['FIT'],
      majorCodes: [],
      programIds: [],
      createdAt: null,
    };

    // FACULTY_ADMINISTRATOR must NOT have PROGRAM_CREATE
    const res = await service.evaluate({
      user: facultyAdmin,
      permissionCode: 'PROGRAM_CREATE',
      resource: 'PROGRAM',
      action: 'CREATE',
    });

    expect(res.allowed).toBe(false);
    expect(res.reason).toContain('không có quyền cơ sở');
  });

  it('allows a directly assigned account permission within the user scope', async () => {
    const facultyAdmin: AuthUser = {
      id: 'fa-direct-1',
      name: 'Faculty Admin',
      email: 'fa@iuh.edu.vn',
      institutionalCode: 'FA01',
      roleCodes: ['FACULTY_ADMINISTRATOR'],
      facultyCodes: ['FIT'],
      majorCodes: [],
      programIds: [],
      directPermissions: ['PROGRAM_CREATE'],
      createdAt: null,
    };

    const result = await service.evaluate({
      user: facultyAdmin,
      permissionCode: 'PROGRAM_CREATE',
      resource: 'PROGRAM',
      action: 'CREATE',
    });

    expect(result.allowed).toBe(true);
  });

  it('inherits current role permissions and applies account grants and revocations', async () => {
    mockRoleModel.find.mockReturnValue({
      lean: () => ({
        exec: async () => [
          {
            code: 'FACULTY_ADMINISTRATOR',
            isSystem: false,
            permissionsConfigured: true,
            permissionsMigratedAt: new Date(),
            permissions: [{ permissionCode: 'USER_READ' }, { permissionCode: 'USER_UPDATE' }],
          },
        ],
      }),
    });
    const account: AuthUser = {
      id: 'fa-overrides-1',
      name: 'Faculty Admin',
      email: 'fa@iuh.edu.vn',
      institutionalCode: 'FA01',
      roleCodes: ['FACULTY_ADMINISTRATOR'],
      facultyCodes: ['FIT'],
      majorCodes: [],
      programIds: [],
      permissionGrants: ['PROGRAM_READ'],
      permissionRevocations: ['USER_UPDATE'],
      createdAt: null,
    };

    const permissions = await service.resolveBasePermissions(account);

    expect(permissions).toContain('USER_READ');
    expect(permissions).toContain('PROGRAM_READ');
    expect(permissions).not.toContain('USER_UPDATE');
  });

  it('should ALLOW Major Head for programs within assigned major scope', async () => {
    const majorHead: AuthUser = {
      id: 'mh-1',
      name: 'Major Head SE',
      email: 'mh@iuh.edu.vn',
      institutionalCode: 'MH01',
      roleCodes: ['MAJOR_HEAD'],
      facultyCodes: ['FIT'],
      majorCodes: ['SE'],
      programIds: [],
      createdAt: null,
    };

    // Major head editing a program in SE
    const res = await service.evaluate({
      user: majorHead,
      permissionCode: 'PROGRAM_UPDATE',
      resource: 'PROGRAM',
      action: 'UPDATE',
      context: {
        programCode: 'FIT_SE_K18',
        majorCode: 'SE',
        facultyCode: 'FIT',
      },
    });

    expect(res.allowed).toBe(true);
  });

  it('should DENY Major Head when accessing a program outside assigned major scope', async () => {
    const majorHead: AuthUser = {
      id: 'mh-1',
      name: 'Major Head SE',
      email: 'mh@iuh.edu.vn',
      institutionalCode: 'MH01',
      roleCodes: ['MAJOR_HEAD'],
      facultyCodes: ['FIT'],
      majorCodes: ['SE'],
      programIds: [],
      createdAt: null,
    };

    // Major head trying to edit program in CE (different major)
    const res = await service.evaluate({
      user: majorHead,
      permissionCode: 'PROGRAM_UPDATE',
      resource: 'PROGRAM',
      action: 'UPDATE',
      context: {
        programCode: 'FIT_CE_K18',
        majorCode: 'CE',
        facultyCode: 'FIT',
      },
    });

    expect(res.allowed).toBe(false);
    expect(res.reason).toContain('ngoài phạm vi phân cấp');
  });

  it('should enforce Intersection Rule on Coordinator Delegation', async () => {
    const coordinator: AuthUser = {
      id: 'coord-1',
      name: 'Coordinator',
      email: 'coord@iuh.edu.vn',
      institutionalCode: 'COORD01',
      roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
      facultyCodes: ['FIT'],
      majorCodes: ['SE'],
      programIds: ['FIT_SE_K18'],
      createdAt: null,
    };

    // Delegation has PROGRAM_CYCLE_APPROVE
    mockDelegationModel.findOne.mockReturnValue({
      lean: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          userId: 'coord-1',
          resourceType: 'PROGRAM',
          resourceId: 'FIT_SE_K18',
          permissions: ['PROGRAM_CYCLE_APPROVE'],
          status: 'ACTIVE',
        }),
      }),
    });

    const res = await service.evaluate({
      user: coordinator,
      permissionCode: 'PROGRAM_CYCLE_APPROVE',
      resource: 'PROGRAM_CYCLE',
      action: 'APPROVE',
      context: {
        programCode: 'FIT_SE_K18',
      },
    });

    expect(res.allowed).toBe(true);

    // If delegation fraudulently contained CRITERIA_PUBLISH (which is NOT in Coordinator Base Permissions)
    mockDelegationModel.findOne.mockReturnValue({
      lean: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          userId: 'coord-1',
          resourceType: 'PROGRAM',
          resourceId: 'FIT_SE_K18',
          permissions: ['CRITERIA_PUBLISH'],
          status: 'ACTIVE',
        }),
      }),
    });

    const publishRes = await service.evaluate({
      user: coordinator,
      permissionCode: 'CRITERIA_PUBLISH',
      resource: 'CRITERIA',
      action: 'APPROVE',
      context: {
        programCode: 'FIT_SE_K18',
      },
    });

    expect(publishRes.allowed).toBe(false);
  });

  it('should DENY student accessing another students achievement under OWN policy', async () => {
    const student: AuthUser = {
      id: 'student-123',
      name: 'Student A',
      email: 'student@iuh.edu.vn',
      institutionalCode: '20010001',
      roleCodes: ['STUDENT'],
      facultyCodes: [],
      majorCodes: [],
      programIds: [],
      createdAt: null,
    };

    // Student viewing own achievement
    const ownRes = await service.evaluate({
      user: student,
      permissionCode: 'ACHIEVEMENT_READ',
      resource: 'ACHIEVEMENT',
      action: 'READ',
      ownershipRequired: true,
      context: {
        studentId: 'student-123',
      },
    });
    expect(ownRes.allowed).toBe(true);

    // Student attempting to view another student's achievement
    const otherRes = await service.evaluate({
      user: student,
      permissionCode: 'ACHIEVEMENT_READ',
      resource: 'ACHIEVEMENT',
      action: 'READ',
      ownershipRequired: true,
      context: {
        studentId: 'student-999',
      },
    });
    expect(otherRes.allowed).toBe(false);
    expect(otherRes.reason).toContain('Ownership Policy');
  });

  it('should resolve hierarchical scope when context provides programId', async () => {
    mockProgramModel.findById = jest.fn().mockReturnValue({
      lean: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'prog-se-18',
          code: 'KSTN-SE-K18',
          majorCode: 'SE',
          facultyCode: 'FIT',
        }),
      }),
    });

    const majorHead: AuthUser = {
      id: 'mh-se',
      name: 'Major Head SE',
      email: 'mh.se@iuh.edu.vn',
      institutionalCode: 'MH01',
      roleCodes: ['MAJOR_HEAD'],
      facultyCodes: ['FIT'],
      majorCodes: ['SE'],
      programIds: [],
      createdAt: null,
    };

    const resAllowed = await service.evaluate({
      user: majorHead,
      permissionCode: 'PROGRAM_UPDATE',
      resource: 'PROGRAM',
      action: 'UPDATE',
      context: { programId: 'prog-se-18' },
    });
    expect(resAllowed.allowed).toBe(true);

    const otherMajorHead: AuthUser = {
      id: 'mh-cs',
      name: 'Major Head CS',
      email: 'mh.cs@iuh.edu.vn',
      institutionalCode: 'MH02',
      roleCodes: ['MAJOR_HEAD'],
      facultyCodes: ['FIT'],
      majorCodes: ['CS'],
      programIds: [],
      createdAt: null,
    };

    const resDenied = await service.evaluate({
      user: otherMajorHead,
      permissionCode: 'PROGRAM_UPDATE',
      resource: 'PROGRAM',
      action: 'UPDATE',
      context: { programId: 'prog-se-18' },
    });
    expect(resDenied.allowed).toBe(false);
    expect(resDenied.reason).toContain('Hierarchical Scope');
  });

  describe('resolveBasePermissions with embedded permissions', () => {
    it('returns embedded permissions directly for migrated roles without querying role_permissions', async () => {
      const user: AuthUser = {
        id: 'user-1',
        name: 'Staff Member',
        email: 'staff@iuh.edu.vn',
        institutionalCode: 'ST01',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
        facultyCodes: ['FIT'],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      mockRoleModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              code: 'FACULTY_ADMINISTRATOR',
              permissionsConfigured: true,
              permissionsMigratedAt: new Date(),
              permissions: [{ permissionCode: 'USER_READ', scope: 'ALL', scopes: ['ALL'] }],
            },
          ]),
        }),
      });

      const perms = await service.resolveBasePermissions(user);

      expect(perms).toEqual(['USER_READ']);
      expect(mockRolePermissionModel.find).not.toHaveBeenCalled();
    });

    it('never falls back to legacy or static defaults when migrated role has permissions: [] (revocation preserved)', async () => {
      const user: AuthUser = {
        id: 'mh-user',
        name: 'Major Head Revoked',
        email: 'revoked@iuh.edu.vn',
        institutionalCode: 'MH09',
        roleCodes: ['MAJOR_HEAD'],
        facultyCodes: ['FIT'],
        majorCodes: ['SE'],
        programIds: [],
        createdAt: null,
      };

      mockRoleModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              code: 'MAJOR_HEAD',
              permissionsConfigured: true,
              permissionsMigratedAt: new Date(),
              permissions: [], // explicitly empty/revoked
            },
          ]),
        }),
      });

      const perms = await service.resolveBasePermissions(user);

      // Must be empty: no static default fallback, no legacy query
      expect(perms).toEqual([]);
      expect(mockRolePermissionModel.find).not.toHaveBeenCalled();
    });

    it('falls back to legacy rolePermissionModel when role is unmigrated (permissionsMigratedAt is null)', async () => {
      const user: AuthUser = {
        id: 'legacy-user',
        name: 'Legacy User',
        email: 'legacy@iuh.edu.vn',
        institutionalCode: 'LG01',
        roleCodes: ['FACULTY_LEADERSHIP_REPRESENTATIVE'],
        facultyCodes: ['FIT'],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      mockRoleModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              code: 'FACULTY_LEADERSHIP_REPRESENTATIVE',
              permissionsConfigured: true,
              permissionsMigratedAt: null,
              permissions: undefined,
            },
          ]),
        }),
      });

      mockRolePermissionModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              roleCode: 'FACULTY_LEADERSHIP_REPRESENTATIVE',
              permissionCode: 'LEGACY_ACTION',
              scope: 'ALL',
            },
          ]),
        }),
      });

      const perms = await service.resolveBasePermissions(user);

      expect(perms).toEqual(['LEGACY_ACTION']);
      expect(mockRolePermissionModel.find).toHaveBeenCalledWith({
        roleCode: 'FACULTY_LEADERSHIP_REPRESENTATIVE',
      });
    });

    it('aggregates embedded permissions from multiple assigned roles', async () => {
      const user: AuthUser = {
        id: 'multi-role-user',
        name: 'Multi Role User',
        email: 'multi@iuh.edu.vn',
        institutionalCode: 'MR01',
        roleCodes: ['ACADEMIC_AFFAIRS_REPRESENTATIVE', 'SCHOOL_LEADERSHIP'],
        facultyCodes: ['FIT'],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      mockRoleModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              code: 'ACADEMIC_AFFAIRS_REPRESENTATIVE',
              permissionsConfigured: true,
              permissionsMigratedAt: new Date(),
              permissions: [{ permissionCode: 'PERM_1', scope: 'ALL', scopes: ['ALL'] }],
            },
            {
              code: 'SCHOOL_LEADERSHIP',
              permissionsConfigured: true,
              permissionsMigratedAt: new Date(),
              permissions: [{ permissionCode: 'PERM_2', scope: 'FACULTY', scopes: ['FACULTY'] }],
            },
          ]),
        }),
      });

      const perms = await service.resolveBasePermissions(user);

      expect(perms).toContain('PERM_1');
      expect(perms).toContain('PERM_2');
      expect(mockRolePermissionModel.find).not.toHaveBeenCalled();
    });

    it('always includes base permissions for SYSTEM_ADMINISTRATOR', async () => {
      const user: AuthUser = {
        id: 'admin-user',
        name: 'Sys Admin',
        email: 'admin@iuh.edu.vn',
        institutionalCode: 'SA01',
        roleCodes: ['SYSTEM_ADMINISTRATOR'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      mockRoleModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      });

      const perms = await service.resolveBasePermissions(user);

      expect(perms).toContain('USER_READ');
      expect(perms).toContain('ROLE_UPDATE');
    });

    it('respects DB configured permissions for system role KSTN_PROGRAM_COORDINATOR and does not force stale ROLE_BASE_PERMISSIONS', async () => {
      const user: AuthUser = {
        id: 'coord-user',
        name: 'Coordinator User',
        email: 'kstn-coordinator.demo@iuh.edu.vn',
        institutionalCode: 'COORD01',
        roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
        facultyCodes: ['FIT'],
        majorCodes: ['SE'],
        programIds: [],
        createdAt: null,
      };

      mockRoleModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              code: 'KSTN_PROGRAM_COORDINATOR',
              isSystem: true,
              permissionsConfigured: true,
              permissionsMigratedAt: new Date(),
              permissions: [{ permissionCode: 'PROGRAM_READ', scope: 'MAJOR', scopes: ['MAJOR'] }],
            },
          ]),
        }),
      });

      const perms = await service.resolveBasePermissions(user);

      expect(perms).toContain('PROGRAM_READ');
      expect(perms).not.toContain('CRITERIA_CREATE');
      expect(perms).not.toContain('CRITERIA_UPDATE');
      expect(perms).not.toContain('CRITERIA_DELETE');
    });

    it('falls back to ROLE_BASE_PERMISSIONS for system roles when permissions are not configured', async () => {
      const user: AuthUser = {
        id: 'coord-user',
        name: 'Coordinator User',
        email: 'kstn-coordinator.demo@iuh.edu.vn',
        institutionalCode: 'COORD01',
        roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
        facultyCodes: ['FIT'],
        majorCodes: ['SE'],
        programIds: [],
        createdAt: null,
      };

      mockRoleModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              code: 'KSTN_PROGRAM_COORDINATOR',
              isSystem: true,
              permissionsConfigured: false,
              permissionsMigratedAt: new Date(),
              permissions: [],
            },
          ]),
        }),
      });

      const perms = await service.resolveBasePermissions(user);

      expect(perms).toContain('PROGRAM_READ');
      expect(perms).toContain('CRITERIA_CREATE');
      expect(perms).toContain('CRITERIA_UPDATE');
      expect(perms).toContain('CRITERIA_DELETE');
    });

    it('filters out disabled and expired secondary role assignments in resolveBasePermissions', async () => {
      const user: AuthUser = {
        id: 'user-with-assignments',
        name: 'User With Assignments',
        email: 'user@iuh.edu.vn',
        institutionalCode: 'UWA01',
        roleCodes: ['STUDENT'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      mockRoleAssignmentModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      });

      await service.resolveBasePermissions(user);

      expect(mockRoleAssignmentModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-with-assignments',
          status: 'ACTIVE',
          validFrom: expect.objectContaining({ $lte: expect.any(Date) }),
          $or: expect.arrayContaining([
            { validTo: null },
            { validTo: { $exists: false } },
            { validTo: { $gte: expect.any(Date) } },
          ]),
        }),
      );
    });

    it('returns empty scopes (fail-closed) when role requires FACULTY scope but user has no facultyCodes', async () => {
      const user: AuthUser = {
        id: 'faculty-admin',
        name: 'Faculty Admin',
        email: 'faculty@iuh.edu.vn',
        institutionalCode: 'FA01',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      mockRoleModel.find.mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest
              .fn()
              .mockResolvedValue([{ code: 'FACULTY_ADMINISTRATOR', scopeType: 'FACULTY' }]),
          }),
        }),
      });

      const scopes = await service.resolveUserScopes(user);
      expect(scopes).toEqual([]);
    });

    it('returns empty scopes (fail-closed) when role requires MAJOR scope but user has no majorCodes', async () => {
      const user: AuthUser = {
        id: 'major-head',
        name: 'Major Head',
        email: 'major@iuh.edu.vn',
        institutionalCode: 'MH01',
        roleCodes: ['MAJOR_HEAD'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      mockRoleModel.find.mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([{ code: 'MAJOR_HEAD', scopeType: 'MAJOR' }]),
          }),
        }),
      });

      const scopes = await service.resolveUserScopes(user);
      expect(scopes).toEqual([]);
    });
  });
});
