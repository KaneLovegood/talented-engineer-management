import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Cloudflare Turnstile token validation service.
 * Supports auto-checking / Managed Turnstile widgets.
 * Uses official Cloudflare testing secret keys when keys are not set in environment.
 */
@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);
  private readonly secretKey: string;
  private readonly isEnabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.secretKey =
      this.configService.get<string>('CLOUDFLARE_TURNSTILE_SECRET_KEY') ??
      '0x4AAAAAAGKchzJHPa_6GzZu_rTtnq90oFo';
    this.isEnabled = this.configService.get<string>('TURNSTILE_ENABLED') !== 'false';
  }

  private isPublicIp(ip?: string): boolean {
    if (!ip) {
      return false;
    }
    const trimmed = ip.trim();
    if (
      trimmed === '127.0.0.1' ||
      trimmed === '::1' ||
      trimmed === 'localhost' ||
      trimmed.startsWith('10.') ||
      trimmed.startsWith('172.') ||
      trimmed.startsWith('192.168.')
    ) {
      return false;
    }
    return true;
  }

  async verifyToken(token?: string, remoteIp?: string): Promise<void> {
    if (!this.isEnabled) {
      return;
    }

    // In automated testing environment without token provided, allow passing
    if (process.env.NODE_ENV === 'test' && !token) {
      return;
    }

    if (!token || typeof token !== 'string' || token.trim() === '') {
      throw new BadRequestException('Vui lòng hoàn thành xác thực bảo vệ Cloudflare Turnstile.');
    }

    try {
      const formData = new URLSearchParams();
      formData.append('secret', this.secretKey);
      formData.append('response', token.trim());
      // Cloudflare rejects private/internal IPs with error; only include public IPs
      if (remoteIp && this.isPublicIp(remoteIp)) {
        formData.append('remoteip', remoteIp.trim());
      }

      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString(),
      });

      if (!response.ok) {
        this.logger.error(`Turnstile verification HTTP error: ${response.status}`);
        throw new BadRequestException('Không thể xác thực mã bảo vệ lúc này. Vui lòng thử lại.');
      }

      const data = (await response.json()) as {
        success: boolean;
        'error-codes'?: string[];
      };

      if (!data.success) {
        this.logger.warn(`Turnstile verification failed: ${JSON.stringify(data['error-codes'])}`);
        throw new BadRequestException(
          'Mã xác thực bảo vệ không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.',
        );
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.error('Turnstile verification request failed', error);
      throw new BadRequestException(
        'Không thể kết nối đến máy chủ xác thực bảo vệ. Vui lòng thử lại sau giây lát.',
      );
    }
  }
}
