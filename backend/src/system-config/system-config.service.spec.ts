import type { Model } from 'mongoose';

import type { SystemConfigDocument } from './schemas/system-config.schema';
import { SystemConfigService } from './system-config.service';

interface MockConfigModel {
  create: jest.Mock;
  findOne: jest.Mock;
}

interface MockConfigDocument {
  _id: string;
  save: jest.Mock;
  shortName?: string;
  systemName: string;
}

describe('SystemConfigService', () => {
  let service: SystemConfigService;
  let mockConfigModel: MockConfigModel;

  beforeEach(() => {
    mockConfigModel = {
      create: jest.fn(),
      findOne: jest.fn(),
    };
    service = new SystemConfigService(mockConfigModel as unknown as Model<SystemConfigDocument>);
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

  describe('updateConfig', () => {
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

    it('updates SMTP configuration fields correctly', async () => {
      const existingConfig: MockConfigDocument & Record<string, unknown> = {
        _id: 'config-1',
        save: jest.fn().mockResolvedValue(true),
        systemName: 'IUH KSTN',
      };
      mockConfigModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(existingConfig),
      });

      const dto = {
        smtpFromEmail: 'kstn@iuh.edu.vn',
        smtpFromName: 'Hội đồng KSTN',
        smtpHost: 'smtp.gmail.com',
        smtpPassword: 'secretpassword',
        smtpPort: 465,
        smtpSecure: true,
        smtpUser: 'kstn@iuh.edu.vn',
      };

      const result = await service.updateConfig(dto);
      expect(result).toBe(existingConfig);
      expect(existingConfig.smtpHost).toBe('smtp.gmail.com');
      expect(existingConfig.smtpPort).toBe(465);
      expect(existingConfig.smtpSecure).toBe(true);
      expect(existingConfig.smtpUser).toBe('kstn@iuh.edu.vn');
      expect(existingConfig.save).toHaveBeenCalled();
    });
  });
});
