import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

interface SendMailOptions {
  html: string;
  subject: string;
  text: string;
  to: string;
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly smtpUrl: string | undefined;
  private readonly smtpFrom: string;

  constructor(configService: ConfigService) {
    this.smtpUrl = configService.get<string>('SMTP_URL');
    this.smtpFrom = configService.getOrThrow<string>('SMTP_FROM');
  }

  async sendMail(options: SendMailOptions): Promise<void> {
    if (!this.smtpUrl) {
      this.logger.error('SMTP_URL is not configured.');
      throw new ServiceUnavailableException('Dịch vụ gửi email chưa được cấu hình.');
    }

    try {
      await nodemailer.createTransport(this.smtpUrl).sendMail({
        from: this.smtpFrom,
        ...options,
      });
    } catch (error) {
      this.logger.error(
        `Failed to send email to ${options.to}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }
}
