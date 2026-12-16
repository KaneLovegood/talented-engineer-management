import { Readable } from 'node:stream';

import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import { MinioStorageService } from '../../../src/storage/minio-storage.service';

const mockSend = jest.fn();

jest.mock('@aws-sdk/client-s3', () => {
  return {
    CreateBucketCommand: jest.fn().mockImplementation((args) => args),
    DeleteObjectCommand: jest.fn().mockImplementation((args) => args),
    GetObjectCommand: jest.fn().mockImplementation((args) => args),
    HeadBucketCommand: jest.fn().mockImplementation((args) => args),
    PutObjectCommand: jest.fn().mockImplementation((args) => args),
    S3Client: jest.fn().mockImplementation(() => ({
      send: mockSend,
    })),
  };
});

describe('MinioStorageService', () => {
  let service: MinioStorageService;
  let configService: jest.Mocked<ConfigService>;

  beforeEach(() => {
    jest.clearAllMocks();
    configService = {
      get: jest.fn((key: string) => {
        if (key === 'STORAGE_PROVIDER') {
          return 'minio';
        }
        if (key === 'MINIO_ENDPOINT') {
          return 'http://127.0.0.1:9000';
        }
        if (key === 'MINIO_BUCKET') {
          return 'kstn-achievements';
        }
        if (key === 'MINIO_USE_SSL') {
          return 'false';
        }
        return undefined;
      }),
      getOrThrow: jest.fn((key: string) => {
        if (key === 'MINIO_ROOT_USER') {
          return 'minioadmin';
        }
        if (key === 'MINIO_ROOT_PASSWORD') {
          return 'miniopass';
        }
        throw new Error(`Unexpected key ${key}`);
      }),
    } as unknown as jest.Mocked<ConfigService>;

    service = new MinioStorageService(configService);
  });

  describe('getFileStream', () => {
    it('returns a readable stream when the object exists in MinIO', async () => {
      const fakeStream = Readable.from(Buffer.from('image-bytes'));
      mockSend.mockResolvedValueOnce({ Body: fakeStream });

      const result = await service.getFileStream('avatars/user-123.png');
      expect(result).toBe(fakeStream);
    });

    it('throws NotFoundException when MinIO returns NoSuchKey', async () => {
      const error = new Error('The specified key does not exist.');
      error.name = 'NoSuchKey';
      mockSend.mockRejectedValueOnce(error);

      await expect(service.getFileStream('avatars/missing.png')).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when MinIO returns 404 httpStatusCode', async () => {
      const error = Object.assign(new Error('Object not found'), {
        $metadata: { httpStatusCode: 404 },
      });
      mockSend.mockRejectedValueOnce(error);

      await expect(service.getFileStream('avatars/missing.png')).rejects.toThrow(NotFoundException);
    });

    it('throws ServiceUnavailableException when MinIO experiences connection or server errors', async () => {
      const error = new Error('connect ECONNREFUSED 127.0.0.1:9000');
      mockSend.mockRejectedValueOnce(error);

      await expect(service.getFileStream('avatars/user.png')).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });

  describe('deleteFile', () => {
    it('deletes an object from MinIO', async () => {
      mockSend.mockResolvedValueOnce({});
      await expect(service.deleteFile('avatars/user.png')).resolves.toBeUndefined();
    });

    it('handles delete errors gracefully without throwing', async () => {
      mockSend.mockRejectedValueOnce(new Error('Delete error'));
      await expect(service.deleteFile('avatars/user.png')).resolves.toBeUndefined();
    });
  });
});
