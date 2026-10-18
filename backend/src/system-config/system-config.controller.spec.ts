import { Readable } from 'node:stream';

import { BadRequestException, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';

import { SystemConfigController } from './system-config.controller';
import type { SystemConfigService } from './system-config.service';

describe('SystemConfigController', () => {
  let controller: SystemConfigController;
  let mockService: {
    getAssetStream: jest.Mock;
    getConfig: jest.Mock;
    updateConfig: jest.Mock;
    uploadOgImage: jest.Mock;
  };

  beforeEach(() => {
    mockService = {
      getAssetStream: jest.fn(),
      getConfig: jest.fn(),
      updateConfig: jest.fn(),
      uploadOgImage: jest.fn(),
    };
    controller = new SystemConfigController(mockService as unknown as SystemConfigService);
  });

  it('getConfig should return system config', async () => {
    const config = {
      shortName: 'KSTN',
      systemName: 'IUH KSTN',
    };
    mockService.getConfig.mockResolvedValue(config);

    const result = await controller.getConfig();
    expect(result).toBe(config);
    expect(mockService.getConfig).toHaveBeenCalled();
  });

  it('updateConfig should update and return config', async () => {
    const dto = {
      systemName: 'Updated KSTN',
    };
    const updated = {
      shortName: 'KSTN',
      systemName: 'Updated KSTN',
    };
    mockService.updateConfig.mockResolvedValue(updated);

    const result = await controller.updateConfig(dto);
    expect(result).toBe(updated);
    expect(mockService.updateConfig).toHaveBeenCalledWith(dto);
  });

  it('updateConfig should handle SMTP & sitemap fields in dto', async () => {
    const dto = {
      sitemapChangeFreq: 'daily',
      sitemapCustomUrls: '/admissions\n/about',
      sitemapEnabled: true,
      sitemapPriority: 0.9,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: 'kstn@iuh.edu.vn',
    };
    const updated = {
      shortName: 'KSTN',
      ...dto,
      systemName: 'KSTN',
    };
    mockService.updateConfig.mockResolvedValue(updated);

    const result = await controller.updateConfig(dto);
    expect(result).toBe(updated);
    expect(mockService.updateConfig).toHaveBeenCalledWith(dto);
  });

  it('uploadOgImage should throw BadRequestException if no file', async () => {
    await expect(controller.uploadOgImage(undefined)).rejects.toThrow(BadRequestException);
  });

  it('uploadOgImage should delegate to service', async () => {
    const file = {
      mimetype: 'image/png',
      originalname: 'banner.png',
      path: '/tmp/banner.png',
      size: 1024,
    };
    const uploadResult = {
      message: 'Tải ảnh thành công',
      storageKey: 'system-assets/og-image-123.png',
      success: true,
      url: '/api/system-config/asset/og-image-123.png',
    };
    mockService.uploadOgImage.mockResolvedValue(uploadResult);

    const result = await controller.uploadOgImage(file);
    expect(result).toBe(uploadResult);
    expect(mockService.uploadOgImage).toHaveBeenCalledWith(file);
  });

  it('getAsset should set response headers and return StreamableFile', async () => {
    const stream = new Readable();
    stream.push(null);
    mockService.getAssetStream.mockResolvedValue({
      mimeType: 'image/png',
      stream,
    });

    const setHeader = jest.fn();
    const res = { setHeader } as unknown as Response;

    const result = await controller.getAsset('og-image-123.png', res);
    expect(setHeader).toHaveBeenCalledWith('Content-Type', 'image/png');
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'public, max-age=86400');
    expect(result).toBeInstanceOf(StreamableFile);
  });
});
