import 'dotenv/config';

import { MongoClient } from 'mongodb';

const OUTCOMES = ['CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED'] as const;
type Outcome = (typeof OUTCOMES)[number];

export function legacyOutcome(
  status: string,
  outcomeStatus: string | null | undefined,
): Outcome | null {
  if (!OUTCOMES.includes(status as Outcome)) {
    return null;
  }
  if (outcomeStatus && outcomeStatus !== status) {
    throw new Error(`Conflicting outcome ${outcomeStatus} for status ${status}`);
  }
  return status as Outcome;
}

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required');
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DATABASE || undefined);
    const applications = db.collection<{
      _id: string;
      status: string;
      outcomeStatus?: string | null;
    }>('applications');
    const legacy = await applications.find({ status: { $in: [...OUTCOMES] } }).toArray();
    const issues: string[] = [];
    const updates: Array<{ id: string; status: Outcome }> = [];
    for (const app of legacy) {
      try {
        const status = legacyOutcome(app.status, app.outcomeStatus);
        if (status) {
          updates.push({ id: app._id, status });
        }
      } catch (error) {
        issues.push(`${String(app._id)}: ${(error as Error).message}`);
      }
    }
    console.log(
      JSON.stringify(
        { dryRun: !process.argv.includes('--apply'), count: updates.length, issues },
        null,
        2,
      ),
    );
    if (!process.argv.includes('--apply') || issues.length) {
      return;
    }
    const backupName = `applications_review_outcome_backup_${new Date().toISOString().replace(/[-:.TZ]/g, '')}`;
    const backup = db.collection<{ _id: string; status: string; outcomeStatus?: string | null }>(
      backupName,
    );
    if (legacy.length) {
      await backup.insertMany(legacy);
    }
    for (const update of updates) {
      const result = await applications.updateOne(
        { _id: update.id, status: update.status },
        { $set: { status: 'APPROVED', outcomeStatus: update.status } },
      );
      if (result.matchedCount !== 1) {
        throw new Error(`Application changed during migration: ${String(update.id)}`);
      }
    }
    console.log(`Updated ${updates.length} applications; backup: ${backupName}`);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
