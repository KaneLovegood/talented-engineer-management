import 'dotenv/config';

import { MongoClient } from 'mongodb';

interface ProgramClassRow {
  _id: string;
  programId: string;
}

interface ProgramRow {
  _id: string;
  studentsPerClass?: number | null;
}

interface Backfill {
  capacity: number | null | undefined;
  classId: string;
  programId: string;
}

function hasValidCapacity(backfill: Backfill): backfill is Backfill & { capacity: number } {
  return (
    typeof backfill.capacity === 'number' &&
    Number.isInteger(backfill.capacity) &&
    backfill.capacity > 0
  );
}

async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required for the Program Class capacity backfill.');
  }

  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);
    const classes = database.collection<ProgramClassRow>('program_classes');
    const programs = database.collection<ProgramRow>('programs');
    const [scanned, missingCapacity] = await Promise.all([
      classes.countDocuments(),
      classes
        .find({ capacity: { $exists: false } })
        .project({ _id: 1, programId: 1 })
        .toArray(),
    ]);
    const programIds = [...new Set(missingCapacity.map((programClass) => programClass.programId))];
    const programRows = await programs
      .find({ _id: { $in: programIds } })
      .project({ _id: 1, studentsPerClass: 1 })
      .toArray();
    const capacityByProgramId = new Map(
      programRows.map((program) => [program._id, program.studentsPerClass]),
    );
    const backfills = missingCapacity.map((programClass) => ({
      capacity: capacityByProgramId.get(programClass.programId),
      classId: programClass._id,
      programId: programClass.programId,
    }));
    const validBackfills = backfills.filter(hasValidCapacity);

    if (validBackfills.length !== backfills.length) {
      const invalidIds = backfills
        .filter((backfill) => !hasValidCapacity(backfill))
        .map((backfill) => `class=${backfill.classId}, program=${backfill.programId}`)
        .join('; ');
      console.error(`Cannot backfill Program Class capacities: ${invalidIds}`);
      console.log(
        `Program Class capacity backfill: scanned=${scanned}, updated=0, skipped=${scanned - missingCapacity.length}`,
      );
      throw new Error('Every missing Program Class capacity requires a positive integer fallback.');
    }

    const result = validBackfills.length
      ? await classes.bulkWrite(
          validBackfills.map(({ capacity, classId }) => ({
            updateOne: {
              filter: { _id: classId, capacity: { $exists: false } },
              update: { $set: { capacity } },
            },
          })),
        )
      : null;
    console.log(
      `Program Class capacity backfill: scanned=${scanned}, updated=${result?.modifiedCount ?? 0}, skipped=${scanned - missingCapacity.length}`,
    );
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Program Class capacity backfill failed:', error);
    process.exitCode = 1;
  });
}
