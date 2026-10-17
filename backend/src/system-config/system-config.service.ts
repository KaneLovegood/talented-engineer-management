import { createReadStream, existsSync, promises as fsPromises } from 'node:fs';
import { extname, join } from 'node:path';
import { Readable } from 'node:stream';

import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { MinioStorageService } from '../storage/minio-storage.service';
import { UpdateSystemConfigDto } from './dto/update-system-config.dto';
import { type SystemConfigDocument, SystemConfigEntity } from './schemas/system-config.schema';
import { type UploadedAssetFile } from './system-config.types';

@Injectable()
export class SystemConfigService {
  private readonly logger = new Logger(SystemConfigService.name);

  constructor(
    @InjectModel(SystemConfigEntity.name)
    private readonly configModel: Model<SystemConfigDocument>,
    private readonly minioStorageService: MinioStorageService,
  ) {}

  /**
   * Retrieves the current system configuration.
   * If none exists in the database, automatically creates and returns the default config.
   */
  async getConfig(): Promise<SystemConfigDocument> {
    let config = await this.configModel.findOne().exec();
    if (!config) {
      this.logger.log('No system configuration found, initializing default configuration...');
      config = await this.configModel.create({});
    }
    return config;
  }

  /**
   * Updates the system configuration.
   * Creates the default document first if not already initialized.
   */
  async updateConfig(dto: UpdateSystemConfigDto): Promise<SystemConfigDocument> {
    let config = await this.configModel.findOne().exec();
    if (!config) {
      config = await this.configModel.create(dto);
      return config;
    }

    Object.assign(config, dto);
    await config.save();
    return config;
  }

  /**
   * Uploads an image asset for Open Graph / Social Sharing.
   */
  async uploadOgImage(
    file: UploadedAssetFile,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
      throw new BadRequestException(
        'Chỉ chấp nhận các tệp hình ảnh định dạng JPG, PNG, WEBP hoặc GIF.',
      );
    }

    const extension = extname(file.originalname).toLowerCase() || '.png';
    const filename = `og-image-${Date.now()}-${uuidv7().slice(0, 8)}${extension}`;
    const storageKey = `system-assets/${filename}`;

    const config = await this.getConfig();
    const oldStorageKey = config.ogImageStorageKey;

    if (this.minioStorageService.isEnabled()) {
      await this.minioStorageService.uploadFile(storageKey, file.path, file.mimetype);
      if (oldStorageKey) {
        await this.minioStorageService.deleteFile(oldStorageKey);
      }
      try {
        await fsPromises.unlink(file.path);
      } catch {
        // Ignore unlink failure
      }
    } else {
      const localDir = join(process.cwd(), 'uploads', 'system-assets');
      await fsPromises.mkdir(localDir, { recursive: true });
      const destPath = join(localDir, filename);
      await fsPromises.rename(file.path, destPath);

      if (oldStorageKey) {
        const oldPath = join(
          process.cwd(),
          'uploads',
          'system-assets',
          oldStorageKey.replace(/^system-assets\//, ''),
        );
        try {
          await fsPromises.unlink(oldPath);
        } catch {
          // Ignore old file removal error
        }
      }
    }

    const url = `/api/system-config/asset/${filename}`;
    await this.updateConfig({
      ogImageUrl: url,
      ogImageStorageKey: storageKey,
    });

    return {
      message: 'Tải ảnh đại diện mạng xã hội thành công.',
      storageKey,
      success: true,
      url,
    };
  }

  /**
   * Retrieves a stream of the stored system asset file.
   */
  async getAssetStream(filename: string): Promise<{ mimeType: string; stream: Readable }> {
    if (!/^[\w.-]+$/.test(filename) || filename.includes('..')) {
      throw new BadRequestException('Tên tệp không hợp lệ.');
    }

    const ext = extname(filename).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.gif': 'image/gif',
      '.jpeg': 'image/jpeg',
      '.jpg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };
    const mimeType = mimeMap[ext] ?? 'application/octet-stream';
    const storageKey = `system-assets/${filename}`;

    if (this.minioStorageService.isEnabled()) {
      try {
        const stream = await this.minioStorageService.getFileStream(storageKey);
        return { mimeType, stream };
      } catch (error) {
        if (error instanceof NotFoundException) {
          const localPath = join(process.cwd(), 'uploads', 'system-assets', filename);
          if (existsSync(localPath)) {
            return { mimeType, stream: createReadStream(localPath) };
          }
        }
        throw error;
      }
    }

    const localPath = join(process.cwd(), 'uploads', 'system-assets', filename);
    if (!existsSync(localPath)) {
      throw new NotFoundException('Không tìm thấy tệp tài nguyên.');
    }

    return { mimeType, stream: createReadStream(localPath) };
  }
}
