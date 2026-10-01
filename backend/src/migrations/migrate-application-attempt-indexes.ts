import 'dotenv/config';

import { type Collection, type Document, MongoClient } from 'mongodb';

const collectionName = 'applications';
const newIndexName = 'evaluationCycleId_1_studentId_1_attemptNumber_-1';
const newIndexKey = { evaluationCycleId: 1, studentId: 1, attemptNumber: -1 };

export interface LegacyApplicationRow {
  _id: string;
  evaluationCycleId: string;
  studentId: string;
  attemptNumber?: number | null;
}

export interface DuplicateAttemptKey {
  attemptNumber: number;
  evaluationCycleId: string;
  studentId: string;
  rows: number;
}

export interface MigrationPlan {
  duplicateAttempts: DuplicateAttemptKey[];
  missingAttemptNumber: number;
  total: number;
}

export interface AttemptIndex {
  key: Record<string, number>;
  name?: string;
  unique?: boolean;
}

const LEGACY_ATTEMPT_NUMBER = 1;

/**
 * Preflight for the backfill. Existing records keep their attempt number, and one
 * that has none becomes attempt 1. Only rows that would then collide on the same
 * `(cycle, student, attemptNumber)` are reported, because merging or deleting
 * history is never acceptable.
 */
export function planAttemptBackfill(rows: LegacyApplicationRow[]): MigrationPlan {
  const rowsPerSlot = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.evaluationCycleId}|${row.studentId}|${
      row.attemptNumber ?? LEGACY_ATTEMPT_NUMBER
    }`;
    rowsPerSlot.set(key, (rowsPerSlot.get(key) ?? 0) + 1);
  }
  const duplicateAttempts: DuplicateAttemptKey[] = [];
  for (const [key, count] of rowsPerSlot) {
    if (count <= 1) {
      continue;
    }
    const [evaluationCycleId, studentId, attemptNumber] = key.split('|');
    duplicateAttempts.push({
      attemptNumber: Number(attemptNumber),
      evaluationCycleId,
      rows: count,
      studentId,
    });
  }
  return {
    duplicateAttempts,
    missingAttemptNumber: rows.filter(
      (row) => row.attemptNumber === null || row.attemptNumber === undefined,
    ).length,
    total: rows.length,
  };
}

function isLegacyUniqueKey(key: Record<string, number>): boolean {
  const entries = Object.entries(key);
  return (
    entries.length === 2 &&
    entries.some(([field, direction]) => field === 'evaluationCycleId' && direction === 1) &&
    entries.some(([field, direction]) => field === 'studentId' && direction === 1)
  );
}

/**
 * Resolves the previous unique index on `(cycle, student)` so it is dropped by the
 * name actually verified in the database instead of an assumed one.
 */
export function findLegacyUniqueIndexName(indexes: AttemptIndex[]): string | null {
  return indexes.find((index) => index.unique && isLegacyUniqueKey(index.key))?.name ?? null;
}

export function isCurrentIndexApplied(indexes: AttemptIndex[]): boolean {
  return indexes.some((index) => {
    if (index.name !== newIndexName || index.unique !== true) {
      return false;
    }
    const entries = Object.entries(index.key);
    return (
      entries.length === 3 &&
      entries.every(
        ([field, direction]) => newIndexKey[field as keyof typeof newIndexKey] === direction,
      )
    );
  });
}

async function readRows(collection: Collection<Document>): Promise<LegacyApplicationRow[]> {
  const rows = await collection
    .find({}, { projection: { _id: 1, attemptNumber: 1, evaluationCycleId: 1, studentId: 1 } })
    .toArray();
  return rows as unknown as LegacyApplicationRow[];
}

/**
 * Order matters: backfill first, then the new unique index, then verification, and
 * only afterwards the legacy index. Re-applying cannot create a second attempt
 * while the old unique index still exists.
 */
async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required for the application attempt index migration.');
  }
  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
    const collection = client
      .db(process.env.MONGODB_DATABASE || undefined)
      .collection(collectionName);

    const rows = await readRows(collection);
    const plan = planAttemptBackfill(rows);
    const indexes = await collection.listIndexes().toArray();

    console.log(
      `Preflight: applications=${plan.total}, missingAttemptNumber=${plan.missingAttemptNumber}, newIndexPresent=${isCurrentIndexApplied(indexes)}.`,
    );

    if (plan.duplicateAttempts.length > 0) {
      throw new Error(
        `Refusing to migrate: ${plan.duplicateAttempts.length} student(s) already have several applications in one cycle: ${JSON.stringify(plan.duplicateAttempts)}.`,
      );
    }

    const legacyIndexName = findLegacyUniqueIndexName(indexes);
    if (legacyIndexName) {
      console.log(`Legacy unique index to drop: ${legacyIndexName}.`);
    }

    if (!process.argv.includes('--apply')) {
      console.log('Dry run only. Re-run with --apply to migrate.');
      return;
    }

    // Idempotent: a re-run matches no document and is a no-op.
    await collection.updateMany(
      { attemptNumber: { $in: [null, undefined] } },
      { $set: { attemptNumber: 1, sourceApplicationId: null } },
    );
    await collection.createIndex(newIndexKey, { name: newIndexName, unique: true });

    if (!isCurrentIndexApplied(await collection.listIndexes().toArray())) {
      throw new Error('New unique index was not created as expected.');
    }
    if (legacyIndexName) {
      await collection.dropIndex(legacyIndexName);
      console.log(`Dropped legacy unique index: ${legacyIndexName}.`);
    }

    const stillMissing = await collection.countDocuments({ attemptNumber: { $exists: false } });
    if (stillMissing > 0) {
      throw new Error(`${stillMissing} application(s) still miss attemptNumber.`);
    }
    console.log('Application attempt index migration completed.');
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : 'Application attempt index migration failed.',
    );
    process.exitCode = 1;
  });
}
