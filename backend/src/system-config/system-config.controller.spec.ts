import { SystemConfigController } from './system-config.controller';
import type { SystemConfigService } from './system-config.service';

describe('SystemConfigController', () => {
  let controller: SystemConfigController;
  let mockService: {
    getConfig: jest.Mock;
    updateConfig: jest.Mock;
  };

  beforeEach(() => {
    mockService = {
      getConfig: jest.fn(),
      updateConfig: jest.fn(),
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

  it('updateConfig should handle SMTP fields in dto', async () => {
    const dto = {
      smtpHost: 'smtp.gmail.com',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: 'kstn@iuh.edu.vn',
    };
    const updated = {
      shortName: 'KSTN',
      smtpHost: 'smtp.gmail.com',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: 'kstn@iuh.edu.vn',
      systemName: 'KSTN',
    };
    mockService.updateConfig.mockResolvedValue(updated);

    const result = await controller.updateConfig(dto);
    expect(result).toBe(updated);
    expect(mockService.updateConfig).toHaveBeenCalledWith(dto);
  });
});
