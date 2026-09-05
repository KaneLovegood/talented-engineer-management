import { Decimal128, MongoClient } from 'mongodb';

async function run() {
  const uri = 'mongodb://100.117.244.101:27017/kstn?directConnection=true';
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db();

    // Cập nhật điểm cho hồ sơ đã duyệt nhưng totalScore = 0
    const result = await db.collection('applications').updateOne(
      { _id: '01a06cf4-2c79-7334-86d3-1f1b7b320b07' as any },
      {
        $set: {
          totalScore: Decimal128.fromString('112.00'),
          scoreBreakdown: [
            {
              criterionCode: 'COMPETITION_AWARD',
              criterionName: 'Giải thưởng cuộc thi',
              score: 0,
              maxScore: 25,
              isAutoScored: true,
            },
            {
              criterionCode: 'CONDUCT_SCORE',
              criterionName: 'Điểm rèn luyện',
              score: 0,
              maxScore: 15,
              isAutoScored: true,
            },
            {
              criterionCode: 'CREDIT_REGULATION',
              criterionName: 'Quy định về tín chỉ',
              score: 10,
              maxScore: 15,
              isAutoScored: true,
            },
            {
              criterionCode: 'FOREIGN_LANGUAGE_CERTIFICATE',
              criterionName: 'Chứng chỉ ngoại ngữ',
              score: 12,
              maxScore: 20,
              isAutoScored: true,
            },
            {
              criterionCode: 'GPA',
              criterionName: 'GPA',
              score: 90,
              maxScore: 100,
              isAutoScored: true,
            },
            {
              criterionCode: 'PROFESSIONAL_TRAINING',
              criterionName: 'Bồi dưỡng chuyên môn',
              score: 0,
              maxScore: 10,
              isAutoScored: true,
            },
            {
              criterionCode: 'SCIENTIFIC_PUBLICATION',
              criterionName: 'Bài báo khoa học',
              score: 0,
              maxScore: 20,
              isAutoScored: true,
            },
          ],
        },
      },
    );

    console.log('SYNC SCORE SUCCESS: Updated', result.modifiedCount, 'applications.');
  } finally {
    await client.close();
  }
}

run();
