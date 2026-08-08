import 'dotenv/config';

import { hash } from 'bcrypt';
import { MongoClient } from 'mongodb';

import { BCRYPT_COST, DEMO_PASSWORD, DEMO_USERS } from '../auth/demo-users.data';

async function seedDemoAccounts(): Promise<void> {
  const connectionString = process.env.MONGODB_URI?.trim();
  const databaseName = process.env.MONGODB_DATABASE?.trim();

  if (!connectionString) throw new Error('MONGODB_URI must be configured.');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed demo accounts in production.');
  }

  const client = new MongoClient(connectionString, {
    serverSelectionTimeoutMS: 15_000,
  });
  await client.connect();

  try {
    const database = databaseName ? client.db(databaseName) : client.db();
    const users = database.collection('users');
    await Promise.all([
      users.createIndex({ institutionalCode: 1 }, { unique: true }),
      users.createIndex({ institutionalEmail: 1 }, { unique: true }),
    ]);

    const passwordHash = await hash(DEMO_PASSWORD, BCRYPT_COST);
    const now = new Date();
    const result = await users.bulkWrite(
      DEMO_USERS.map((user) => ({
        updateOne: {
          filter: { institutionalCode: user.institutionalCode },
          update: {
            $set: {
              ...user,
              facultyCodes: user.facultyCodes ?? [],
              majorCodes: user.majorCodes ?? [],
              programCodes: user.programCodes ?? [],
              passwordHash,
              status: 'ACTIVE',
              updatedAt: now,
            },
            $setOnInsert: { createdAt: now },
          },
          upsert: true,
        },
      })),
    );

    console.log(
      `Demo accounts seeded: ${DEMO_USERS.length}. Matched ${result.matchedCount}, upserted ${result.upsertedCount}.`,
    );
  } finally {
    await client.close();
  }
}

seedDemoAccounts().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
