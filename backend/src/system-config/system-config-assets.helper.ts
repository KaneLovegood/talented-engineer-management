import { createReadStream, existsSync, promises as fsPromises } from 'node:fs';
import { extname, join } from 'node:path';
import type { Readable } from 'node:stream';

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';

import { assertFileMagicBytes } from '../common/utils/file-signature.util';
import type { MinioStorageService } from '../storage/minio-storage.service';
import type { UploadedAssetFile } from './system-config.types';

export async function processAndStoreSystemAsset(
  minioStorageService: MinioStorageService,
  file: UploadedAssetFile,
  prefix: string,
  oldStorageKey?: string,
): Promise<{ filename: string; storageKey: string; url: string }> {
  const extension = extname(file.originalname).toLowerCase() || '.png';
  const filename = `${prefix}-${Date.now()}-${uuidv7().slice(0, 8)}${extension}`;
  const storageKey = `system-assets/${filename}`;

  if (minioStorageService.isEnabled()) {
    await minioStorageService.uploadFile(storageKey, file.path, file.mimetype);
    if (oldStorageKey) {
      await minioStorageService.deleteFile(oldStorageKey);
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

export async function validateOgImageAsset(file: UploadedAssetFile): Promise<void> {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
    throw new BadRequestException(
      'Chỉ chấp nhận các tệp hình ảnh định dạng JPG, PNG, WEBP hoặc GIF.',
    );
  }

  await assertFileMagicBytes(
    file.path,
    allowedMimeTypes,
    'Nội dung tệp không khớp với định dạng hình ảnh cho phép (Magic Bytes verification failed).',
  );
}

export async function validateFaviconAsset(file: UploadedAssetFile): Promise<void> {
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

  await assertFileMagicBytes(
    file.path,
    allowedMimeTypes,
    'Nội dung tệp không khớp với định dạng biểu tượng cho phép (Magic Bytes verification failed).',
  );
}

export async function validateLogoAsset(file: UploadedAssetFile): Promise<void> {
  const allowedMimeTypes = ['image/png', 'image/svg+xml', 'image/webp', 'image/jpeg', 'image/gif'];
  const allowedExtensions = ['.png', '.svg', '.webp', '.jpg', '.jpeg', '.gif'];
  const extension = extname(file.originalname).toLowerCase();
  const mime = file.mimetype.toLowerCase();

  if (!allowedMimeTypes.includes(mime) && !allowedExtensions.includes(extension)) {
    throw new BadRequestException(
      'Chỉ chấp nhận tệp hình ảnh logo định dạng PNG, SVG, WEBP, JPG hoặc GIF.',
    );
  }

  await assertFileMagicBytes(
    file.path,
    allowedMimeTypes,
    'Nội dung tệp không khớp với định dạng logo cho phép (Magic Bytes verification failed).',
  );
}

export async function resolveSystemAssetStream(
  minioStorageService: MinioStorageService,
  filename: string,
): Promise<{ mimeType: string; stream: Readable }> {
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
  const localPath = join(process.cwd(), 'uploads', 'system-assets', filename);

  if (minioStorageService.isEnabled()) {
    try {
      const stream = await minioStorageService.getFileStream(storageKey);
      return { mimeType, stream };
    } catch (error) {
      if (existsSync(localPath)) {
        return { mimeType, stream: createReadStream(localPath) };
      }
      throw error;
    }
  }

  if (!existsSync(localPath)) {
    throw new NotFoundException('Không tìm thấy tệp tài nguyên.');
  }

  return { mimeType, stream: createReadStream(localPath) };
}
