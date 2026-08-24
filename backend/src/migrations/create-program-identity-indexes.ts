import 'dotenv/config';

import { MongoClient } from 'mongodb';

const collectionName = 'programs';
const indexName = 'programs_major_cohort_unique';

async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required for the Program identity index migration.');
  }
  const client = new MongoClient(mongoUri);

  try {
    await client.connect();
    const collection = client
      .db(process.env.MONGODB_DATABASE || undefined)
      .collection(collectionName);
    const duplicates = await collection
      .aggregate([
        {
          $group: {
            _id: { entryCohortCode: '$entryCohortCode', majorCode: '$majorCode' },
            count: { $sum: 1 },
          },
        },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();

    if (duplicates.length > 0) {
      throw new Error(`Duplicate Program identities: ${JSON.stringify(duplicates)}`);
    }

    await collection.createIndex(
      { majorCode: 1, entryCohortCode: 1 },
      { name: indexName, unique: true },
    );
    console.log(`Ensured ${indexName}.`);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Program identity index migration failed:', error);
    process.exitCode = 1;
  });
}
