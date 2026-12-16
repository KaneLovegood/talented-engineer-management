import { Readable } from 'node:stream';

import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { MinioStorageService } from '../../../src/storage/minio-storage.service';
import type { SystemConfigDocument } from '../../../src/system-config/schemas/system-config.schema';
import { SystemConfigService } from '../../../src/system-config/system-config.service';

interface MockConfigModel {
  create: jest.Mock;
  findOne: jest.Mock;
}

interface MockConfigDocument {
  _id: string;
  ogImageStorageKey?: string;
  save: jest.Mock;
  shortName?: string;
  sitemapEnabled?: boolean;
  systemName: string;
}

describe('SystemConfigService', () => {
  let service: SystemConfigService;
  let mockConfigModel: MockConfigModel;
  let mockMinioStorageService: {
    deleteFile: jest.Mock;
    getFileStream: jest.Mock;
    isEnabled: jest.Mock;
    uploadFile: jest.Mock;
  };

  beforeEach(() => {
    mockConfigModel = {
      create: jest.fn(),
      findOne: jest.fn(),
    };
    mockMinioStorageService = {
      deleteFile: jest.fn().mockResolvedValue(undefined),
      getFileStream: jest.fn(),
      isEnabled: jest.fn().mockReturnValue(true),
      uploadFile: jest.fn().mockResolvedValue(undefined),
    };
    service = new SystemConfigService(
      mockConfigModel as unknown as Model<SystemConfigDocument>,
      mockMinioStorageService as unknown as MinioStorageService,
    );
  });

  describe('getConfig', () => {
    it('returns existing config if found', async () => {
      const existingConfig = {
        _id: 'config-1',
        systemName: 'IUH KSTN',
      };
      mockConfigModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingConfig),
      });

      const result = await service.getConfig();
      expect(result).toBe(existingConfig);
      expect(mockConfigModel.create).not.toHaveBeenCalled();
    });

    it('creates and returns default config when none exists', async () => {
      const createdConfig = {
        _id: 'new-config',
        systemName: 'Hệ thống Quản lý Kỹ sư tài năng - IUH',
      };
      mockConfigModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockConfigModel.create.mockResolvedValue(createdConfig);

      const result = await service.getConfig();
      expect(mockConfigModel.create).toHaveBeenCalledWith({});
      expect(result).toBe(createdConfig);
    });
  });

  describe('safe config responses', () => {
    it('returns an allow-listed public config without SMTP or storage internals', async () => {
      const config = {
        logoStorageKey: 'system-assets/private-key.png',
        shortName: 'KSTN',
        smtpHost: 'smtp.example.edu.vn',
        smtpPassword: 'super-secret',
        systemName: 'IUH KSTN',
      };
      mockConfigModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(config) });

      const result = await service.getPublicConfig();

      expect(result).toEqual({ shortName: 'KSTN', systemName: 'IUH KSTN' });
      expect(result).not.toHaveProperty('smtpPassword');
      expect(result).not.toHaveProperty('smtpHost');
      expect(result).not.toHaveProperty('logoStorageKey');
    });

    it('sanitizes assistantConfig in getPublicConfig to never leak internal instructions or staff docs', async () => {
      const config = {
        assistantConfig: {
          assistantName: 'Trợ lý KSTN',
          enabled: true,
          knowledgeDocuments: [
            {
              audience: 'STAFF',
              category: 'Nội bộ',
              content: 'Tài liệu nội bộ chỉ dành cho giảng viên',
              id: 'doc-staff',
              isActive: true,
              title: 'Nội bộ',
              updatedAt: '2026-11-20T00:00:00.000Z',
            },
          ],
          modelOverride: 'gemini-2.5-flash',
          systemInstructions: 'Bí mật hệ thống',
          temperature: 0.2,
          welcomeGreeting: 'Xin chào!',
        },
        shortName: 'KSTN',
      };
      mockConfigModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(config) });

      const result = await service.getPublicConfig();

      expect(result.assistantConfig).toEqual({
        assistantName: 'Trợ lý KSTN',
        enabled: true,
        welcomeGreeting: 'Xin chào!',
      });
      expect(result.assistantConfig).not.toHaveProperty('systemInstructions');
      expect(result.assistantConfig).not.toHaveProperty('knowledgeDocuments');
      expect(result.assistantConfig).not.toHaveProperty('modelOverride');
    });

    it('returns admin SMTP settings with a configured flag but never the password', async () => {
      const config = {
        shortName: 'KSTN',
        smtpHost: 'smtp.example.edu.vn',
        smtpPassword: 'super-secret',
      };
      mockConfigModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(config) });

      const result = await service.getAdminConfig();

      expect(result).toMatchObject({
        shortName: 'KSTN',
        smtpHost: 'smtp.example.edu.vn',
        smtpPasswordConfigured: true,
      });
      expect(result).not.toHaveProperty('smtpPassword');
    });
  });

  describe('updateConfig', () => {
    it('keeps the stored SMTP password when the update sends an empty value', async () => {
      const config = {
        save: jest.fn().mockResolvedValue(undefined),
        smtpPassword: 'existing-secret',
        systemName: 'Old Name',
      };
      mockConfigModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(config) });

      const result = await service.updateConfig({
        smtpPassword: '',
        systemName: 'Updated Name',
      });

      expect(result.smtpPassword).toBe('existing-secret');
      expect(result.systemName).toBe('Updated Name');
      expect(config.save).toHaveBeenCalled();
    });

    it('does not persist env-echoed smtpHost when DB has no smtpPassword and none is submitted', async () => {
      const envConfigService = {
        get: jest.fn((key: string) =>
          key === 'SMTP_URL'
            ? 'smtp://kstn.fit%40iuh.edu.vn:env-secret@smtp.office365.com:587'
            : undefined,
        ),
      };
      const serviceWithEnv = new SystemConfigService(
        mockConfigModel as unknown as Model<SystemConfigDocument>,
        mockMinioStorageService as unknown as MinioStorageService,
        envConfigService as never,
      );
      const config = {
        save: jest.fn().mockResolvedValue(undefined),
        smtpHost: '',
        smtpPassword: '',
        smtpUser: '',
        systemName: 'Old Name',
      };
      mockConfigModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(config) });

      await serviceWithEnv.updateConfig({
        smtpHost: 'smtp.office365.com',
        smtpPort: 587,
        smtpSecure: false,
        smtpUser: 'kstn.fit@iuh.edu.vn',
        systemName: 'Updated Name',
      });

      expect(config.smtpHost).toBe('');
      expect(config.smtpUser).toBe('');
      expect(config.systemName).toBe('Updated Name');
      expect(config.save).toHaveBeenCalled();
    });

    it('updates existing config and saves', async () => {
      const existingConfig: MockConfigDocument = {
        _id: 'config-1',
        save: jest.fn().mockResolvedValue(true),
        shortName: 'Old Short Name',
        systemName: 'Old Name',
      };
      mockConfigModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingConfig),
      });

      const dto = {
        shortName: 'NEW KSTN',
        systemName: 'New System Name',
      };

      const result = await service.updateConfig(dto);
      expect(existingConfig.systemName).toBe('New System Name');
      expect(existingConfig.shortName).toBe('NEW KSTN');
      expect(existingConfig.save).toHaveBeenCalled();
      expect(result).toBe(existingConfig);
    });

    it('creates config with dto if none exists', async () => {
      mockConfigModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      const createdConfig = {
        _id: 'config-created',
        systemName: 'Custom Name',
      };
      mockConfigModel.create.mockResolvedValue(createdConfig);

      const result = await service.updateConfig({ systemName: 'Custom Name' });
      expect(mockConfigModel.create).toHaveBeenCalledWith({ systemName: 'Custom Name' });
      expect(result).toBe(createdConfig);
    });

    it('updates sitemap configuration fields correctly', async () => {
      const existingConfig: MockConfigDocument & Record<string, unknown> = {
        _id: 'config-1',
        save: jest.fn().mockResolvedValue(true),
        systemName: 'IUH KSTN',
      };
      mockConfigModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingConfig),
      });

      const dto = {
        sitemapChangeFreq: 'daily',
        sitemapCustomUrls: '/admissions',
        sitemapEnabled: false,
        sitemapPriority: 0.7,
      };

      const result = await service.updateConfig(dto);
      expect(result).toBe(existingConfig);
      expect(existingConfig.sitemapEnabled).toBe(false);
      expect(existingConfig.sitemapChangeFreq).toBe('daily');
      expect(existingConfig.sitemapPriority).toBe(0.7);
      expect(existingConfig.sitemapCustomUrls).toBe('/admissions');
      expect(existingConfig.save).toHaveBeenCalled();
    });
  });

  describe('uploadOgImage', () => {
    it('rejects unsupported mime types', async () => {
      await expect(
        service.uploadOgImage({
          mimetype: 'application/pdf',
          originalname: 'document.pdf',
          path: '/tmp/doc.pdf',
          size: 1024,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('uploads valid image to minio and updates config', async () => {
      const existingConfig: MockConfigDocument & Record<string, unknown> = {
        _id: 'config-1',
        ogImageStorageKey: 'system-assets/old.png',
        save: jest.fn().mockResolvedValue(true),
        systemName: 'IUH KSTN',
      };
      mockConfigModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingConfig),
      });

      const file = {
        mimetype: 'image/png',
        originalname: 'og-share.png',
        path: '/tmp/fake-og.png',
        size: 2048,
      };

      const result = await service.uploadOgImage(file);
      expect(result.success).toBe(true);
      expect(result.url).toMatch(/^\/api\/system-config\/asset\/og-image-/);
      expect(mockMinioStorageService.uploadFile).toHaveBeenCalled();
      expect(mockMinioStorageService.deleteFile).toHaveBeenCalledWith('system-assets/old.png');
    });
  });

  describe('uploadFavicon', () => {
    it('rejects unsupported mime and extension', async () => {
      await expect(
        service.uploadFavicon({
          mimetype: 'application/pdf',
          originalname: 'document.pdf',
          path: '/tmp/doc.pdf',
          size: 1024,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('uploads valid favicon and updates config', async () => {
      const existingConfig: MockConfigDocument & Record<string, unknown> = {
        _id: 'config-1',
        faviconStorageKey: 'system-assets/old-fav.ico',
        save: jest.fn().mockResolvedValue(true),
        systemName: 'IUH KSTN',
      };
      mockConfigModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingConfig),
      });

      const file = {
        mimetype: 'image/x-icon',
        originalname: 'favicon.ico',
        path: '/tmp/favicon.ico',
        size: 512,
      };

      const result = await service.uploadFavicon(file);
      expect(result.success).toBe(true);
      expect(result.url).toMatch(/^\/api\/system-config\/asset\/favicon-/);
      expect(mockMinioStorageService.uploadFile).toHaveBeenCalled();
      expect(mockMinioStorageService.deleteFile).toHaveBeenCalledWith('system-assets/old-fav.ico');
    });
  });

  describe('uploadLogo', () => {
    it('rejects unsupported mime and extension', async () => {
      await expect(
        service.uploadLogo({
          mimetype: 'text/plain',
          originalname: 'file.txt',
          path: '/tmp/file.txt',
          size: 1024,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('uploads valid logo and updates config', async () => {
      const existingConfig: MockConfigDocument & Record<string, unknown> = {
        _id: 'config-1',
        logoStorageKey: 'system-assets/old-logo.png',
        save: jest.fn().mockResolvedValue(true),
        systemName: 'IUH KSTN',
      };
      mockConfigModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingConfig),
      });

      const file = {
        mimetype: 'image/png',
        originalname: 'logo.png',
        path: '/tmp/logo.png',
        size: 2048,
      };

      const result = await service.uploadLogo(file);
      expect(result.success).toBe(true);
      expect(result.url).toMatch(/^\/api\/system-config\/asset\/logo-/);
      expect(mockMinioStorageService.uploadFile).toHaveBeenCalled();
      expect(mockMinioStorageService.deleteFile).toHaveBeenCalledWith('system-assets/old-logo.png');
    });
  });

  describe('getAssetStream', () => {
    it('throws BadRequestException for invalid filenames with path traversal', async () => {
      await expect(service.getAssetStream('../../secret.txt')).rejects.toThrow(BadRequestException);
    });

    it('returns stream from minio if enabled', async () => {
      const stream = new Readable();
      stream.push(null);
      mockMinioStorageService.getFileStream.mockResolvedValue(stream);

      const result = await service.getAssetStream('test-image.png');
      expect(result.mimeType).toBe('image/png');
      expect(result.stream).toBe(stream);
      expect(mockMinioStorageService.getFileStream).toHaveBeenCalledWith(
        'system-assets/test-image.png',
      );
    });

    it('throws NotFoundException if minio fails with NotFound and local file does not exist', async () => {
      mockMinioStorageService.getFileStream.mockRejectedValue(
        new NotFoundException('Key not found'),
      );

      await expect(service.getAssetStream('missing-image.png')).rejects.toThrow(NotFoundException);
    });
  });
});
