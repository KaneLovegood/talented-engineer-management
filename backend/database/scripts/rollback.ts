import { connectDatabase } from './database-client';
import { migrations } from './migrations';

interface MigrationRecord {
  _id: string;
  description: string;
  checksum: string;
  applied_at: Date;
}

async function main(): Promise<void> {
  const { client, db } = await connectDatabase();
  try {
    const latest = await db.collection<MigrationRecord>('database_migrations').find().sort({ applied_at: -1 }).limit(1).next();
    if (!latest) { console.log('[SKIP] no applied migrations'); return; }
    const migration = migrations.find((item) => item.id === latest._id);
    if (!migration) throw new Error(`No local migration found for ${latest._id}.`);
    await migration.down(db);
    await db.collection<MigrationRecord>('database_migrations').deleteOne({ _id: migration.id });
    console.log(`[ROLLBACK] ${migration.id}`);
  } finally { await client.close(); }
}

main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
