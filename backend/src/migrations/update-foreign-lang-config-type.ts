import { config } from 'dotenv';
import { MongoClient } from 'mongodb';

config({ path: '.env.local' });

async function updateForeignLangConfig(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required.');
  }

  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);
    const types = database.collection('achievement_types');

    const result = await types.updateOne(
      { code: 'FOREIGN_LANGUAGE_CERTIFICATE' },
      { $set: { configurationType: 'LANGUAGE_CERTIFICATE', updatedAt: new Date() } },
    );

    console.log(
      `[OK] Updated FOREIGN_LANGUAGE_CERTIFICATE configurationType to LANGUAGE_CERTIFICATE (modified: ${result.modifiedCount})`,
    );

    const updated = await types.findOne({ code: 'FOREIGN_LANGUAGE_CERTIFICATE' });
    console.log('Updated document:', {
      _id: updated?._id,
      code: updated?.code,
      name: updated?.name,
      configurationType: updated?.configurationType,
    });
  } finally {
    await client.close();
  }
}

updateForeignLangConfig().catch((err) => {
  console.error('Update failed:', err);
  process.exit(1);
});
