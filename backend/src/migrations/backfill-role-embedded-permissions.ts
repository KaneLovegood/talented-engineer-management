import 'dotenv/config';

import { MongoClient } from 'mongodb';

import { type RbacScope, ROLE_BASE_PERMISSIONS, ROLE_DEFAULT_SCOPES } from '../auth/rbac.types';

interface MigrationResult {
  migratedRoles: string[];
  skippedRoles: string[];
  totalRoles: number;
}

export async function runBackfillRoleEmbeddedPermissions(
  client: MongoClient,
  dbName?: string,
  apply = false,
): Promise<MigrationResult> {
  const db = client.db(dbName);
  const rolesCollection = db.collection('roles');
  const rolePermissionsCollection = db.collection('role_permissions');

  const allRoles = await rolesCollection.find().toArray();
  const migratedRoles: string[] = [];
  const skippedRoles: string[] = [];

  for (const role of allRoles) {
    if (
      role.permissionsMigratedAt !== null &&
      role.permissionsMigratedAt !== undefined &&
      Array.isArray(role.permissions)
    ) {
      skippedRoles.push(role.code);
      continue;
    }

    const legacyPerms = await rolePermissionsCollection.find({ roleCode: role.code }).toArray();

    let embeddedPermissions: Array<{
      permissionCode: string;
      scope: RbacScope;
      scopes: RbacScope[];
    }> = [];

    if (legacyPerms.length > 0) {
      embeddedPermissions = legacyPerms.map((p) => ({
        permissionCode: p.permissionCode,
        scope: p.scope ?? 'ALL',
        scopes: p.scopes?.length ? p.scopes : [p.scope ?? 'ALL'],
      }));
    } else if (!role.permissionsConfigured) {
      const basePerms = ROLE_BASE_PERMISSIONS[role.code] ?? [];
      const defaultScope =
        (ROLE_DEFAULT_SCOPES[role.code] === 'PROGRAM' ? 'MAJOR' : ROLE_DEFAULT_SCOPES[role.code]) ??
        'ALL';
      embeddedPermissions = basePerms.map((p) => ({
        permissionCode: p,
        scope: defaultScope as RbacScope,
        scopes: [defaultScope as RbacScope],
      }));
    }

    if (apply) {
      await rolesCollection.updateOne(
        { _id: role._id },
        {
          $set: {
            permissions: embeddedPermissions,
            permissionsMigratedAt: new Date(),
          },
        },
      );
    }
    migratedRoles.push(role.code);
  }

  return {
    migratedRoles,
    skippedRoles,
    totalRoles: allRoles.length,
  };
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required.');
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const apply = process.argv.includes('--apply');

    const result = await runBackfillRoleEmbeddedPermissions(
      client,
      process.env.MONGODB_DATABASE ?? undefined,
      apply,
    );

    console.log(
      JSON.stringify(
        {
          apply,
          ...result,
        },
        null,
        2,
      ),
    );

    if (!apply) {
      console.log('Dry run only. Run with --apply to commit changes to database.');
    } else {
      console.log(`Successfully migrated ${result.migratedRoles.length} roles.`);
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
