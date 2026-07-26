import 'dotenv/config';

import { hash } from 'bcrypt';
import { MongoClient } from 'mongodb';

import { BCRYPT_COST, DEMO_PASSWORD, DEMO_USERS } from './demo-users.data';

async function seedDemoUsers(): Promise<void> {
  const connectionString = process.env.MONGODB_URI;

  if (!connectionString) {
    throw new Error('MONGODB_URI must be configured.');
  }

  const client = new MongoClient(connectionString);
  await client.connect();

  try {
    const users = client.db(process.env.MONGODB_DATABASE).collection('users');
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
            $set: { ...user, passwordHash, status: 'ACTIVE', updatedAt: now },
            $setOnInsert: { createdAt: now },
          },
          upsert: true,
        },
      })),
    );

    console.log(
      `Demo users seeded: ${result.upsertedCount} created, ${result.modifiedCount} updated.`,
    );
  } finally {
    await client.close();
  }
}

seedDemoUsers().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
