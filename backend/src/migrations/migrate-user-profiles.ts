import 'dotenv/config';

import { MongoClient } from 'mongodb';
import { v7 as uuidv7 } from 'uuid';

async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) throw new Error('MONGODB_URI is required for the user profile migration.');

  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);
    const users = database.collection('users');
    const legacyStudents = database.collection('students');
    const studentProfiles = database.collection('student_profiles');
    const staffProfiles = database.collection('staff_profiles');

    await Promise.all([
      users.updateMany({ role: 'STUDENT' }, { $set: { personType: 'STUDENT' } }),
      users.updateMany({ role: { $ne: 'STUDENT' } }, { $set: { personType: 'STAFF' } }),
    ]);

    const legacyByUserId = new Map(
      (await legacyStudents.find({ accountId: { $type: 'string' } }).toArray()).map((student) => [
        student.accountId as string,
        student,
      ]),
    );
    const allUsers = await users.find({}, { projection: { _id: 1, personType: 1 } }).toArray();
    const studentUpserts = allUsers
      .filter((user) => user.personType === 'STUDENT')
      .map((user) => {
        const userId = user._id.toString();
        const legacy = legacyByUserId.get(userId);
        return {
          updateOne: {
            filter: { userId },
            update: {
              $setOnInsert: {
                _id: uuidv7(),
                ...(legacy
                  ? {
                      cohort: legacy.cohort,
                      majorId: legacy.majorId,
                      studentCode: legacy.studentCode,
                    }
                  : {}),
                userId,
              },
            },
            upsert: true,
          },
        };
      });
    const staffUpserts = allUsers
      .filter((user) => user.personType === 'STAFF')
      .map((user) => {
        const userId = user._id.toString();
        return {
          updateOne: {
            filter: { userId },
            update: { $setOnInsert: { _id: uuidv7(), userId } },
            upsert: true,
          },
        };
      });

    if (studentUpserts.length) await studentProfiles.bulkWrite(studentUpserts);
    if (staffUpserts.length) await staffProfiles.bulkWrite(staffUpserts);
    await Promise.all([
      studentProfiles.createIndex({ userId: 1 }, { unique: true }),
      staffProfiles.createIndex({ userId: 1 }, { unique: true }),
    ]);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('User profile migration failed:', error);
    process.exitCode = 1;
  });
}
