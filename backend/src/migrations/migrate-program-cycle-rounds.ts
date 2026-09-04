import 'dotenv/config';

import { MongoClient } from 'mongodb';

const collectionName = 'program_cycles';
const legacyIndexName = 'programId_1_academicYear_1_type_1';
const roundIndexName = 'program_cycles_round_unique';

async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required for the Program Cycle round migration.');
  }
  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);
    const cycles = database.collection(collectionName);
    const programs = database.collection('programs');
    const duplicateRounds = await cycles
      .aggregate([
        {
          $group: {
            _id: { academicYear: '$academicYear', programId: '$programId', type: '$type' },
            count: { $sum: 1 },
          },
        },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();
    if (duplicateRounds.length) {
      throw new Error(
        `Program Cycle rounds need manual migration: ${JSON.stringify(duplicateRounds)}`,
      );
    }
    const existing = await cycles.find({}).toArray();
    const programIds = [...new Set(existing.map((cycle) => cycle.programId))];
    const programRows = await programs
      .find({ _id: { $in: programIds } }, { projection: { _id: 1, createdByUserId: 1 } })
      .toArray();
    const creatorByProgramId = new Map(
      programRows.map((program) => [program._id, program.createdByUserId]),
    );
    const missingCreators = existing.filter(
      (cycle) => !cycle.createdByUserId && !creatorByProgramId.get(cycle.programId),
    );
    if (missingCreators.length) {
      throw new Error('Cannot derive createdByUserId for one or more Program Cycles.');
    }
    const updates = existing
      .filter((cycle) => cycle.roundNumber === undefined || !cycle.createdByUserId)
      .map((cycle) => ({
        updateOne: {
          filter: { _id: cycle._id },
          update: {
            $set: {
              createdByUserId: cycle.createdByUserId ?? creatorByProgramId.get(cycle.programId),
              roundNumber: cycle.roundNumber ?? 1,
            },
          },
        },
      }));
    if (updates.length) {
      await cycles.bulkWrite(updates);
    }
    const indexes = await cycles.indexes();
    if (indexes.some((index) => index.name === legacyIndexName)) {
      await cycles.dropIndex(legacyIndexName);
    }
    await cycles.createIndex(
      { programId: 1, academicYear: 1, type: 1, roundNumber: 1 },
      { name: roundIndexName, unique: true },
    );
    await cycles.createIndex({ programId: 1, status: 1 });
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Program Cycle round migration failed:', error);
    process.exitCode = 1;
  });
}
