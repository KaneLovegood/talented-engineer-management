import 'dotenv/config';

import { MongoClient } from 'mongodb';
import { v7 as uuidv7 } from 'uuid';

export interface ApplicationMigrationResult {
  migratedApplications: string[];
  skippedApplications: string[];
  totalApplications: number;
  totalAttachedAchievementsMigrated: number;
}

export async function runBackfillApplicationAttachedAchievements(
  client: MongoClient,
  dbName?: string,
  apply = false,
): Promise<ApplicationMigrationResult> {
  const db = client.db(dbName);
  const applicationsCollection = db.collection('applications');
  const applicationAchievementsCollection = db.collection('application_achievements');

  const allApplications = await applicationsCollection.find().toArray();
  const migratedApplications: string[] = [];
  const skippedApplications: string[] = [];
  let totalAttachedAchievementsMigrated = 0;

  for (const app of allApplications) {
    if (
      app.attachedAchievementsMigratedAt !== null &&
      app.attachedAchievementsMigratedAt !== undefined &&
      Array.isArray(app.attachedAchievements)
    ) {
      skippedApplications.push(String(app._id));
      continue;
    }

    const legacyItems = await applicationAchievementsCollection
      .find({ applicationId: String(app._id) })
      .sort({ criterionCode: 1, createdAt: 1 })
      .toArray();

    // Deduplicate pairs of (criterionCode, sourceAchievementId) if any legacy duplicates exist
    const seenPairs = new Set<string>();
    const attachedAchievements: Array<{
      _id: string;
      sourceAchievementId: string;
      criterionCode: string;
      achievementSnapshot: Record<string, unknown>;
      reviewStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';
      reviewerComment: string | null;
      createdAt: Date;
    }> = [];

    for (const item of legacyItems) {
      const pairKey = `${item.criterionCode}_${item.sourceAchievementId}`;
      if (seenPairs.has(pairKey)) {
        continue;
      }
      seenPairs.add(pairKey);

      attachedAchievements.push({
        _id: String(item._id ?? uuidv7()),
        sourceAchievementId: String(item.sourceAchievementId),
        criterionCode: String(item.criterionCode),
        achievementSnapshot: (item.achievementSnapshot ?? {}) as Record<string, unknown>,
        reviewStatus: (item.reviewStatus ?? 'PENDING') as
          'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT',
        reviewerComment: item.reviewerComment ? String(item.reviewerComment) : null,
        createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
      });
    }

    // Safety check: ensure bounded size
    if (attachedAchievements.length > 200) {
      throw new Error(
        `Application ${app._id} has ${attachedAchievements.length} attached achievements exceeding safety limit of 200.`,
      );
    }

    if (apply) {
      await applicationsCollection.updateOne(
        { _id: app._id },
        {
          $set: {
            attachedAchievements,
            attachedAchievementsMigratedAt: new Date(),
          },
        },
      );
    }

    migratedApplications.push(String(app._id));
    totalAttachedAchievementsMigrated += attachedAchievements.length;
  }

  return {
    migratedApplications,
    skippedApplications,
    totalApplications: allApplications.length,
    totalAttachedAchievementsMigrated,
  };
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required.');
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const apply = process.argv.includes('--apply');

    const result = await runBackfillApplicationAttachedAchievements(
      client,
      process.env.MONGODB_DATABASE ?? undefined,
      apply,
    );

    console.warn(
      JSON.stringify(
        {
          apply,
          ...result,
        },
        null,
        2,
      ),
    );

    if (!apply) {
      console.warn('Dry run only. Run with --apply to commit changes to database.');
    } else {
      console.warn(
        `Successfully migrated ${result.migratedApplications.length} applications (${result.totalAttachedAchievementsMigrated} attached achievements).`,
      );
    }
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
