import { existsSync } from 'node:fs';

import { config } from 'dotenv';
import { MongoClient } from 'mongodb';

if (existsSync('.env.local')) {
  config({ path: '.env.local' });
}
config();

const indexName = 'applicationId_1_criterionCode_1_sourceAchievementId_1';

async function migrate(): Promise<void> {
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://localhost:27017/kstn?directConnection=true';
  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const collection = client
      .db(process.env.MONGODB_DATABASE || undefined)
      .collection('application_achievements');
    if (await collection.indexExists(indexName)) {
      await collection.dropIndex(indexName);
    }
    await collection.createIndex(
      { applicationId: 1, criterionCode: 1, sourceAchievementId: 1 },
      {
        name: indexName,
        unique: true,
        partialFilterExpression: { sourceAchievementId: { $type: 'string' } },
      },
    );
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Application entry index migration failed:', error);
    process.exitCode = 1;
  });
}
