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
  private transporter: nodemailer.Transporter | null = null;

  constructor(configService: ConfigService) {
    this.smtpUrl = configService.get<string>('SMTP_URL');
    this.smtpFrom = configService.getOrThrow<string>('SMTP_FROM');
  }

  private getTransporter(): nodemailer.Transporter {
    if (!this.smtpUrl) {
      throw new ServiceUnavailableException('Dịch vụ gửi email chưa được cấu hình.');
    }
    // Reuse 1 transporter + connection pool thay vì handshake TLS mỗi mail.
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport(this.smtpUrl, {
        maxConnections: 5,
        maxMessages: 100,
        pool: true,
      });
    }
    return this.transporter;
  }

  async sendMail(options: SendMailOptions): Promise<void> {
    if (!this.smtpUrl) {
      this.logger.error('SMTP_URL is not configured.');
      throw new ServiceUnavailableException('Dịch vụ gửi email chưa được cấu hình.');
    }

    try {
      await this.getTransporter().sendMail({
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
