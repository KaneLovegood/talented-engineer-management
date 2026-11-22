import path from 'node:path';

import dotenv from 'dotenv';
import { type Db, MongoClient } from 'mongodb';
import { v7 as uuidv7 } from 'uuid';

import { type RbacScope, ROLE_BASE_PERMISSIONS, ROLE_DEFAULT_SCOPES } from '../auth/rbac.types';
import { WORKSPACE_LIMITS } from '../user-workspace/user-workspace.types';
import {
  runTier3Consolidation,
  TIER3_OBSOLETE_COLLECTIONS,
  type Tier3MigrationStats,
  toUserIdFilter,
} from './migrate-clean-database-tier3';

export interface CleanDatabaseMigrationReport {
  apply: boolean;
  rolesBackfilled: number;
  rolesCleanedFlag: number;
  applicationsBackfilled: number;
  applicationsCleanedFlag: number;
  usersMergedDirectPermissions: number;
  usersBackfilledAvatarKey: number;
  studentAvatarKeysUnset: number;
  staffAvatarKeysUnset: number;
  workspacesUpserted: number;
  workspaceItemsMigrated: {
    tasks: number;
    notes: number;
    events: number;
    contacts: number;
  };
  studentAchievementsFilesBackfilled: number;
  scoringVersionsCriteriaBackfilled: number;
  tier3?: Tier3MigrationStats;
  droppedCollections: string[];
}

async function collectionExists(db: Db, name: string): Promise<boolean> {
  const found = await db.listCollections({ name }, { nameOnly: true }).toArray();
  return found.length > 0;
}

export async function runCleanDatabaseMigration(
  client: MongoClient,
  dbName?: string,
  apply = false,
): Promise<CleanDatabaseMigrationReport> {
  const db = client.db(dbName);
  const report: CleanDatabaseMigrationReport = {
    apply,
    rolesBackfilled: 0,
    rolesCleanedFlag: 0,
    applicationsBackfilled: 0,
    applicationsCleanedFlag: 0,
    usersMergedDirectPermissions: 0,
    usersBackfilledAvatarKey: 0,
    studentAvatarKeysUnset: 0,
    staffAvatarKeysUnset: 0,
    workspacesUpserted: 0,
    workspaceItemsMigrated: { tasks: 0, notes: 0, events: 0, contacts: 0 },
    studentAchievementsFilesBackfilled: 0,
    scoringVersionsCriteriaBackfilled: 0,
    droppedCollections: [],
  };

  // 1. Backfill roles.permissions from role_permissions & unset permissionsMigratedAt
  const rolesCol = db.collection('roles');
  const hasRolePermissions = await collectionExists(db, 'role_permissions');
  const legacyRolePerms = hasRolePermissions
    ? await db.collection('role_permissions').find().toArray()
    : [];
  const legacyByRole = new Map<string, any[]>();
  for (const rp of legacyRolePerms) {
    const list = legacyByRole.get(rp.roleCode) ?? [];
    list.push(rp);
    legacyByRole.set(rp.roleCode, list);
  }

  const allRoles = await rolesCol.find().toArray();
  for (const role of allRoles) {
    const needsBackfill = !Array.isArray(role.permissions);
    const hasLegacyFlag = 'permissionsMigratedAt' in role;

    if (needsBackfill) {
      const rows = legacyByRole.get(role.code) ?? [];
      let permissions: Array<{ permissionCode: string; scope: RbacScope; scopes: RbacScope[] }> =
        [];
      if (rows.length > 0) {
        permissions = rows.map((p) => ({
          permissionCode: p.permissionCode,
          scope: (p.scopes?.[0] ?? p.scope ?? 'ALL') as RbacScope,
          scopes: (p.scopes?.length ? p.scopes : [p.scope ?? 'ALL']) as RbacScope[],
        }));
      } else if (!role.permissionsConfigured) {
        const basePerms = ROLE_BASE_PERMISSIONS[role.code] ?? [];
        const defaultScope =
          (ROLE_DEFAULT_SCOPES[role.code] === 'PROGRAM'
            ? 'MAJOR'
            : ROLE_DEFAULT_SCOPES[role.code]) ?? 'ALL';
        permissions = basePerms.map((code) => ({
          permissionCode: code,
          scope: defaultScope as RbacScope,
          scopes: [defaultScope as RbacScope],
        }));
      }
      if (apply) {
        await rolesCol.updateOne(
          { _id: role._id },
          {
            $set: { permissions },
            ...(hasLegacyFlag ? { $unset: { permissionsMigratedAt: '' } } : {}),
          },
        );
      }
      report.rolesBackfilled += 1;
      if (hasLegacyFlag) {
        report.rolesCleanedFlag += 1;
      }
    } else if (hasLegacyFlag) {
      if (apply) {
        await rolesCol.updateOne({ _id: role._id }, { $unset: { permissionsMigratedAt: '' } });
      }
      report.rolesCleanedFlag += 1;
    }
  }

  // 2. Backfill applications.attachedAchievements from application_achievements & unset attachedAchievementsMigratedAt
  const appsCol = db.collection('applications');
  const hasAppAchievements = await collectionExists(db, 'application_achievements');
  const allApps = await appsCol
    .find(
      {
        $or: [
          { attachedAchievements: { $exists: false } },
          { attachedAchievements: null },
          { attachedAchievementsMigratedAt: { $exists: true } },
        ],
      },
      { projection: { _id: 1, attachedAchievements: 1, attachedAchievementsMigratedAt: 1 } },
    )
    .toArray();

  for (const app of allApps) {
    const needsBackfill = !Array.isArray(app.attachedAchievements);
    const hasLegacyFlag = 'attachedAchievementsMigratedAt' in app;

    if (needsBackfill) {
      const legacyItems = hasAppAchievements
        ? await db
            .collection('application_achievements')
            .find({ applicationId: app._id })
            .sort({ criterionCode: 1, createdAt: 1 })
            .toArray()
        : [];
      const attachedAchievements = legacyItems.map((item) => ({
        _id: item._id,
        sourceAchievementId: item.sourceAchievementId,
        criterionCode: item.criterionCode,
        achievementSnapshot: item.achievementSnapshot ?? {},
        reviewStatus: item.reviewStatus ?? 'PENDING',
        reviewerComment: item.reviewerComment ?? null,
        contentFingerprint: item.contentFingerprint ?? null,
        isResubmitted: item.isResubmitted ?? false,
        lastChangedSubmissionRevision: item.lastChangedSubmissionRevision ?? null,
        reviewedSubmissionRevision: item.reviewedSubmissionRevision ?? null,
        createdAt: item.createdAt ?? new Date(),
      }));
      if (apply) {
        await appsCol.updateOne(
          { _id: app._id },
          {
            $set: { attachedAchievements },
            ...(hasLegacyFlag ? { $unset: { attachedAchievementsMigratedAt: '' } } : {}),
          },
        );
      }
      report.applicationsBackfilled += 1;
      if (hasLegacyFlag) {
        report.applicationsCleanedFlag += 1;
      }
    } else if (hasLegacyFlag) {
      if (apply) {
        await appsCol.updateOne(
          { _id: app._id },
          { $unset: { attachedAchievementsMigratedAt: '' } },
        );
      }
      report.applicationsCleanedFlag += 1;
    }
  }

  // 3. Merge users.directPermissions -> users.permissionGrants & deduplicate avatarStorageKey
  const usersCol = db.collection('users');
  const studentsCol = db.collection('students');
  const staffCol = db.collection('staff_profiles');

  const usersWithDirect = await usersCol
    .find({ directPermissions: { $exists: true } })
    .project({ _id: 1, directPermissions: 1, permissionGrants: 1 })
    .toArray();

  for (const u of usersWithDirect) {
    const mergedGrants = Array.from(
      new Set([...(u.permissionGrants ?? []), ...(u.directPermissions ?? [])]),
    );
    if (apply) {
      await usersCol.updateOne(
        { _id: u._id },
        {
          $set: { permissionGrants: mergedGrants },
          $unset: { directPermissions: '' },
        },
      );
    }
    report.usersMergedDirectPermissions += 1;
  }

  const studentsWithAvatar = await studentsCol
    .find({ avatarStorageKey: { $exists: true } })
    .project({ _id: 1, accountId: 1, avatarStorageKey: 1 })
    .toArray();
  for (const s of studentsWithAvatar) {
    if (s.accountId && s.avatarStorageKey) {
      const userFilter = toUserIdFilter(s.accountId);
      const userDoc = await usersCol.findOne(userFilter, { projection: { avatarStorageKey: 1 } });
      if (userDoc && !userDoc.avatarStorageKey) {
        if (apply) {
          await usersCol.updateOne(userFilter, { $set: { avatarStorageKey: s.avatarStorageKey } });
        }
        report.usersBackfilledAvatarKey += 1;
      }
    }
    if (apply) {
      await studentsCol.updateOne({ _id: s._id }, { $unset: { avatarStorageKey: '' } });
    }
    report.studentAvatarKeysUnset += 1;
  }

  const staffWithAvatar = await staffCol
    .find({ avatarStorageKey: { $exists: true } })
    .project({ _id: 1, userId: 1, avatarStorageKey: 1 })
    .toArray();
  for (const st of staffWithAvatar) {
    if (st.userId && st.avatarStorageKey) {
      const userFilter = toUserIdFilter(st.userId);
      const userDoc = await usersCol.findOne(userFilter, { projection: { avatarStorageKey: 1 } });
      if (userDoc && !userDoc.avatarStorageKey) {
        if (apply) {
          await usersCol.updateOne(userFilter, { $set: { avatarStorageKey: st.avatarStorageKey } });
        }
        report.usersBackfilledAvatarKey += 1;
      }
    }
    if (apply) {
      await staffCol.updateOne({ _id: st._id }, { $unset: { avatarStorageKey: '' } });
    }
    report.staffAvatarKeysUnset += 1;
  }

  // 4. Consolidate user_tasks, user_notes, user_events, user_contacts -> user_workspaces
  const workspacesCol = db.collection<Record<string, any>>('user_workspaces');
  const legacyWorkspaceSources = [
    { col: 'user_tasks', field: 'tasks' as const, limit: WORKSPACE_LIMITS.tasks },
    { col: 'user_notes', field: 'notes' as const, limit: WORKSPACE_LIMITS.notes },
    { col: 'user_events', field: 'events' as const, limit: WORKSPACE_LIMITS.events },
    { col: 'user_contacts', field: 'contacts' as const, limit: WORKSPACE_LIMITS.contacts },
  ];

  const groupedByUser = new Map<
    string,
    { tasks: any[]; notes: any[]; events: any[]; contacts: any[] }
  >();

  for (const src of legacyWorkspaceSources) {
    if (!(await collectionExists(db, src.col))) {
      continue;
    }
    const docs = await db.collection(src.col).find().toArray();
    for (const doc of docs) {
      if (!doc.userId) {
        continue;
      }
      const bucket = groupedByUser.get(doc.userId) ?? {
        tasks: [],
        notes: [],
        events: [],
        contacts: [],
      };
      const { userId: _uid, quotaSlot: _slot, ...embeddedItem } = doc;
      bucket[src.field].push(embeddedItem);
      groupedByUser.set(doc.userId, bucket);
      report.workspaceItemsMigrated[src.field] += 1;
    }
  }

  for (const [userId, items] of groupedByUser) {
    const existing = await workspacesCol.findOne({ userId });
    const mergeById = (existingArr: any[] = [], incomingArr: any[] = [], limit: number) => {
      const byId = new Map<string, any>();
      for (const entry of existingArr) {
        byId.set(String(entry._id), entry);
      }
      for (const entry of incomingArr) {
        if (!byId.has(String(entry._id))) {
          byId.set(String(entry._id), entry);
        }
      }
      return Array.from(byId.values()).slice(0, limit);
    };

    if (apply) {
      const now = new Date();
      await workspacesCol.updateOne(
        { userId },
        {
          $set: {
            tasks: mergeById(existing?.tasks, items.tasks, WORKSPACE_LIMITS.tasks),
            notes: mergeById(existing?.notes, items.notes, WORKSPACE_LIMITS.notes),
            events: mergeById(existing?.events, items.events, WORKSPACE_LIMITS.events),
            contacts: mergeById(existing?.contacts, items.contacts, WORKSPACE_LIMITS.contacts),
            updatedAt: now,
          },
          $setOnInsert: {
            _id: uuidv7(),
            userId,
            createdAt: now,
          },
        },
        { upsert: true },
      );
    }
    report.workspacesUpserted += 1;
  }

  // 5. Embed achievement_files -> student_achievements.files[]
  if (await collectionExists(db, 'achievement_files')) {
    const legacyFiles = await db.collection('achievement_files').find().toArray();
    const byAchievement = new Map<string, any[]>();
    for (const lf of legacyFiles) {
      if (!lf.achievementId) {
        continue;
      }
      const list = byAchievement.get(lf.achievementId) ?? [];
      list.push({
        _id: lf._id,
        fileId: lf.fileId,
        documentType: lf.documentType,
        slot: lf.slot ?? null,
        verificationStatus: lf.verificationStatus ?? 'PENDING',
        deletedAt: lf.deletedAt ?? null,
        createdAt: lf.createdAt ?? new Date(),
      });
      byAchievement.set(lf.achievementId, list);
    }
    const achievementsCol = db.collection<{ _id: string; files?: any[] }>('student_achievements');
    for (const [achievementId, incoming] of byAchievement) {
      const doc = await achievementsCol.findOne(
        { _id: achievementId },
        { projection: { _id: 1, files: 1 } },
      );
      if (!doc) {
        continue;
      }
      const byId = new Map<string, any>();
      for (const existing of doc.files ?? []) {
        byId.set(String(existing._id), existing);
      }
      for (const item of incoming) {
        if (!byId.has(String(item._id))) {
          byId.set(String(item._id), item);
        }
      }
      if (apply) {
        await achievementsCol.updateOne(
          { _id: achievementId },
          { $set: { files: Array.from(byId.values()) } },
        );
      }
      report.studentAchievementsFilesBackfilled += 1;
    }
  }

  // 6. Embed scoring_criteria + scoring_rules -> scoring_set_versions.criteria[]
  if (await collectionExists(db, 'scoring_criteria')) {
    const legacyCriteria = await db.collection('scoring_criteria').find().toArray();
    const legacyRules = (await collectionExists(db, 'scoring_rules'))
      ? await db.collection('scoring_rules').find().toArray()
      : [];
    const rulesByCriterion = new Map<string, any[]>();
    for (const rule of legacyRules) {
      if (!rule.evaluationCriterionId) {
        continue;
      }
      const { evaluationCriterionId: _cid, ...embeddedRule } = rule;
      const list = rulesByCriterion.get(rule.evaluationCriterionId) ?? [];
      list.push(embeddedRule);
      rulesByCriterion.set(rule.evaluationCriterionId, list);
    }
    const criteriaByVersion = new Map<string, any[]>();
    for (const criterion of legacyCriteria) {
      if (!criterion.scoringRuleSetVersionId) {
        continue;
      }
      const { scoringRuleSetVersionId: versionId, ...rest } = criterion;
      const sourceRuleId = criterion.rulesSourceCriterionId ?? criterion._id;
      const embeddedCriterion = {
        ...rest,
        rules: rulesByCriterion.get(sourceRuleId) ?? [],
      };
      const list = criteriaByVersion.get(versionId) ?? [];
      list.push(embeddedCriterion);
      criteriaByVersion.set(versionId, list);
    }
    const versionsCol = db.collection<{ _id: string; criteria?: any[] }>('scoring_set_versions');
    for (const [versionId, incoming] of criteriaByVersion) {
      const doc = await versionsCol.findOne(
        { _id: versionId },
        { projection: { _id: 1, criteria: 1 } },
      );
      if (!doc) {
        continue;
      }
      const byId = new Map<string, any>();
      for (const existing of doc.criteria ?? []) {
        byId.set(String(existing._id), existing);
      }
      for (const item of incoming) {
        if (!byId.has(String(item._id))) {
          byId.set(String(item._id), item);
        }
      }
      if (apply) {
        await versionsCol.updateOne(
          { _id: versionId },
          { $set: { criteria: Array.from(byId.values()) } },
        );
      }
      report.scoringVersionsCriteriaBackfilled += 1;
    }
  }

  // 7. Tier 3 consolidation (students/staff/delegations/majors/classes/progression/histories/locks)
  report.tier3 = await runTier3Consolidation(db, apply);

  if (apply) {
    await workspacesCol.createIndex({ userId: 1 }, { unique: true });
    await db.collection('student_achievements').createIndex({ 'files.fileId': 1 });
    await db.collection('scoring_set_versions').createIndex({ 'criteria._id': 1 });
    const obsoleteCollections = [
      'role_permissions',
      'application_achievements',
      'user_tasks',
      'user_notes',
      'user_events',
      'user_contacts',
      'achievement_files',
      'scoring_criteria',
      'scoring_rules',
      ...TIER3_OBSOLETE_COLLECTIONS,
    ];
    for (const colName of obsoleteCollections) {
      if (await collectionExists(db, colName)) {
        await db.collection(colName).drop();
        report.droppedCollections.push(colName);
      }
    }
  }

  return report;
}

async function main() {
  dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
  dotenv.config();
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required.');
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const apply = process.argv.includes('--apply');
    const report = await runCleanDatabaseMigration(
      client,
      process.env.MONGODB_DATABASE ?? undefined,
      apply,
    );
    console.log(JSON.stringify(report, null, 2));
    if (!apply) {
      console.log(
        'Dry run complete. Re-run with --apply to execute migration and drop legacy collections.',
      );
    }
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
