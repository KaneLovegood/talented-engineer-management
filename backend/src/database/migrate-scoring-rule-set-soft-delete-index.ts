import 'dotenv/config';

import { MongoClient } from 'mongodb';

const collectionName = 'scoring_rule_sets';
const indexName = 'ownerMajorHeadId_1_programId_1_name_1';
const indexKey = { ownerMajorHeadId: 1, programId: 1, name: 1 };
const partialFilterExpression = { deletedAt: null };

function hasMatchingKey(key: Record<string, number>): boolean {
  return (
    Object.entries(indexKey).every(([field, direction]) => key[field] === direction) &&
    Object.keys(key).length === Object.keys(indexKey).length
  );
}

function hasMatchingPartialFilter(filter: Record<string, unknown> | undefined): boolean {
  return filter?.deletedAt === null && Object.keys(filter).length === 1;
}

async function migrate(): Promise<void> {
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://localhost:27017/talented-engineer-management';
  const client = new MongoClient(mongoUri);

  try {
    await client.connect();
    const collection = client.db().collection(collectionName);
    const indexes = await collection.indexes();
    const matchingIndexes = indexes.filter(
      (index) => index.name !== '_id_' && hasMatchingKey(index.key as Record<string, number>),
    );
    const hasRequiredIndex = matchingIndexes.some(
      (index) => index.unique === true && hasMatchingPartialFilter(index.partialFilterExpression),
    );

    if (hasRequiredIndex) {
      console.log(`Index ${indexName} already supports soft deletion.`);
      return;
    }

    for (const index of matchingIndexes) {
      if (!index.name) {
        continue;
      }
      await collection.dropIndex(index.name);
      console.log(`Dropped obsolete index ${index.name}.`);
    }
    await collection.createIndex(indexKey, {
      name: indexName,
      partialFilterExpression,
      unique: true,
    });
    console.log(`Created ${indexName} with deletedAt: null partial uniqueness.`);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Scoring rule-set soft-delete index migration failed:', error);
    process.exitCode = 1;
  });
}
