import 'dotenv/config';

import { MongoClient } from 'mongodb';

const REVOKED_PERMISSIONS = ['PROGRAM_READ', 'CRITERIA_READ', 'PROGRAM_CYCLE_READ'] as const;

/**
 * Revokes broad admin read permissions from STUDENT in `role_permissions`.
 * Must run AFTER deploying the backend `@Roles(...)` guards, so students
 * keep using only `/student/*` and `/student-profiles/*` endpoints.
 * Safe to rerun: the delete filter is idempotent and a backup is only
 * written when matching rows still exist.
 */
async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required.');
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DATABASE || undefined);
    const rolePermissions = db.collection('role_permissions');

    const matching = await rolePermissions
      .find({ roleCode: 'STUDENT', permissionCode: { $in: [...REVOKED_PERMISSIONS] } })
      .toArray();
    console.log(
      JSON.stringify(
        {
          revokedPermissions: [...REVOKED_PERMISSIONS],
          studentRowsToRevoke: matching.map((row) => ({
            permissionCode: row.permissionCode,
            scope: row.scope ?? null,
          })),
        },
        null,
        2,
      ),
    );

    if (!process.argv.includes('--apply')) {
      console.log('Dry run only. Pass --apply after reviewing the report.');
      return;
    }

    if (matching.length) {
      const backupId = new Date().toISOString().replace(/[:.]/g, '-');
      const backup = db.collection(`backup_role_permissions_student_${backupId}`);
      await backup.insertMany(matching);
      console.log(`Backup saved: ${backup.collectionName} (${matching.length} rows)`);
    }

    const result = await rolePermissions.deleteMany({
      roleCode: 'STUDENT',
      permissionCode: { $in: [...REVOKED_PERMISSIONS] },
    });
    console.log(`Migration complete. Deleted ${result.deletedCount ?? 0} rows.`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
