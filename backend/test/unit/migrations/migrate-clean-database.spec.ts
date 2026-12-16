import { ObjectId } from 'mongodb';

import { runCleanDatabaseMigration } from '../../../src/migrations/migrate-clean-database';
import { toUserIdFilter } from '../../../src/migrations/migrate-clean-database-tier3';

describe('runCleanDatabaseMigration', () => {
  function createMockClient() {
    const updatedRoles: any[] = [];
    const updatedUsers: any[] = [];
    const upsertedWorkspaces: any[] = [];
    const updatedAchievements: any[] = [];
    const updatedVersions: any[] = [];
    const dropped: string[] = [];

    const existingCollections = new Set([
      'role_permissions',
      'application_achievements',
      'user_tasks',
      'user_notes',
      'achievement_files',
      'scoring_criteria',
      'scoring_rules',
    ]);

    const collections: Record<string, any> = {
      roles: {
        find: () => ({
          toArray: async () => [
            {
              _id: 'r1',
              code: 'CUSTOM_ROLE',
              permissionsConfigured: true,
              permissionsMigratedAt: new Date(),
            },
          ],
        }),
        updateOne: jest.fn(async (filter, update) => {
          updatedRoles.push({ filter, update });
        }),
      },
      role_permissions: {
        find: () => ({
          toArray: async () => [
            { roleCode: 'CUSTOM_ROLE', permissionCode: 'USER_READ', scope: 'ALL', scopes: ['ALL'] },
          ],
        }),
        drop: jest.fn(async () => {
          dropped.push('role_permissions');
        }),
      },
      applications: {
        find: () => ({
          toArray: async () => [
            { _id: 'app-1', attachedAchievements: undefined, attachedAchievementsMigratedAt: null },
          ],
        }),
        updateOne: jest.fn(),
      },
      application_achievements: {
        find: () => ({
          sort: () => ({
            toArray: async () => [
              {
                _id: 'aa-1',
                applicationId: 'app-1',
                criterionCode: 'GPA',
                sourceAchievementId: 'ach-1',
              },
            ],
          }),
        }),
        drop: jest.fn(async () => {
          dropped.push('application_achievements');
        }),
      },
      users: {
        find: () => ({
          project: () => ({
            toArray: async () => [
              { _id: 'u1', directPermissions: ['PROGRAM_READ'], permissionGrants: ['USER_READ'] },
            ],
          }),
        }),
        findOne: jest.fn(async () => ({ _id: 'u1', avatarStorageKey: undefined })),
        updateOne: jest.fn(async (filter, update) => {
          updatedUsers.push({ filter, update });
        }),
        createIndex: jest.fn(async () => 'studentProfile.studentCode_1'),
      },
      organizational_units: {
        findOne: jest.fn(async () => ({ _id: 'fac-1', code: 'FIT', majors: [] })),
        updateOne: jest.fn(),
        createIndex: jest.fn(async () => 'majors.code_1'),
      },
      programs: {
        findOne: jest.fn(async () => ({ _id: 'prog-1', classes: [] })),
        updateOne: jest.fn(),
        createIndex: jest.fn(async () => 'classes._id_1'),
      },
      students: {
        find: () => ({
          project: () => ({
            toArray: async () => [
              { _id: 'stu-1', accountId: 'u1', avatarStorageKey: 'avatars/u1.png' },
            ],
          }),
        }),
        updateOne: jest.fn(),
      },
      staff_profiles: {
        find: () => ({
          project: () => ({ toArray: async () => [] }),
        }),
        updateOne: jest.fn(),
      },
      user_tasks: {
        find: () => ({
          toArray: async () => [
            { _id: 't1', userId: 'u1', quotaSlot: 0, title: 'Task 1', isCompleted: false },
          ],
        }),
        drop: jest.fn(async () => {
          dropped.push('user_tasks');
        }),
      },
      user_notes: {
        find: () => ({
          toArray: async () => [
            { _id: 'n1', userId: 'u1', quotaSlot: 0, title: '', content: 'Note 1' },
          ],
        }),
        drop: jest.fn(async () => {
          dropped.push('user_notes');
        }),
      },
      user_workspaces: {
        findOne: jest.fn(async () => null),
        updateOne: jest.fn(async (filter, update) => {
          upsertedWorkspaces.push({ filter, update });
        }),
        createIndex: jest.fn(async () => 'userId_1'),
      },
      achievement_files: {
        find: () => ({
          toArray: async () => [
            {
              _id: 'af-1',
              achievementId: 'ach-1',
              fileId: 'file-1',
              documentType: 'EVIDENCE',
              slot: 0,
              verificationStatus: 'PENDING',
              deletedAt: null,
            },
          ],
        }),
        drop: jest.fn(async () => {
          dropped.push('achievement_files');
        }),
      },
      student_achievements: {
        findOne: jest.fn(async () => ({ _id: 'ach-1', files: [] })),
        updateOne: jest.fn(async (filter, update) => {
          updatedAchievements.push({ filter, update });
        }),
        createIndex: jest.fn(async () => 'files.fileId_1'),
      },
      scoring_criteria: {
        find: () => ({
          toArray: async () => [
            {
              _id: 'crit-1',
              scoringRuleSetVersionId: 'ver-1',
              code: 'GPA',
              name: 'GPA',
            },
          ],
        }),
        drop: jest.fn(async () => {
          dropped.push('scoring_criteria');
        }),
      },
      scoring_rules: {
        find: () => ({
          toArray: async () => [
            {
              _id: 'rule-1',
              evaluationCriterionId: 'crit-1',
              ruleType: 'NUMERIC_RANGE',
              metricCode: 'GPA',
              convertedScore: '10',
            },
          ],
        }),
        drop: jest.fn(async () => {
          dropped.push('scoring_rules');
        }),
      },
      scoring_set_versions: {
        findOne: jest.fn(async () => ({ _id: 'ver-1', criteria: [] })),
        updateOne: jest.fn(async (filter, update) => {
          updatedVersions.push({ filter, update });
        }),
        createIndex: jest.fn(async () => 'criteria._id_1'),
      },
    };

    const db = {
      listCollections: ({ name }: { name: string }) => ({
        toArray: async () => (existingCollections.has(name) ? [{ name }] : []),
      }),
      collection: (name: string) => collections[name],
    };

    return {
      client: { db: () => db } as any,
      collections,
      updatedRoles,
      updatedUsers,
      upsertedWorkspaces,
      updatedAchievements,
      updatedVersions,
      dropped,
    };
  }

  it('reports counts without mutating or dropping collections in dry-run mode', async () => {
    const { client, collections, dropped } = createMockClient();
    const report = await runCleanDatabaseMigration(client, 'kstn', false);

    expect(report.rolesBackfilled).toBe(1);
    expect(report.applicationsBackfilled).toBe(1);
    expect(report.usersMergedDirectPermissions).toBe(1);
    expect(report.usersBackfilledAvatarKey).toBe(1);
    expect(report.workspacesUpserted).toBe(1);
    expect(report.studentAchievementsFilesBackfilled).toBe(1);
    expect(report.scoringVersionsCriteriaBackfilled).toBe(1);
    expect(report.workspaceItemsMigrated).toEqual({
      tasks: 1,
      notes: 1,
      events: 0,
      contacts: 0,
    });
    expect(collections.roles.updateOne).not.toHaveBeenCalled();
    expect(collections.user_workspaces.updateOne).not.toHaveBeenCalled();
    expect(dropped).toEqual([]);
  });

  it('migrates embedded documents, cleans redundant fields, and drops obsolete collections when apply=true', async () => {
    const {
      client,
      updatedRoles,
      updatedUsers,
      upsertedWorkspaces,
      updatedAchievements,
      updatedVersions,
      dropped,
    } = createMockClient();
    const report = await runCleanDatabaseMigration(client, 'kstn', true);

    expect(updatedRoles[0].update).toEqual({
      $set: {
        permissions: [{ permissionCode: 'USER_READ', scope: 'ALL', scopes: ['ALL'] }],
      },
      $unset: { permissionsMigratedAt: '' },
    });
    expect(updatedUsers[0].update).toEqual({
      $set: { permissionGrants: ['USER_READ', 'PROGRAM_READ'] },
      $unset: { directPermissions: '' },
    });
    expect(upsertedWorkspaces[0].update.$set.tasks).toEqual([
      { _id: 't1', title: 'Task 1', isCompleted: false },
    ]);
    expect(upsertedWorkspaces[0].update.$set.notes).toEqual([
      { _id: 'n1', title: '', content: 'Note 1' },
    ]);
    expect(updatedAchievements[0].update.$set.files[0]).toMatchObject({
      _id: 'af-1',
      fileId: 'file-1',
      slot: 0,
    });
    expect(updatedVersions[0].update.$set.criteria[0]).toMatchObject({
      _id: 'crit-1',
      code: 'GPA',
      rules: [{ _id: 'rule-1', ruleType: 'NUMERIC_RANGE', metricCode: 'GPA' }],
    });
    expect(report.droppedCollections).toEqual([
      'role_permissions',
      'application_achievements',
      'user_tasks',
      'user_notes',
      'achievement_files',
      'scoring_criteria',
      'scoring_rules',
    ]);
    expect(dropped).toEqual(report.droppedCollections);
  });

  it('matches BSON ObjectId users when consolidating string accountId/userId/lock ids in Tier 3', async () => {
    const studentUserOid = new ObjectId('6ab5e9e50ce757abf61662dc');
    const staffUserOid = new ObjectId('6ab0f7dd1fb6b0794bee14b7');
    const userDocs = new Map<string, any>([
      [studentUserOid.toHexString(), { _id: studentUserOid, role: 'STUDENT' }],
      [staffUserOid.toHexString(), { _id: staffUserOid, role: 'FACULTY_ADMINISTRATOR' }],
    ]);

    const matchUser = (filter: any) => {
      const target = filter?._id;
      const candidates = target?.$in ? target.$in : [target];
      for (const doc of userDocs.values()) {
        if (
          candidates.some((c: unknown) =>
            c instanceof ObjectId
              ? doc._id instanceof ObjectId && c.equals(doc._id)
              : c === doc._id,
          )
        ) {
          return doc;
        }
      }
      return null;
    };

    const existingCollections = new Set(['students', 'staff_profiles', 'student_submission_locks']);
    const collections: Record<string, any> = {
      roles: { find: () => ({ toArray: async () => [] }) },
      applications: { find: () => ({ toArray: async () => [] }) },
      users: {
        find: () => ({ project: () => ({ toArray: async () => [] }) }),
        findOne: jest.fn(async (filter: any) => matchUser(filter)),
        updateOne: jest.fn(async (filter: any, update: any) => {
          const doc = matchUser(filter);
          if (!doc) {
            return { matchedCount: 0, modifiedCount: 0 };
          }
          if (update.$set) {
            Object.assign(doc, update.$set);
          }
          if (update.$max) {
            for (const [k, v] of Object.entries(update.$max)) {
              doc[k] = Math.max(Number(doc[k] ?? 0), Number(v));
            }
          }
          return { matchedCount: 1, modifiedCount: 1 };
        }),
        createIndex: jest.fn(async () => 'ok'),
      },
      students: {
        find: () => ({
          project: () => ({ toArray: async () => [] }),
          toArray: async () => [
            {
              _id: new ObjectId(),
              accountId: studentUserOid.toHexString(),
              fullName: 'Nguyen Van A',
              majorId: 'major-1',
              cohort: 'K18',
              studentCode: '22000001',
              publishedFields: ['phone'],
            },
          ],
        }),
        updateOne: jest.fn(),
        drop: jest.fn(),
      },
      staff_profiles: {
        find: () => ({
          project: () => ({ toArray: async () => [] }),
          toArray: async () => [
            {
              _id: new ObjectId(),
              userId: staffUserOid.toHexString(),
              phone: '0901234567',
            },
          ],
        }),
        updateOne: jest.fn(),
        drop: jest.fn(),
      },
      student_submission_locks: {
        find: () => ({
          toArray: async () => [{ _id: studentUserOid.toHexString(), revision: 4 }],
        }),
        drop: jest.fn(),
      },
      user_workspaces: { createIndex: jest.fn(async () => 'ok') },
      student_achievements: { createIndex: jest.fn(async () => 'ok') },
      scoring_set_versions: { createIndex: jest.fn(async () => 'ok') },
      organizational_units: { createIndex: jest.fn(async () => 'ok') },
      programs: { createIndex: jest.fn(async () => 'ok') },
    };

    const db = {
      listCollections: ({ name }: { name: string }) => ({
        toArray: async () => (existingCollections.has(name) ? [{ name }] : []),
      }),
      collection: (name: string) => collections[name],
    };

    const report = await runCleanDatabaseMigration({ db: () => db } as any, 'kstn', true);

    expect(toUserIdFilter(studentUserOid.toHexString())).toEqual({
      _id: { $in: [studentUserOid, studentUserOid.toHexString()] },
    });
    expect(report.tier3?.usersEmbeddedStudentProfile).toBe(1);
    expect(report.tier3?.usersMergedStaffProfile).toBe(1);
    expect(report.tier3?.usersBackfilledLockRevision).toBe(1);
    expect(userDocs.get(studentUserOid.toHexString()).studentProfile).toMatchObject({
      fullName: 'Nguyen Van A',
      studentCode: '22000001',
      majorId: 'major-1',
      cohort: 'K18',
    });
    expect(userDocs.get(studentUserOid.toHexString()).submissionLockRevision).toBe(4);
    expect(userDocs.get(staffUserOid.toHexString()).phone).toBe('0901234567');
  });
});
