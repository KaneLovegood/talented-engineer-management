import 'dotenv/config';

import { MongoClient } from 'mongodb';

const collectionName = 'files';
const legacyIndexName = 'checksum_1';
const ownedIndexName = 'uploadedByUserId_1_checksum_1';

async function migrate(): Promise<void> {
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://localhost:27017/talented-engineer-management';
  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const collection = client
      .db(process.env.MONGODB_DATABASE || undefined)
      .collection(collectionName);
    const indexes = await collection.indexes();
    const hasOwnedIndex = indexes.some(
      (index) =>
        index.name === ownedIndexName &&
        index.unique === true &&
        index.key.uploadedByUserId === 1 &&
        index.key.checksum === 1,
    );
    if (!hasOwnedIndex) {
      await collection.createIndex(
        { uploadedByUserId: 1, checksum: 1 },
        { name: ownedIndexName, unique: true },
      );
      console.log(`Created ${ownedIndexName}.`);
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
