import { v7 as uuidv7 } from 'uuid';

import { connectDatabase } from './database-client';

const roles = [
  'SYSTEM_ADMIN', 'FACULTY_ADMIN', 'SCHOOL_BOARD', 'TRAINING_OFFICE_REPRESENTATIVE',
  'MAJOR_HEAD', 'PROGRAM_MANAGER', 'STUDENT',
] as const;

const permissions = [
  'MANAGE_USERS', 'MANAGE_ROLES', 'MANAGE_PROGRAMS', 'MANAGE_EVALUATION_CYCLES',
  'REVIEW_ACHIEVEMENTS', 'CONFIGURE_SCORING', 'PUBLISH_RESULTS', 'VIEW_AUDIT_LOGS',
  'SUBMIT_APPLICATION', 'MANAGE_ACHIEVEMENTS',
] as const;

const achievementTypes = [
  'GPA', 'FOREIGN_LANGUAGE_CERTIFICATE', 'SCIENTIFIC_PUBLICATION', 'RESEARCH_PROJECT',
  'ACADEMIC_AWARD', 'COMPETITION_AWARD', 'OTHER',
] as const;

async function upsertByCode(collection: ReturnType<Awaited<ReturnType<typeof connectDatabase>>['db']['collection']>, code: string, name: string): Promise<void> {
  const now = new Date();
  await collection.updateOne(
    { code },
    { $setOnInsert: { _id: uuidv7(), code, name, status: 'ACTIVE', created_at: now, updated_at: now } },
    { upsert: true },
  );
}

async function main(): Promise<void> {
  const { client, db } = await connectDatabase();
  try {
    for (const role of roles) await upsertByCode(db.collection('roles'), role, role.replaceAll('_', ' '));
    for (const permission of permissions) await upsertByCode(db.collection('permissions'), permission, permission.replaceAll('_', ' '));
    for (const type of achievementTypes) await upsertByCode(db.collection('achievement_types'), type, type.replaceAll('_', ' '));

    const systemAdmin = await db.collection('roles').findOne({ code: 'SYSTEM_ADMIN' });
    const allPermissions = await db.collection('permissions').find().toArray();
    if (systemAdmin) {
      for (const permission of allPermissions) {
        await db.collection('role_permissions').updateOne(
          { role_id: systemAdmin._id, permission_id: permission._id },
          { $setOnInsert: { _id: uuidv7(), role_id: systemAdmin._id, permission_id: permission._id, created_at: new Date() } },
          { upsert: true },
        );
      }
    }
    console.log('[SEED] roles, permissions, role permissions, and achievement types are ready');
  } finally { await client.close(); }
}

main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
