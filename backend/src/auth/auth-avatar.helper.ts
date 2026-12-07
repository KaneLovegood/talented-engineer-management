import { createReadStream, existsSync, promises as fsPromises } from 'node:fs';
import { extname, join } from 'node:path';
import type { Readable } from 'node:stream';

import { BadRequestException, NotFoundException } from '@nestjs/common';

import { assertFileMagicBytes } from '../common/utils/file-signature.util';
import type { MinioStorageService } from '../storage/minio-storage.service';
import type { UploadedAvatarFile } from './auth.types';
import type { UsersRepository } from './repositories/users.repository';

export async function uploadUserAvatarAsset(
  usersRepository: UsersRepository,
  minioStorageService: MinioStorageService,
  userId: string,
  file: UploadedAvatarFile,
): Promise<{ avatarUrl: string; message: string; success: boolean }> {
  if (!file) {
    throw new BadRequestException('Vui lòng chọn hình ảnh đại diện.');
  }

  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
    throw new BadRequestException(
      'Định dạng hình ảnh không hợp lệ. Vui lòng chọn tệp JPG, PNG, WEBP hoặc GIF.',
    );
  }

  await assertFileMagicBytes(
    file.path,
    allowedMimeTypes,
    'Nội dung tệp không khớp với định dạng hình ảnh cho phép (Magic Bytes verification failed).',
  );

  const user = await usersRepository.findById(userId);
  if (!user) {
    throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
  }

  const extension = extname(file.originalname).toLowerCase() || '.jpg';
  const storageKey = `avatars/${userId}-${Date.now()}${extension}`;

  if (minioStorageService.isEnabled()) {
    await minioStorageService.uploadFile(storageKey, file.path, file.mimetype);
    if (user.avatarStorageKey) {
      await minioStorageService.deleteFile(user.avatarStorageKey);
    }
    try {
      await fsPromises.unlink(file.path);
    } catch {
      // Ignore unlink failure
    }
  } else {
    const localDir = join(process.cwd(), 'uploads', 'avatars');
    await fsPromises.mkdir(localDir, { recursive: true });
    const destPath = join(localDir, `${userId}-${Date.now()}${extension}`);
    await fsPromises.rename(file.path, destPath);
  }

  const avatarUrl = `/api/auth/avatar/${userId}?t=${Date.now()}`;
  await usersRepository.updateUser(userId, {
    avatarStorageKey: storageKey,
    avatarUrl,
  });

  return {
    avatarUrl,
    message: 'Cập nhật ảnh đại diện thành công.',
    success: true,
  };
}

export async function resolveUserAvatarStream(
  usersRepository: UsersRepository,
  minioStorageService: MinioStorageService,
  userId: string,
): Promise<{ mimeType: string; stream: Readable }> {
  const user = await usersRepository.findById(userId);
  if (!user?.avatarStorageKey) {
    throw new NotFoundException('Người dùng chưa có ảnh đại diện.');
  }

  const ext = extname(user.avatarStorageKey).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.gif': 'image/gif',
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };
  const mimeType = mimeMap[ext] ?? 'image/jpeg';
  const localPath = join(
    process.cwd(),
    'uploads',
    'avatars',
    user.avatarStorageKey.replace(/^avatars\//, ''),
  );

  if (minioStorageService.isEnabled()) {
    try {
      const stream = await minioStorageService.getFileStream(user.avatarStorageKey);
      return { mimeType, stream };
    } catch (error) {
      if (existsSync(localPath)) {
        return { mimeType, stream: createReadStream(localPath) };
      }
      if (error instanceof NotFoundException) {
        await usersRepository.updateUser(userId, {
          avatarStorageKey: null,
          avatarUrl: null,
        });
      }
      throw error;
    }
  }

  if (!existsSync(localPath)) {
    await usersRepository.updateUser(userId, {
      avatarStorageKey: null,
      avatarUrl: null,
    });
    throw new NotFoundException('Không tìm thấy tệp ảnh đại diện.');
  }

  return { mimeType, stream: createReadStream(localPath) };
}
