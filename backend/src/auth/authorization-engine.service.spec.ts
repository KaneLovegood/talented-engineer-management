import type { AuthUser } from './auth.types';
import { AuthorizationEngineService } from './authorization-engine.service';

describe('AuthorizationEngineService', () => {
  let service: AuthorizationEngineService;
  let mockDelegationModel: any;
  let mockRoleAssignmentModel: any;
  let mockRolePermissionModel: any;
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

    service = new AuthorizationEngineService(
      mockDelegationModel,
      mockRoleAssignmentModel,
      mockRolePermissionModel,
      mockProgramModel,
      mockMajorModel,
    );
  });

  it('should ALLOW SYSTEM_ADMINISTRATOR unconditionally for administrative operations', async () => {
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
      permissionCode: 'USER_CREATE',
      resource: 'USER',
      action: 'CREATE',
    });

    expect(res.allowed).toBe(true);
  });

  it('should DENY SYSTEM_ADMINISTRATOR from mutating business domain resources', async () => {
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

    expect(res.allowed).toBe(false);
    expect(res.reason).toContain('System Admin Mutation Ban');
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

    // Delegation has APPLICATION_REVIEW
    mockDelegationModel.findOne.mockReturnValue({
      lean: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          userId: 'coord-1',
          resourceType: 'PROGRAM',
          resourceId: 'FIT_SE_K18',
          permissions: ['APPLICATION_REVIEW', 'APPLICATION_SCORE'],
          status: 'ACTIVE',
        }),
      }),
    });

    const res = await service.evaluate({
      user: coordinator,
      permissionCode: 'APPLICATION_REVIEW',
      resource: 'APPLICATION',
      action: 'REVIEW',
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
      action: 'PUBLISH',
      context: {
        programCode: 'FIT_SE_K18',
      },
    });

    expect(publishRes.allowed).toBe(false);
  });

  it('should DENY student accessing another students application under OWN policy', async () => {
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

    // Student viewing own application
    const ownRes = await service.evaluate({
      user: student,
      permissionCode: 'APPLICATION_READ',
      resource: 'APPLICATION',
      action: 'READ',
      ownershipRequired: true,
      context: {
        studentId: 'student-123',
      },
    });
    expect(ownRes.allowed).toBe(true);

    // Student attempting to view another student's application
    const otherRes = await service.evaluate({
      user: student,
      permissionCode: 'APPLICATION_READ',
      resource: 'APPLICATION',
      action: 'READ',
      ownershipRequired: true,
      context: {
        studentId: 'student-999',
      },
    });
    expect(otherRes.allowed).toBe(false);
    expect(otherRes.reason).toContain('Ownership Policy');
  });
});
