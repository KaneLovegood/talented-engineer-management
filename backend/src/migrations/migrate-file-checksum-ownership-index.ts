import { existsSync } from 'node:fs';

import { config } from 'dotenv';
import { MongoClient } from 'mongodb';

if (existsSync('.env.local')) {
  config({ path: '.env.local' });
}
config();

const collectionName = 'files';
const legacyIndexName = 'checksum_1';
const ownedIndexName = 'uploadedByUserId_1_checksum_1';

async function migrate(): Promise<void> {
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://localhost:27017/kstn?directConnection=true';
  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const collection = client
      .db(process.env.MONGODB_DATABASE || undefined)
      .collection(collectionName);
    const indexes = await collection.indexes();
    const ownedIndex = indexes.find((index) => index.name === ownedIndexName);
    const hasCorrectOwnedIndex =
      ownedIndex &&
      ownedIndex.unique === true &&
      ownedIndex.key.uploadedByUserId === 1 &&
      ownedIndex.key.checksum === 1 &&
      ownedIndex.partialFilterExpression?.deletedAt === null;

    if (!hasCorrectOwnedIndex) {
      if (ownedIndex) {
        await collection.dropIndex(ownedIndexName);
        console.log(`Dropped outdated index ${ownedIndexName}.`);
      }
      await collection.createIndex(
        { uploadedByUserId: 1, checksum: 1 },
        {
          name: ownedIndexName,
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      );
      console.log(`Created ${ownedIndexName} with partialFilterExpression.`);
    }
    if (await collection.indexExists(legacyIndexName)) {
      await collection.dropIndex(legacyIndexName);
      console.log(`Dropped obsolete global checksum index ${legacyIndexName}.`);
    }
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('File checksum ownership index migration failed:', error);
    process.exitCode = 1;
  });
}
