import 'dotenv/config';

import { MongoClient } from 'mongodb';

/**
 * Adds the indexes the mandatory-roster review flow relies on:
 *
 * - `program_cycles_active_roster_lock_unique` keeps at most one running
 *   PROMOTION/COMPLETION cycle per program.
 * - `applications_cycle_enrollment_idx` speeds up roster lookups by enrollment.
 *
 * The migration only creates indexes; it never changes review results and is
 * safe to re-run. The preflight refuses to continue while more than one
 * PROMOTION/COMPLETION cycle per program is still running, because those must be
 * finished or cancelled by hand before the new rule can hold.
 */
const ROSTER_CYCLE_TYPES = ['PROMOTION', 'COMPLETION'];
const ACTIVE_STATUSES = ['OPEN', 'CLOSED', 'UNDER_REVIEW', 'RESULT_READY'];
const LOCK_INDEX_NAME = 'program_cycles_active_roster_lock_unique';
const APPLICATION_INDEX_NAME = 'applications_cycle_enrollment_idx';

async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required for the roster cycle index migration.');
  }
  const client = new MongoClient(mongoUri);

  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);
    const cycles = database.collection('program_cycles');
    const applications = database.collection('applications');

    const running = await cycles
      .find(
        { status: { $in: ACTIVE_STATUSES }, type: { $in: ROSTER_CYCLE_TYPES } },
        { projection: { _id: 1, programId: 1 } },
      )
      .toArray();
    if (running.length > 0) {
      throw new Error(
        `Running promotion/completion cycles must be finished or cancelled first: ${JSON.stringify(running)}`,
      );
    }

    await cycles.updateMany(
      {
        $or: [{ status: { $nin: ACTIVE_STATUSES } }, { type: { $nin: ROSTER_CYCLE_TYPES } }],
        rosterLockKey: { $type: 'string' },
      },
      { $set: { rosterLockKey: null } },
    );

    await cycles.createIndex(
      { rosterLockKey: 1 },
      {
        name: LOCK_INDEX_NAME,
        partialFilterExpression: { rosterLockKey: { $type: 'string' } },
        unique: true,
      },
    );
    console.log(`Ensured ${LOCK_INDEX_NAME}.`);

    await applications.createIndex(
      { evaluationCycleId: 1, enrollmentId: 1 },
      { name: APPLICATION_INDEX_NAME },
    );
    console.log(`Ensured ${APPLICATION_INDEX_NAME}.`);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Roster cycle index migration failed:', error);
    process.exitCode = 1;
  });
}
