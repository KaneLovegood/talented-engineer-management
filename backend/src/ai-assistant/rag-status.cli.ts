import { MongoClient } from 'mongodb';

/** Read-only deployment probe. Never prints connection strings or source text. */
async function reportRagStatus(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MongoDB configuration missing');
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const collection = client
      .db(process.env.MONGODB_DATABASE || undefined)
      .collection('ai_rag_chunks');
    const chunks = await collection.countDocuments({
      dimensions: { $gt: 0 },
      'vector.0': { $exists: true },
    });
    process.stdout.write(`${JSON.stringify({ collection: 'ai_rag_chunks', chunks })}\n`);
    if (!chunks) {
      process.exitCode = 1;
    }
  } finally {
    await client.close();
  }
}

void reportRagStatus().catch(() => {
  process.stderr.write('RAG MongoDB readiness probe failed.\n');
  process.exitCode = 1;
});
