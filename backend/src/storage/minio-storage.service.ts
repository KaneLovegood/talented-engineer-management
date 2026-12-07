import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';

import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class MinioStorageService implements OnModuleInit {
  private readonly logger = new Logger(MinioStorageService.name);
  private s3Client: S3Client | null = null;
  private readonly isMinio: boolean;
  private readonly endpoint: string;
  private readonly bucket: string;
  private readonly accessKey: string;
  private readonly secretKey: string;
  private readonly useSsl: boolean;
  private bucketInitialized = false;

  constructor(private readonly configService: ConfigService) {
    const provider = this.configService.get<string>('STORAGE_PROVIDER') ?? 'local';
    this.isMinio = provider.toLowerCase() === 'minio';
    this.endpoint = this.configService.get<string>('MINIO_ENDPOINT') ?? 'http://127.0.0.1:9000';
    this.bucket = this.configService.get<string>('MINIO_BUCKET') ?? 'kstn-achievements';
    this.accessKey = this.isMinio
      ? this.configService.getOrThrow<string>('MINIO_ROOT_USER')
      : (this.configService.get<string>('MINIO_ROOT_USER') ?? '');
    this.secretKey = this.isMinio
      ? this.configService.getOrThrow<string>('MINIO_ROOT_PASSWORD')
      : (this.configService.get<string>('MINIO_ROOT_PASSWORD') ?? '');
    this.useSsl = this.configService.get<string>('MINIO_USE_SSL') === 'true';

    if (this.isMinio) {
      this.s3Client = new S3Client({
        endpoint: this.endpoint,
        region: 'us-east-1',
        credentials: {
          accessKeyId: this.accessKey,
          secretAccessKey: this.secretKey,
        },
        forcePathStyle: true,
        maxAttempts: 1,
        tls: this.useSsl,
      });
    }
  }

  onModuleInit(): void {
    if (this.isMinio && this.s3Client) {
      // Probe MinIO asynchronously with a short timeout so an offline storage node
      // never blocks NestJS startup for 60+ seconds.
      void this.ensureBucketExists(3_000)
        .then(() => {
          this.logger.log(
            `MinIO connected successfully! Bucket: "${this.bucket}" at ${this.endpoint}`,
          );
        })
        .catch((error: unknown) => {
          this.logger.warn(
            `Could not connect to MinIO at ${this.endpoint}. File operations will fail fast until reachable. Error: ${(error as Error).message}`,
          );
        });
    }
  }

  isEnabled(): boolean {
    return this.isMinio && this.s3Client !== null;
  }

  getBucketName(): string {
    return this.bucket;
  }

  async ensureBucketExists(timeoutMs = 3_500): Promise<void> {
    if (!this.s3Client || this.bucketInitialized) {
      return;
    }

    try {
      await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }), {
        abortSignal: AbortSignal.timeout(timeoutMs),
      });
      this.bucketInitialized = true;
    } catch (error: unknown) {
      const err = error as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
        this.logger.log(`Bucket "${this.bucket}" does not exist. Creating bucket...`);
        await this.s3Client.send(new CreateBucketCommand({ Bucket: this.bucket }), {
          abortSignal: AbortSignal.timeout(timeoutMs),
        });
        this.bucketInitialized = true;
        this.logger.log(`Bucket "${this.bucket}" created successfully.`);
      } else {
        throw error;
      }
    }
  }

  async uploadFile(storageKey: string, filePath: string, mimeType: string): Promise<void> {
    if (!this.s3Client) {
      throw new Error('MinIO S3 client is not initialized.');
    }

    try {
      await this.ensureBucketExists();

      const fileStream = createReadStream(filePath);
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        Body: fileStream,
        ContentType: mimeType,
      });

      await this.s3Client.send(command);
      this.logger.log(`Uploaded file to MinIO: key="${storageKey}" bucket="${this.bucket}"`);
    } catch (error) {
      // Giữ chi tiết hạ tầng (endpoint, mã lỗi driver như ECONNREFUSED) trong
      // log server-side, chỉ trả về client thông báo thân thiện để không rò
      // chuỗi infra thô ra UI.
      this.logger.error(
        `MinIO upload failed (endpoint=${this.endpoint}, bucket="${this.bucket}", key="${storageKey}"): ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw new ServiceUnavailableException(
        'Dịch vụ lưu trữ tệp đang gián đoạn. Vui lòng thử lại sau ít phút.',
      );
    }
  }

  async getFileStream(storageKey: string): Promise<Readable> {
    if (!this.s3Client) {
      throw new Error('MinIO S3 client is not initialized.');
    }

    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      });

      const response = await this.s3Client.send(command, {
        abortSignal: AbortSignal.timeout(4_000),
      });
      if (!response.Body) {
        throw new NotFoundException(`Empty body returned from MinIO for key: ${storageKey}`);
      }

      return response.Body as Readable;
    } catch (error) {
      const err = error as {
        name?: string;
        $metadata?: { httpStatusCode?: number };
        message?: string;
      };
      if (
        error instanceof NotFoundException ||
        err.name === 'NoSuchKey' ||
        err.name === 'NotFound' ||
        err.$metadata?.httpStatusCode === 404
      ) {
        if (!(error instanceof NotFoundException)) {
          this.logger.warn(`MinIO object not found (bucket="${this.bucket}", key="${storageKey}")`);
        }
        throw error instanceof NotFoundException
          ? error
          : new NotFoundException(`Tệp không tồn tại trong hệ thống lưu trữ: ${storageKey}`);
      }

      this.logger.error(
        `MinIO download failed (endpoint=${this.endpoint}, bucket="${this.bucket}", key="${storageKey}"): ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw new ServiceUnavailableException(
        'Dịch vụ lưu trữ tệp đang gián đoạn. Vui lòng thử lại sau ít phút.',
      );
    }
  }

  async deleteFile(storageKey: string): Promise<void> {
    if (!this.s3Client) {
      return;
    }

    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      });
      await this.s3Client.send(command);
      this.logger.log(`Deleted file from MinIO: key="${storageKey}"`);
    } catch (error) {
      this.logger.warn(
        `Failed to delete file from MinIO (${storageKey}): ${(error as Error).message}`,
      );
    }
  }
}
