import 'dotenv/config';

import { MongoClient } from 'mongodb';

interface ScoringSetRow {
  _id: string;
  programId?: string;
  entryCohortCode?: string | null;
  isSystemTemplate?: boolean;
  templateKind?: string | null;
  ownerMajorHeadId: string;
  name: string;
  deletedAt?: Date | null;
}

export function scoringCohort(row: ScoringSetRow): string | null {
  if (row.isSystemTemplate) {
    if (
      !['ADMISSION', 'PROMOTION', 'COMPLETION'].includes(row.templateKind ?? '') ||
      (row.programId !== undefined && row.programId !== `SYSTEM_${row.templateKind}`)
    ) {
      throw new Error(`Unexpected system template cohort: ${row._id}`);
    }
    return null;
  }
  const cohort = row.entryCohortCode ?? row.programId;
  if (
    !cohort ||
    !/^K\d+$/.test(cohort) ||
    (row.entryCohortCode !== undefined &&
      row.programId !== undefined &&
      row.entryCohortCode !== row.programId)
  ) {
    throw new Error(`Unexpected scoring cohort or conflicting fields: ${row._id}`);
  }
  return cohort;
}

async function migrate() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required.');
  }
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DATABASE || undefined);
    const classes = await db
      .collection('program_classes')
      .find()
      .project({ capacity: 1 })
      .toArray();
    const invalid = classes.filter((row) => !Number.isInteger(row.capacity) || row.capacity < 1);
    if (invalid.length) {
      throw new Error(`Invalid class capacities: ${invalid.map((row) => row._id).join(', ')}`);
    }
    const sets = db.collection<ScoringSetRow>('scoring_sets');
    const rows = await sets.find().toArray();
    const keys = new Set<string>();
    for (const row of rows) {
      const cohort = scoringCohort(row);
      if (row.deletedAt) {
        continue;
      }
      const key = JSON.stringify([
        row.ownerMajorHeadId,
        row.isSystemTemplate ? row.templateKind : cohort,
        row.name,
        Boolean(row.isSystemTemplate),
      ]);
      if (keys.has(key)) {
        throw new Error(`Duplicate scoring set after migration: ${row._id}`);
      }
      keys.add(key);
    }
    console.log(
      `Preflight passed: classes=${classes.length}, scoringSets=${rows.length}, invalidCapacities=0.`,
    );
    if (!process.argv.includes('--apply')) {
      return;
    }

    // Run with application writes stopped so preflight and index replacement share one dataset.
    await sets.createIndex(
      { ownerMajorHeadId: 1, entryCohortCode: 1, name: 1 },
      {
        unique: true,
        partialFilterExpression: {
          deletedAt: null,
          isSystemTemplate: false,
          entryCohortCode: { $exists: true },
        },
      },
    );
    await sets.createIndex(
      { ownerMajorHeadId: 1, templateKind: 1, name: 1 },
      {
        unique: true,
        partialFilterExpression: { deletedAt: null, isSystemTemplate: true },
      },
    );
    const oldIndex = (await sets.listIndexes().toArray()).find(
      (index) =>
        index.key.ownerMajorHeadId === 1 && index.key.programId === 1 && index.key.name === 1,
    );
    if (oldIndex?.name) {
      await sets.dropIndex(oldIndex.name);
    }
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        if (rows.length) {
          await sets.bulkWrite(
            rows.map((row) => ({
              updateOne: {
                filter: { _id: row._id },
                update: {
                  $set: {
                    entryCohortCode: scoringCohort(row),
                    isSystemTemplate: Boolean(row.isSystemTemplate),
                  },
                  $unset: { programId: '' },
                },
              },
            })),
            { ordered: true, session },
          );
        }
        await db
          .collection('programs')
          .updateMany({}, { $unset: { studentsPerClass: '', currentVersionId: '' } }, { session });
        await db
          .collection('program_enrollments')
          .updateMany({}, { $unset: { programVersionId: '' } }, { session });
      });
    } catch (error) {
      if (oldIndex?.name) {
        await sets.createIndex(oldIndex.key, {
          name: oldIndex.name,
          unique: oldIndex.unique,
          partialFilterExpression: oldIndex.partialFilterExpression,
        });
      }
      throw error;
    } finally {
      await session.endSession();
    }
    await sets.createIndex({ entryCohortCode: 1 });
    if ((await sets.listIndexes().toArray()).some((index) => index.name === 'programId_1')) {
      await sets.dropIndex('programId_1');
    }
    console.log('Program model migration completed.');
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Program model migration failed.');
    process.exitCode = 1;
  });
}
