import 'dotenv/config';

import { MongoClient } from 'mongodb';

async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required to remove the Program archivedAt field.');
  }
  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);
    const result = await database
      .collection('programs')
      .updateMany({ archivedAt: { $exists: true } }, { $unset: { archivedAt: 1 } });
    console.log(
      `Program archivedAt removal: matched=${result.matchedCount}, modified=${result.modifiedCount}`,
    );
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Program archivedAt removal failed:', error);
    process.exitCode = 1;
  });
}
