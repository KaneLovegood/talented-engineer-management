import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, open, rename, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { MinioStorageService } from '../../storage/minio-storage.service';
import type { AchievementAttachmentResponse, UploadedFile } from '../achievement.types';
import { decodeFilename, extensionForMime } from '../lib/achievement-utils';
import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from '../schemas/achievement-file.schema';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import { type FileDocument, FileEntity } from '../schemas/file.schema';

/**
 * Lưu trữ vật lý tệp minh chứng (local disk / Minio): đọc stream, sniff
 * MIME, checksum, di chuyển file an toàn và dọn file không còn tham chiếu.
 * Được AchievementsService (facade) khởi tạo nội bộ và ủy quyền toàn bộ
 * thao tác file cấp thấp.
 */
@Injectable()
export class AchievementFileStorageService {
  private readonly uploadDirectory: string;
  private readonly isMinio: boolean;

  constructor(
    configService: ConfigService,
    private readonly minioStorageService: MinioStorageService,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
  ) {
    this.uploadDirectory =
      configService.get<string>('ACHIEVEMENT_UPLOAD_DIR') ??
      join(process.cwd(), 'uploads', 'achievements');
    this.isMinio =
      (configService.get<string>('STORAGE_PROVIDER') ?? 'local').toLowerCase() === 'minio';
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.uploadDirectory, { recursive: true });
  }

  async resolveFileStream(file: {
    storageKey: string;
    storageProvider?: string;
  }): Promise<Readable> {
    if (file.storageProvider === 'minio') {
      return this.minioStorageService.getFileStream(file.storageKey);
    }

    const fullPath = join(this.uploadDirectory, file.storageKey);
    if (existsSync(fullPath)) {
      return createReadStream(fullPath);
    }

    if (this.minioStorageService.isEnabled()) {
      try {
        return await this.minioStorageService.getFileStream(file.storageKey);
      } catch {
        // Fallback failed
      }
    }

    throw new NotFoundException('Tệp minh chứng không tồn tại trên hệ thống lưu trữ.');
  }

  async detectMimeType(path: string, originalName?: string): Promise<string> {
    const handle = await open(path, 'r');
    try {
      const buffer = Buffer.alloc(4100);
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
      const header = buffer.subarray(0, bytesRead);
      if (header.subarray(0, 5).toString('ascii') === '%PDF-') {
        return 'application/pdf';
      }
      if (
        header.length >= 8 &&
        header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ) {
        return 'image/png';
      }
      if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
        return 'image/jpeg';
      }
      throw new UnsupportedMediaTypeException(
        originalName
          ? `Tệp "${originalName}" không hợp lệ: chỉ chấp nhận PDF, PNG hoặc JPEG (mỗi tệp tối đa 10 MB).`
          : 'Tệp không hợp lệ: chỉ chấp nhận PDF, PNG hoặc JPEG (mỗi tệp tối đa 10 MB).',
      );
    } finally {
      await handle.close();
    }
  }

  async calculateChecksum(path: string): Promise<string> {
    const hash = createHash('sha256');
    await pipeline(
      createReadStream(path),
      new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          hash.update(chunk);
          callback(null, chunk);
        },
      }),
      new Transform({
        transform(_chunk, _encoding, callback) {
          callback();
        },
      }),
    );
    return hash.digest('hex');
  }

  async moveFile(source: string, destination: string): Promise<void> {
    try {
      await rename(source, destination);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EXDEV') {
        throw error;
      }
      await copyFile(source, destination);
      await unlink(source);
    }
  }

  async safeUnlink(path: string): Promise<void> {
    try {
      await unlink(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }

  async removeUnreferencedFiles(fileIds: string[]): Promise<void> {
    for (const fileId of new Set(fileIds)) {
      await this.removeUnreferencedFile(fileId);
    }
  }

  async removeUnreferencedFile(fileId: string): Promise<void> {
    const [
      achievementReferenceCount,
      paperFormReferenceCount,
      appPdfReferenceCount,
      appAchievementRefCount,
      appAttachedRefCount,
    ] = await Promise.all([
      this.achievementFileModel.countDocuments({ fileId, deletedAt: null }),
      this.applicationModel.countDocuments({ paperFormFileId: fileId }),
      this.applicationModel.countDocuments({ applicationPdfFileId: fileId }),
      this.applicationAchievementModel.countDocuments({
        'achievementSnapshot.files.fileId': fileId,
      }),
      this.applicationModel.countDocuments({
        'attachedAchievements.achievementSnapshot.files.fileId': fileId,
      }),
    ]);
    if (
      achievementReferenceCount > 0 ||
      paperFormReferenceCount > 0 ||
      appPdfReferenceCount > 0 ||
      appAchievementRefCount > 0 ||
      appAttachedRefCount > 0
    ) {
      return;
    }
    const file = await this.fileModel.findById(fileId).select('+storageKey').exec();
    if (!file || file.deletedAt) {
      return;
    }
    file.deletedAt = new Date();
    await file.save();
    if (file.storageProvider === 'minio') {
      await this.minioStorageService.deleteFile(file.storageKey);
    } else {
      await this.safeUnlink(join(this.uploadDirectory, file.storageKey));
    }
  }

  private assertCanUploadAttachment(user: AuthUser): void {
    if (
      !user.roleCodes.some((role) =>
        [
          'STUDENT',
          'ACADEMIC_AFFAIRS_REPRESENTATIVE',
          'FACULTY_ADMINISTRATOR',
          'MAJOR_HEAD',
          'KSTN_PROGRAM_COORDINATOR',
        ].includes(role),
      )
    ) {
      throw new ForbiddenException('Bạn không có quyền tải tệp đính kèm.');
    }
  }

  async storeAttachment(
    user: AuthUser,
    uploadedFile: UploadedFile,
  ): Promise<AchievementAttachmentResponse> {
    this.assertCanUploadAttachment(user);
    try {
      const mimeType = await this.detectMimeType(
        uploadedFile.path,
        basename(decodeFilename(uploadedFile.originalname)),
      );
      const checksum = await this.calculateChecksum(uploadedFile.path);
      let file = await this.fileModel
        .findOne({ checksum, uploadedByUserId: user.id })
        .select('+storageKey')
        .lean()
        .exec();
      let duplicate = Boolean(file && !file.deletedAt);

      if (file && !file.deletedAt) {
        if (
          this.isMinio &&
          this.minioStorageService.isEnabled() &&
          file.storageProvider !== 'minio' &&
          file.storageKey
        ) {
          await this.minioStorageService.uploadFile(file.storageKey, uploadedFile.path, mimeType);
          await this.fileModel.updateOne({ _id: file._id }, { $set: { storageProvider: 'minio' } });
        }
        await this.safeUnlink(uploadedFile.path);
      } else {
        const extension = extensionForMime(mimeType);
        const storageKey = `${uuidv7()}${extension}`;
        const destination = join(this.uploadDirectory, storageKey);

        let storageProvider: 'local' | 'minio' = 'local';
        if (this.isMinio && this.minioStorageService.isEnabled()) {
          await this.minioStorageService.uploadFile(storageKey, uploadedFile.path, mimeType);
          await this.safeUnlink(uploadedFile.path);
          storageProvider = 'minio';
        } else {
          await this.moveFile(uploadedFile.path, destination);
        }

        if (file && file.deletedAt) {
          await this.fileModel.updateOne(
            { _id: file._id },
            {
              $set: {
                deletedAt: null,
                originalName: basename(decodeFilename(uploadedFile.originalname)),
                storageProvider,
                storageKey,
                mimeType,
                sizeBytes: uploadedFile.size,
              },
            },
          );
          file = await this.fileModel.findById(file._id).select('+storageKey').lean().exec();
        } else {
          try {
            file = (
              await this.fileModel.create({
                _id: uuidv7(),
                checksum,
                mimeType,
                originalName: basename(decodeFilename(uploadedFile.originalname)),
                sizeBytes: uploadedFile.size,
                storageKey,
                storageProvider,
                uploadedByUserId: user.id,
              })
            ).toObject();
          } catch (error) {
            if (storageProvider === 'minio') {
              await this.minioStorageService.deleteFile(storageKey);
            } else {
              await this.safeUnlink(destination);
            }
            if ((error as { code?: number }).code !== 11000) {
              throw error;
            }
            file = await this.fileModel
              .findOne({ checksum, uploadedByUserId: user.id })
              .lean()
              .exec();
            if (!file) {
              throw error;
            }
            duplicate = true;
          }
        }
      }

      return {
        id: String(file!._id),
        mimeType: file!.mimeType,
        originalName: file!.originalName,
        sizeBytes: file!.sizeBytes,
        duplicate,
      };
    } catch (error) {
      await this.safeUnlink(uploadedFile.path);
      throw error;
    }
  }
}
