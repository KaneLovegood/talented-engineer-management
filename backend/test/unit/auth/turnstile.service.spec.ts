import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { TurnstileService } from '../../../src/auth/turnstile.service';

describe('TurnstileService', () => {
  let service: TurnstileService;
  let configService: ConfigService;

  beforeEach(() => {
    configService = new ConfigService({
      CLOUDFLARE_TURNSTILE_SECRET_KEY: '1x00000000000000000000000000000000AA',
      TURNSTILE_ENABLED: 'true',
    });
    service = new TurnstileService(configService);
  });

  it('allows pass in test env when token is omitted', async () => {
    await expect(service.verifyToken(undefined)).resolves.toBeUndefined();
  });

  it('throws BadRequestException when token is empty string in production/enabled mode', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(service.verifyToken('')).rejects.toThrow(BadRequestException);
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  it('bypasses check when TURNSTILE_ENABLED is false', async () => {
    const disabledConfig = new ConfigService({
      TURNSTILE_ENABLED: 'false',
    });
    const disabledService = new TurnstileService(disabledConfig);
    await expect(disabledService.verifyToken(undefined)).resolves.toBeUndefined();
  });
});
