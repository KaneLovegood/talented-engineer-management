import { connectDatabase } from './database-client';

const requiredCollections = [
  'users', 'student_profiles', 'staff_profiles', 'email_verification_tokens', 'roles',
  'permissions', 'achievement_types', 'evaluation_cycles', 'applications',
  'application_achievement_revisions', 'application_score_items', 'program_enrollments',
  'enrollment_progression_history', 'audit_logs', 'database_migrations',
];

const requiredIndexes: Array<[string, string]> = [
  ['users', 'uq_users_institutional_code'], ['users', 'uq_users_institutional_email'],
  ['applications', 'uq_applications_cycle_student'], ['applications', 'ix_applications_cycle_status'],
  ['application_achievement_revisions', 'uq_application_achievement_revisions_revision'],
  ['program_enrollments', 'uq_program_enrollments_active'],
  ['email_verification_tokens', 'ttl_email_verification_tokens'], ['auth_sessions', 'ttl_auth_sessions'],
];

async function main(): Promise<void> {
  const { client, db } = await connectDatabase();
  let failed = false;
  const check = (condition: boolean, label: string): void => {
    console.log(`[${condition ? 'PASS' : 'FAIL'}] ${label}`);
    failed ||= !condition;
  };
  try {
    const existing = new Set((await db.listCollections().toArray()).map((item) => item.name));
    for (const name of requiredCollections) check(existing.has(name), `${name} collection exists`);
    for (const [collection, indexName] of requiredIndexes) {
      const names = (await db.collection(collection).indexes()).map((index) => index.name);
      check(names.includes(indexName), `${indexName} exists`);
    }
    for (const code of ['SYSTEM_ADMIN', 'FACULTY_ADMIN', 'MAJOR_HEAD', 'STUDENT']) check(Boolean(await db.collection('roles').findOne({ code })), `${code} role seeded`);
    for (const code of ['GPA', 'SCIENTIFIC_PUBLICATION', 'OTHER']) check(Boolean(await db.collection('achievement_types').findOne({ code })), `${code} achievement type seeded`);
    const missingSnapshots = await db.collection('applications').countDocuments({ workflow_status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'SCORED', 'APPROVED', 'REJECTED', 'PUBLISHED'] }, student_profile_snapshot: { $exists: false } });
    check(missingSnapshots === 0, 'submitted applications have student profile snapshots');
  } finally { await client.close(); }
  if (failed) process.exitCode = 1;
}

main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
