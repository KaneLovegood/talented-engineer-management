import { Readable } from 'node:stream';

import { BadRequestException, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';

import { SystemConfigController } from '../../../src/system-config/system-config.controller';
import type { SystemConfigService } from '../../../src/system-config/system-config.service';

describe('SystemConfigController', () => {
  let controller: SystemConfigController;
  let mockService: {
    getAssetStream: jest.Mock;
    getAdminConfig: jest.Mock;
    getConfig: jest.Mock;
    getPublicConfig: jest.Mock;
    testSmtp: jest.Mock;
    updateConfig: jest.Mock;
    updateAdminConfig: jest.Mock;
    uploadFavicon: jest.Mock;
    uploadLogo: jest.Mock;
    uploadOgImage: jest.Mock;
  };

  beforeEach(() => {
    mockService = {
      getAssetStream: jest.fn(),
      getAdminConfig: jest.fn(),
      getConfig: jest.fn(),
      getPublicConfig: jest.fn(),
      testSmtp: jest.fn(),
      updateConfig: jest.fn(),
      updateAdminConfig: jest.fn(),
      uploadFavicon: jest.fn(),
      uploadLogo: jest.fn(),
      uploadOgImage: jest.fn(),
    };
    controller = new SystemConfigController(mockService as unknown as SystemConfigService);
  });

  it('getConfig should return only the public system config', async () => {
    const config = {
      shortName: 'KSTN',
      systemName: 'IUH KSTN',
    };
    mockService.getPublicConfig.mockResolvedValue(config);

    const result = await controller.getConfig();
    expect(result).toBe(config);
    expect(mockService.getPublicConfig).toHaveBeenCalled();
  });

  it('getAdminConfig should return the redacted admin config', async () => {
    const config = {
      smtpHost: 'smtp.example.edu.vn',
      smtpPasswordConfigured: true,
    };
    mockService.getAdminConfig.mockResolvedValue(config);

    await expect(controller.getAdminConfig()).resolves.toBe(config);
    expect(mockService.getAdminConfig).toHaveBeenCalled();
  });

  it('updateConfig should update and return config', async () => {
    const dto = {
      systemName: 'Updated KSTN',
    };
    const updated = {
      shortName: 'KSTN',
      systemName: 'Updated KSTN',
    };
    mockService.updateAdminConfig.mockResolvedValue(updated);

    const result = await controller.updateConfig(dto);
    expect(result).toBe(updated);
    expect(mockService.updateAdminConfig).toHaveBeenCalledWith(dto, undefined);
  });

  it('testSmtp should delegate to service', async () => {
    const expected = { message: 'Thành công', success: true };
    mockService.testSmtp.mockResolvedValue(expected);

    const result = await controller.testSmtp({ toEmail: 'test@iuh.edu.vn' });
    expect(result).toBe(expected);
    expect(mockService.testSmtp).toHaveBeenCalledWith({ toEmail: 'test@iuh.edu.vn' });
  });

  it('uploadOgImage should throw if file is not provided', async () => {
    await expect(controller.uploadOgImage(undefined)).rejects.toThrow(BadRequestException);
  });

  it('uploadOgImage should delegate to service when file is present', async () => {
    const file = {
      fieldname: 'file',
      mimetype: 'image/png',
      originalname: 'og-image.png',
      path: '/tmp/test.png',
      size: 1024,
    };
    const uploadResult = {
      message: 'Success',
      storageKey: 'system-assets/og-image-123.png',
      success: true,
      url: '/api/system-config/asset/og-image-123.png',
    };
    mockService.uploadOgImage.mockResolvedValue(uploadResult);

    const result = await controller.uploadOgImage(file);
    expect(result).toBe(uploadResult);
    expect(mockService.uploadOgImage).toHaveBeenCalledWith(file);
  });

  it('uploadFavicon should throw if file is not provided', async () => {
    await expect(controller.uploadFavicon(undefined)).rejects.toThrow(BadRequestException);
  });

  it('uploadFavicon should delegate to service when file is present', async () => {
    const file = {
      fieldname: 'file',
      mimetype: 'image/x-icon',
      originalname: 'favicon.ico',
      path: '/tmp/favicon.ico',
      size: 512,
    };
    const uploadResult = {
      message: 'Success',
      storageKey: 'system-assets/favicon-123.ico',
      success: true,
      url: '/api/system-config/asset/favicon-123.ico',
    };
    mockService.uploadFavicon.mockResolvedValue(uploadResult);

    const result = await controller.uploadFavicon(file);
    expect(result).toBe(uploadResult);
    expect(mockService.uploadFavicon).toHaveBeenCalledWith(file);
  });

  it('uploadLogo should throw if file is not provided', async () => {
    await expect(controller.uploadLogo(undefined)).rejects.toThrow(BadRequestException);
  });

  it('uploadLogo should delegate to service when file is present', async () => {
    const file = {
      fieldname: 'file',
      mimetype: 'image/png',
      originalname: 'logo.png',
      path: '/tmp/logo.png',
      size: 2048,
    };
    const uploadResult = {
      message: 'Success',
      storageKey: 'system-assets/logo-123.png',
      success: true,
      url: '/api/system-config/asset/logo-123.png',
    };
    mockService.uploadLogo.mockResolvedValue(uploadResult);

    const result = await controller.uploadLogo(file);
    expect(result).toBe(uploadResult);
    expect(mockService.uploadLogo).toHaveBeenCalledWith(file);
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
