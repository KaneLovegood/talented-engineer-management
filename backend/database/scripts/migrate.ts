import { connectDatabase } from './database-client';
import { migrationChecksum, migrations } from './migrations';

interface MigrationRecord {
  _id: string;
  description: string;
  checksum: string;
  applied_at: Date;
}

async function main(): Promise<void> {
  const { client, db } = await connectDatabase();
  try {
    const tracking = db.collection<MigrationRecord>('database_migrations');
    for (const migration of migrations) {
      const applied = await tracking.findOne({ _id: migration.id });
      if (applied) { console.log(`[SKIP] ${migration.id}`); continue; }
      await migration.up(db);
      await tracking.insertOne({ _id: migration.id, description: migration.description, checksum: migrationChecksum(migration), applied_at: new Date() });
      console.log(`[APPLY] ${migration.id}`);
    }
  } finally { await client.close(); }
}

main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
