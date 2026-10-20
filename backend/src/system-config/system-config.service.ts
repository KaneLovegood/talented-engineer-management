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

  private async processAndStoreAsset(
    file: UploadedAssetFile,
    prefix: string,
    oldStorageKey?: string,
  ): Promise<{ filename: string; storageKey: string; url: string }> {
    const extension = extname(file.originalname).toLowerCase() || '.png';
    const filename = `${prefix}-${Date.now()}-${uuidv7().slice(0, 8)}${extension}`;
    const storageKey = `system-assets/${filename}`;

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
    return { filename, storageKey, url };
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

    const config = await this.getConfig();
    const { storageKey, url } = await this.processAndStoreAsset(
      file,
      'og-image',
      config.ogImageStorageKey,
    );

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
   * Uploads an image asset for system favicon.
   */
  async uploadFavicon(
    file: UploadedAssetFile,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    const allowedMimeTypes = [
      'image/x-icon',
      'image/vnd.microsoft.icon',
      'image/ico',
      'image/icon',
      'image/png',
      'image/svg+xml',
      'image/webp',
      'image/jpeg',
    ];
    const allowedExtensions = ['.ico', '.png', '.svg', '.webp', '.jpg', '.jpeg'];
    const extension = extname(file.originalname).toLowerCase();
    const mime = file.mimetype.toLowerCase();

    if (!allowedMimeTypes.includes(mime) && !allowedExtensions.includes(extension)) {
      throw new BadRequestException(
        'Chỉ chấp nhận tệp biểu tượng định dạng ICO, PNG, SVG, WEBP hoặc JPG.',
      );
    }

    const config = await this.getConfig();
    const { storageKey, url } = await this.processAndStoreAsset(
      file,
      'favicon',
      config.faviconStorageKey,
    );

    await this.updateConfig({
      faviconUrl: url,
      faviconStorageKey: storageKey,
    });

    return {
      message: 'Tải biểu tượng Favicon thành công.',
      storageKey,
      success: true,
      url,
    };
  }

  /**
   * Uploads an image asset for system logo.
   */
  async uploadLogo(
    file: UploadedAssetFile,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    const allowedMimeTypes = [
      'image/png',
      'image/svg+xml',
      'image/webp',
      'image/jpeg',
      'image/gif',
    ];
    const allowedExtensions = ['.png', '.svg', '.webp', '.jpg', '.jpeg', '.gif'];
    const extension = extname(file.originalname).toLowerCase();
    const mime = file.mimetype.toLowerCase();

    if (!allowedMimeTypes.includes(mime) && !allowedExtensions.includes(extension)) {
      throw new BadRequestException(
        'Chỉ chấp nhận tệp hình ảnh logo định dạng PNG, SVG, WEBP, JPG hoặc GIF.',
      );
    }

    const config = await this.getConfig();
    const { storageKey, url } = await this.processAndStoreAsset(
      file,
      'logo',
      config.logoStorageKey,
    );

    await this.updateConfig({
      logoUrl: url,
      logoStorageKey: storageKey,
    });

    return {
      message: 'Tải logo hệ thống thành công.',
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
      '.ico': 'image/x-icon',
      '.jpeg': 'image/jpeg',
      '.jpg': 'image/jpeg',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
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
