import { config } from 'dotenv';
import { MongoClient } from 'mongodb';

config({ path: '.env.local' });

/**
 * Migration: Sync achievement type codes with CRITERION_CATALOG
 *
 * Situation: Both old codes and new codes already exist in DB (from multiple seed runs).
 * Strategy:
 *   1. For each old→new pair: find references in student_achievements that point to OLD type
 *   2. Reassign those references to point to the NEW type _id
 *   3. Delete the OLD type document
 *
 * Also removes:
 *   - GPA (a leftover type that was seeded erroneously; now covered by ACADEMIC_TRANSCRIPT)
 *   - LANGUAGE_CERTIFICATE (old alias of FOREIGN_LANGUAGE_CERTIFICATE)
 *
 * This migration is IDEMPOTENT: running it multiple times is safe.
 */

const MERGES: Array<{ oldCode: string; newCode: string }> = [
  { oldCode: 'RESEARCH_PUBLICATION', newCode: 'SCIENTIFIC_PUBLICATION' },
  { oldCode: 'ACADEMIC_AWARD', newCode: 'COMPETITION_AWARD' },
  { oldCode: 'CERTIFICATE', newCode: 'FOREIGN_LANGUAGE_CERTIFICATE' },
];

// Codes to delete outright (no successor — just orphaned legacy types)
const DELETE_CODES = ['GPA', 'LANGUAGE_CERTIFICATE'];

async function migrate(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required.');
  }

  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);

    const achievementTypes = database.collection('achievement_types');
    const studentAchievements = database.collection('student_achievements');

    // ---- Phase 1: Merge old → new ----
    for (const { oldCode, newCode } of MERGES) {
      const oldType = await achievementTypes.findOne({ code: oldCode });
      if (!oldType) {
        console.log(`[SKIP] Old type "${oldCode}" not found — already removed.`);
        continue;
      }

      const newType = await achievementTypes.findOne({ code: newCode });
      if (!newType) {
        console.warn(`[WARN] New type "${newCode}" not found — cannot migrate. Skipping.`);
        continue;
      }

      const oldId = String(oldType._id);
      const newId = String(newType._id);

      // Reassign student_achievements from old → new type
      const achResult = await studentAchievements.updateMany(
        { achievementTypeId: oldId },
        { $set: { achievementTypeId: newId, updatedAt: new Date() } },
      );
      console.log(
        `[OK] Reassigned ${achResult.modifiedCount} student_achievements: "${oldCode}" (${oldId}) → "${newCode}" (${newId})`,
      );

      // Delete old type document
      const delResult = await achievementTypes.deleteOne({ _id: oldType._id });
      console.log(`[OK] Deleted old type "${oldCode}" (deleted: ${delResult.deletedCount})`);
    }

    // ---- Phase 2: Delete orphan types ----
    for (const code of DELETE_CODES) {
      const type = await achievementTypes.findOne({ code });
      if (!type) {
        console.log(`[SKIP] Orphan type "${code}" not found — already removed.`);
        continue;
      }

      const typeId = String(type._id);
      const refCount = await studentAchievements.countDocuments({ achievementTypeId: typeId });
      if (refCount > 0) {
        console.warn(
          `[WARN] Cannot delete "${code}": ${refCount} student_achievements still reference it. Manual cleanup required.`,
        );
        continue;
      }

      const delResult = await achievementTypes.deleteOne({ _id: type._id });
      console.log(`[OK] Deleted orphan type "${code}" (deleted: ${delResult.deletedCount})`);
    }

    // ---- Summary ----
    const allTypes = await achievementTypes
      .find({}, { projection: { code: 1, name: 1 } })
      .sort({ code: 1 })
      .toArray();
    console.log('\n--- Achievement types remaining ---');
    allTypes.forEach((t) => console.log(`  ${t.code}: ${t.name}`));
    console.log('--- Done ---\n');
  } finally {
    await client.close();
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
