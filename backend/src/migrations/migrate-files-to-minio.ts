import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { config } from 'dotenv';
import { MongoClient } from 'mongodb';

if (existsSync('.env.local')) {
  config({ path: '.env.local' });
}
config();

async function migrateFilesToMinio(): Promise<void> {
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://localhost:27017/kstn?directConnection=true';
  const minioEndpoint = process.env.MINIO_ENDPOINT || 'http://127.0.0.1:9000';
  const minioBucket = process.env.MINIO_BUCKET || 'kstn-achievements';
  const minioAccessKey = process.env.MINIO_ROOT_USER;
  const minioSecretKey = process.env.MINIO_ROOT_PASSWORD;
  if (!minioAccessKey || !minioSecretKey) {
    throw new Error('MINIO_ROOT_USER and MINIO_ROOT_PASSWORD are required for migration.');
  }
  const minioUseSsl = process.env.MINIO_USE_SSL === 'true';
  const uploadDir =
    process.env.ACHIEVEMENT_UPLOAD_DIR || join(process.cwd(), 'uploads', 'achievements');

  console.log('--- Bắt đầu di chuyển tệp minh chứng lên MinIO ---');
  console.log(`MinIO Endpoint: ${minioEndpoint}`);
  console.log(`MinIO Bucket:   ${minioBucket}`);
  console.log(`Thư mục local:  ${uploadDir}`);

  const s3Client = new S3Client({
    endpoint: minioEndpoint,
    region: 'us-east-1',
    credentials: {
      accessKeyId: minioAccessKey,
      secretAccessKey: minioSecretKey,
    },
    forcePathStyle: true,
    tls: minioUseSsl,
  });

  // 1. Đảm bảo bucket tồn tại
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: minioBucket }));
    console.log(`Bucket "${minioBucket}" đã sẵn sàng.`);
  } catch (err: unknown) {
    const error = err as { name?: string; $metadata?: { httpStatusCode?: number } };
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      console.log(`Bucket "${minioBucket}" chưa có. Đang tự động tạo...`);
      await s3Client.send(new CreateBucketCommand({ Bucket: minioBucket }));
      console.log(`Đã tạo bucket "${minioBucket}" thành công.`);
    } else {
      console.error(`Không thể kết nối đến MinIO hoặc kiểm tra bucket:`, err);
      throw err;
    }
  }

  // 2. Kết nối MongoDB
  const client = new MongoClient(mongoUri);
  try {
    await client.connect();
    const db = client.db();
    const filesCollection = db.collection('files');

    const localFiles = await filesCollection
      .find({
        deletedAt: null,
        storageProvider: { $ne: 'minio' },
      })
      .toArray();

    console.log(`Tìm thấy ${localFiles.length} tệp cần đồng bộ lên MinIO.`);

    let migratedCount = 0;
    let missingDiskCount = 0;
    let errorCount = 0;

    for (const file of localFiles) {
      const storageKey = file.storageKey as string;
      if (!storageKey) {
        console.warn(`[Bỏ qua] Tệp ID ${file._id} không có storageKey.`);
        continue;
      }

      const filePath = join(uploadDir, storageKey);
      if (!existsSync(filePath)) {
        console.warn(
          `[Không tìm thấy trên đĩa] Tệp ${file.originalName} (${storageKey}) không tồn tại ở ${filePath}`,
        );
        missingDiskCount++;
        continue;
      }

      try {
        const fileContent = readFileSync(filePath);
        await s3Client.send(
          new PutObjectCommand({
            Bucket: minioBucket,
            Key: storageKey,
            Body: fileContent,
            ContentType: file.mimeType || 'application/octet-stream',
          }),
        );

        await filesCollection.updateOne({ _id: file._id }, { $set: { storageProvider: 'minio' } });

        migratedCount++;
        console.log(
          `[Đã đồng bộ ${migratedCount}/${localFiles.length}] ${file.originalName} -> MinIO: ${storageKey}`,
        );
      } catch (err) {
        console.error(`[Lỗi đồng bộ] Tệp ${file.originalName} (${storageKey}):`, err);
        errorCount++;
      }
    }

    console.log('\n--- Hoàn tất di chuyển ---');
    console.log(`Tổng số tệp quét:      ${localFiles.length}`);
    console.log(`Đã tải lên MinIO:      ${migratedCount}`);
    console.log(`Không có trên ổ đĩa:   ${missingDiskCount}`);
    console.log(`Lỗi khi tải lên:       ${errorCount}`);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  migrateFilesToMinio().catch((err) => {
    console.error('Lỗi nghiêm trọng khi chạy script di chuyển:', err);
    process.exitCode = 1;
  });
}
