import { config } from 'dotenv';
import { Db, MongoClient } from 'mongodb';

config();

export async function connectDatabase(): Promise<{
  client: MongoClient;
  db: Db;
}> {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI must be configured.');
  }

  const client = new MongoClient(uri, { retryWrites: true });
  await client.connect();

  const databaseName = process.env.MONGODB_DATABASE || new URL(uri).pathname.slice(1);
  if (!databaseName) {
    throw new Error('MONGODB_DATABASE must be configured when the URI has no database name.');
  }

  return { client, db: client.db(databaseName) };
}
