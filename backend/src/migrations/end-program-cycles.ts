import 'dotenv/config';

import { MongoClient } from 'mongodb';

interface OldApplication {
  _id: string;
  evaluationCycleId: string;
  result?: string;
  status: string;
}
interface OldCycle {
  _id: string;
  status: string;
  publishedAt?: Date | null;
  applicationEndAt: Date;
  intakePaused?: boolean;
}

const approved = new Set(['ADMITTED', 'PROMOTED', 'RETAINED', 'COMPLETED']);
const rejected = new Set(['NOT_ADMITTED', 'DISQUALIFIED', 'REMOVED']);

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required.');
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DATABASE || undefined);
    const cycles = db.collection<OldCycle>('program_cycles');
    const applications = db.collection<OldApplication>('applications');
    const oldCycles = await cycles.find({ status: 'PUBLISHED' }).toArray();
    const oldApplications = await applications.find({ status: 'PUBLISHED' }).toArray();
    const unresolved = oldApplications.filter(
      (app) => !approved.has(app.result ?? '') && !rejected.has(app.result ?? ''),
    );
    const missingEndTime = oldCycles.filter((cycle) => !cycle.publishedAt);
    const report = {
      cyclesToEnd: oldCycles.length,
      applicationsToNormalize: oldApplications.length,
      unresolvedApplications: unresolved.map((app) => ({
        id: app._id,
        cycleId: app.evaluationCycleId,
        result: app.result ?? null,
      })),
      cyclesWithoutEndTime: missingEndTime.map((cycle) => cycle._id),
    };
    console.log(JSON.stringify(report, null, 2));
    if (unresolved.length || missingEndTime.length) {
      throw new Error('Preflight failed; resolve listed historical rows before applying.');
    }
    if (!process.argv.includes('--apply')) {
      console.log('Dry run only. Pass --apply after reviewing the report.');
      return;
    }
    const backupId = new Date().toISOString().replace(/[:.]/g, '-');
    const backupCycles = db.collection<OldCycle>(`backup_program_cycles_${backupId}`);
    const backupApplications = db.collection<OldApplication>(`backup_applications_${backupId}`);
    const cycleBackup = await cycles
      .find({ $or: [{ status: 'PUBLISHED' }, { intakePaused: { $exists: false } }] })
      .toArray();
    if (cycleBackup.length) {
      await backupCycles.insertMany(cycleBackup);
    }
    if (oldApplications.length) {
      await backupApplications.insertMany(oldApplications);
    }
    console.log(
      `Backup saved: ${backupCycles.collectionName}, ${backupApplications.collectionName}`,
    );
    for (const cycle of oldCycles) {
      await cycles.updateOne(
        { _id: cycle._id, status: 'PUBLISHED' },
        {
          $set: {
            status: 'ENDED',
            endedAt: cycle.publishedAt,
            endReason: 'MANUAL',
            intakePaused: false,
            rosterLockKey: null,
          },
        },
      );
    }
    for (const application of oldApplications) {
      await applications.updateOne(
        { _id: application._id, status: 'PUBLISHED' },
        {
          $set: { status: approved.has(application.result ?? '') ? 'APPROVED' : 'REJECTED' },
        },
      );
    }
    await cycles.updateMany(
      { intakePaused: { $exists: false } },
      { $set: { intakePaused: false } },
    );
    console.log('Migration complete. Historical enrollment and result fields were preserved.');
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
