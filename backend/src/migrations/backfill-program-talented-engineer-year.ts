import 'dotenv/config';

import { MongoClient } from 'mongodb';

async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required for the Program year backfill.');
  }
  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);
    const result = await database
      .collection('programs')
      .updateMany(
        { talentedEngineerYear: { $exists: false } },
        { $set: { talentedEngineerYear: 1 } },
      );
    console.log(
      `Program year backfill: matched=${result.matchedCount}, modified=${result.modifiedCount}`,
    );
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Program year backfill failed:', error);
    process.exitCode = 1;
  });
}
