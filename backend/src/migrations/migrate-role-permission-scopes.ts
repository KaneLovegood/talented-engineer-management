import 'dotenv/config';

import { existsSync, writeFileSync } from 'node:fs';

import { BSON, MongoClient } from 'mongodb';

export interface PermissionScopes {
  _id: unknown;
  scope?: string | null;
  scopes?: string[];
}

/** Backfill the canonical array before deleting the redundant legacy field. */
export function planPermissionScopes(rows: PermissionScopes[]) {
  const invalid = rows.filter(
    (row) =>
      (row.scopes?.length && row.scope && !row.scopes.includes(row.scope)) ||
      (!row.scopes?.length && !row.scope),
  );
  return {
    invalid: invalid.map((row) => String(row._id)),
    toBackfill: rows.filter((row) => !row.scopes?.length && Boolean(row.scope)).length,
    toRemoveLegacy: rows.filter((row) => row.scope !== undefined).length,
  };
}

async function migrate(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required for role permission scope migration.');
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
    const collection = client
      .db(process.env.MONGODB_DATABASE || undefined)
      .collection<PermissionScopes>('role_permissions');
    const rows = await collection.find({}, { projection: { scope: 1, scopes: 1 } }).toArray();
    const plan = planPermissionScopes(rows);
    console.log(JSON.stringify({ total: rows.length, ...plan }));
    if (plan.invalid.length > 0) {
      throw new Error('Some role permissions have inconsistent or missing scopes; aborting.');
    }
    if (!process.argv.includes('--apply')) {
      console.log('Dry run only. Re-run with --apply after deploying array-only writers.');
      return;
    }
    const backupIndex = process.argv.indexOf('--backup');
    const backupPath = process.argv[backupIndex + 1];
    if (backupIndex < 0 || !backupPath || backupPath.startsWith('--')) {
      throw new Error('--apply requires --backup <path> to preserve the original rows.');
    }
    if (existsSync(backupPath)) {
      throw new Error(`Backup already exists: ${backupPath}`);
    }
    const originals = await collection.find({}).toArray();
    if (originals.length !== rows.length) {
      throw new Error('Role permissions changed since preflight; retry.');
    }
    writeFileSync(backupPath, BSON.EJSON.stringify(originals));
    console.log(`Backed up ${originals.length} role permissions to ${backupPath}.`);
    for (const row of rows) {
      if (row.scope === undefined) {
        continue;
      }
      const scopes = row.scopes?.length ? row.scopes : [row.scope!];
      // Recheck the original values to avoid overwriting concurrent permission edits.
      const result = await collection.updateOne(
        { _id: row._id, scope: row.scope, scopes: row.scopes ?? { $exists: false } },
        { $set: { scopes }, $unset: { scope: '' } },
      );
      if (result.matchedCount !== 1) {
        throw new Error(`Permission ${String(row._id)} changed during migration; retry preflight.`);
      }
    }
    const remaining = await collection.countDocuments({ scope: { $exists: true } });
    if (remaining) {
      throw new Error(`${remaining} legacy scope fields remain; retry migration.`);
    }
    console.log('Role permission scopes migrated.');
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
