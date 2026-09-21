import 'dotenv/config';

import { MongoClient } from 'mongodb';

const mappings = {
  SCHEDULED: 'DRAFT',
  OPEN: 'IN_PROGRESS',
  CLOSED: 'IN_PROGRESS',
  UNDER_REVIEW: 'IN_PROGRESS',
  RESULT_READY: 'IN_PROGRESS',
} as const;

async function migrate() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required.');
  }
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const cycles = client
      .db(process.env.MONGODB_DATABASE || undefined)
      .collection('program_cycles');
    const statuses = await cycles
      .aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ])
      .toArray();
    console.log(statuses);
    if (statuses.some(({ _id, count }) => _id === 'CANCELLED' && count > 0)) {
      throw new Error(
        'CANCELLED cycles require a manual preservation decision. No status was changed.',
      );
    }
    if (!process.argv.includes('--apply')) {
      console.log('Dry run. Pass --apply to migrate statuses.');
      return;
    }
    for (const [oldStatus, status] of Object.entries(mappings)) {
      await cycles.updateMany({ status: oldStatus }, { $set: { status } });
    }
  } finally {
    await client.close();
  }
}

migrate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
