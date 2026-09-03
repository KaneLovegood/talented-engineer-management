import { config } from 'dotenv';
import { MongoClient } from 'mongodb';

config({ path: '.env.local' });

async function fix(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required.');
  }

  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DATABASE || undefined);
    const types = database.collection('achievement_types');
    const achievements = database.collection('student_achievements');

    const gpaType = await types.findOne({ code: 'GPA' });
    const transcriptType = await types.findOne({ code: 'ACADEMIC_TRANSCRIPT' });

    if (!gpaType) {
      console.log('[SKIP] GPA type not found — already removed.');
      return;
    }
    if (!transcriptType) {
      throw new Error('ACADEMIC_TRANSCRIPT type not found!');
    }

    const oldId = String(gpaType._id);
    const newId = String(transcriptType._id);

    // Reassign student_achievements from GPA → ACADEMIC_TRANSCRIPT
    const achResult = await achievements.updateMany(
      { achievementTypeId: oldId },
      { $set: { achievementTypeId: newId, updatedAt: new Date() } },
    );
    console.log(
      `[OK] Reassigned ${achResult.modifiedCount} student_achievements: GPA (${oldId}) → ACADEMIC_TRANSCRIPT (${newId})`,
    );

    // Delete the GPA type
    const delResult = await types.deleteOne({ _id: gpaType._id });
    console.log(`[OK] Deleted orphan type "GPA" (deleted: ${delResult.deletedCount})`);

    // Final summary
    const allTypes = await types
      .find({}, { projection: { code: 1, name: 1 } })
      .sort({ code: 1 })
      .toArray();
    console.log('\n--- Final achievement types ---');
    allTypes.forEach((t) => console.log(`  ${t.code}: ${t.name}`));
    console.log('--- Done ---');
  } finally {
    await client.close();
  }
}

fix().catch((err) => {
  console.error('Fix failed:', err);
  process.exit(1);
});
