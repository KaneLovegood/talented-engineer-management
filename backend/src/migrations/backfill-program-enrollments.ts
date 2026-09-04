import 'dotenv/config';

import { MongoClient } from 'mongodb';
import { v7 as uuidv7 } from 'uuid';

async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required for the Program enrollment backfill.');
  }
  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);
    const [applications, cycles, programs] = [
      database.collection('applications'),
      database.collection('program_cycles'),
      database.collection('programs'),
    ];
    const admitted = await applications
      .find(
        { result: 'ADMITTED', status: 'PUBLISHED' },
        { projection: { evaluationCycleId: 1, studentId: 1 } },
      )
      .toArray();
    const cycleIds = [...new Set(admitted.map((application) => application.evaluationCycleId))];
    const admissionCycles = await cycles
      .find({ _id: { $in: cycleIds }, type: 'ADMISSION' }, { projection: { _id: 1, programId: 1 } })
      .toArray();
    const programIds = [...new Set(admissionCycles.map((cycle) => cycle.programId))];
    const programRows = await programs
      .find({ _id: { $in: programIds } }, { projection: { _id: 1, currentVersionId: 1 } })
      .toArray();
    const cycleById = new Map(admissionCycles.map((cycle) => [cycle._id, cycle]));
    const versionByProgramId = new Map(
      programRows.map((program) => [program._id, program.currentVersionId]),
    );
    const missingVersions = admissionCycles.filter(
      (cycle) => !versionByProgramId.get(cycle.programId),
    );
    if (missingVersions.length) {
      throw new Error(
        'Cannot backfill enrollment because one or more programs have no currentVersionId.',
      );
    }
    const now = new Date();
    const operations = admitted.flatMap((application) => {
      const cycle = cycleById.get(application.evaluationCycleId);
      if (!cycle) {
        return [];
      }
      return [
        {
          updateOne: {
            filter: {
              programId: cycle.programId,
              status: 'ACTIVE',
              studentId: application.studentId,
            },
            update: {
              $setOnInsert: {
                _id: uuidv7(),
                admittedAt: now,
                classId: null,
                currentKstnYear: 1,
                entryCycleId: cycle._id,
                programId: cycle.programId,
                programVersionId: versionByProgramId.get(cycle.programId),
                status: 'ACTIVE',
                studentId: application.studentId,
              },
            },
            upsert: true,
          },
        },
      ];
    });
    if (operations.length) {
      await database.collection('program_enrollments').bulkWrite(operations);
    }
    await database.collection('program_enrollments').createIndex({ programId: 1, status: 1 });
    await database.collection('program_enrollments').createIndex({ classId: 1, status: 1 });
    await database
      .collection('program_enrollments')
      .createIndex(
        { studentId: 1, programId: 1 },
        {
          name: 'program_enrollments_active_student_program_unique',
          partialFilterExpression: { status: 'ACTIVE' },
          unique: true,
        },
      );
    await database
      .collection('program_classes')
      .createIndex(
        { programId: 1, code: 1 },
        { name: 'program_classes_program_code_unique', unique: true },
      );
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Program enrollment backfill failed:', error);
    process.exitCode = 1;
  });
}
