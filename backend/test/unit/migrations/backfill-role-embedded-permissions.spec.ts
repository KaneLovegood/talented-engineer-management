import { runBackfillRoleEmbeddedPermissions } from '../../../src/migrations/backfill-role-embedded-permissions';

describe('backfillRoleEmbeddedPermissions migration', () => {
  it('correctly migrates unmigrated roles and skips already migrated roles', async () => {
    const roles = [
      {
        _id: 'role-1',
        code: 'TEST_UNMIGRATED',
        permissionsConfigured: true,
      },
      {
        _id: 'role-2',
        code: 'TEST_MIGRATED',
        permissions: [{ permissionCode: 'USER_READ', scope: 'ALL', scopes: ['ALL'] }],
        permissionsMigratedAt: new Date(),
        permissionsConfigured: true,
      },
    ];

    const rolePermissions = [
      {
        roleCode: 'TEST_UNMIGRATED',
        permissionCode: 'PROGRAM_READ',
        scope: 'FACULTY',
        scopes: ['FACULTY'],
      },
    ];

    const updatedDocs: Record<string, any> = {};

    const mockDb = {
      collection: (name: string) => {
        if (name === 'roles') {
          return {
            find: () => ({
              toArray: jest.fn().mockResolvedValue(roles),
            }),
            updateOne: jest.fn().mockImplementation((filter, update) => {
              updatedDocs[filter._id] = update.$set;
              return Promise.resolve({ modifiedCount: 1 });
            }),
          };
        }
        if (name === 'role_permissions') {
          return {
            find: (filter: { roleCode: string }) => ({
              toArray: jest
                .fn()
                .mockResolvedValue(rolePermissions.filter((rp) => rp.roleCode === filter.roleCode)),
            }),
          };
        }
        throw new Error(`Unexpected collection ${name}`);
      },
    };

    const mockClient = {
      db: jest.fn().mockReturnValue(mockDb),
    } as any;

    // Test Dry Run
    const dryRunResult = await runBackfillRoleEmbeddedPermissions(mockClient, 'testdb', false);
    expect(dryRunResult.totalRoles).toBe(2);
    expect(dryRunResult.migratedRoles).toEqual(['TEST_UNMIGRATED']);
    expect(dryRunResult.skippedRoles).toEqual(['TEST_MIGRATED']);
    expect(Object.keys(updatedDocs)).toHaveLength(0);

    // Test Apply
    const applyResult = await runBackfillRoleEmbeddedPermissions(mockClient, 'testdb', true);
    expect(applyResult.migratedRoles).toEqual(['TEST_UNMIGRATED']);
    expect(updatedDocs['role-1']).toBeDefined();
    expect(updatedDocs['role-1'].permissions).toEqual([
      {
        permissionCode: 'PROGRAM_READ',
        scope: 'FACULTY',
        scopes: ['FACULTY'],
      },
    ]);
    expect(updatedDocs['role-1'].permissionsMigratedAt).toBeInstanceOf(Date);
  });
});
