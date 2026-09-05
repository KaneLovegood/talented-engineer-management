import { MongoClient } from 'mongodb';

async function run() {
  const uri = 'mongodb://100.117.244.101:27017/kstn?directConnection=true';
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db();

    // Cập nhật title của bản ghi IELTS cũ bị dính "- 6" hoặc ngược thứ tự
    const result = await db
      .collection('student_achievements')
      .updateMany(
        { title: { $regex: 'IELTS Academic', $options: 'i' } },
        { $set: { title: '(Tiếng Anh) IELTS' } },
      );
    console.log('CLEANUP SUCCESS: Updated', result.modifiedCount, 'documents.');

    const achs = await db.collection('student_achievements').find().toArray();
    console.log('ALL CURRENT ACHIEVEMENTS:');
    achs.forEach((a) => {
      console.log(
        `- [${a._id}] title="${a.title}" numericValue=${a.numericValue} level="${a.level}"`,
      );
    });
  } finally {
    await client.close();
  }
}

run().catch(console.error);
