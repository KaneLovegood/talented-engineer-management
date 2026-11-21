import { Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

import type { SystemConfigDocument } from '../system-config/schemas/system-config.schema';
import { SystemConfigService } from '../system-config/system-config.service';
import { buildIuhEmailLayout } from './lib/iuh-email-layout';

export interface SendMailOptions {
  html: string;
  rawLayout?: boolean;
  subject: string;
  text: string;
  to: string;
}

interface ResolvedSmtp {
  from: string;
  transporter: nodemailer.Transporter;
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly smtpUrl: string | undefined;
  private readonly smtpFrom: string;
  private transporter: nodemailer.Transporter | null = null;
  private currentSignature: string | null = null;

  constructor(
    private readonly configService: ConfigService,
    @Optional()
    private readonly systemConfigService?: SystemConfigService,
  ) {
    this.smtpUrl = this.configService.get<string>('SMTP_URL');
    this.smtpFrom = this.configService.get<string>('SMTP_FROM') ?? 'KSTN IUH <kstn.fit@iuh.edu.vn>';
  }

  /**
   * Closes and discards the active connection transporter.
   */
  resetTransporter(): void {
    if (this.transporter) {
      try {
        this.transporter.close();
      } catch {
        // Ignore close error
      }
    }
    this.transporter = null;
    this.currentSignature = null;
  }

  private async fetchSystemConfig(): Promise<SystemConfigDocument | null> {
    if (!this.systemConfigService) {
      return null;
    }
    try {
      return await this.systemConfigService.getConfig();
    } catch (err) {
      this.logger.warn(
        `Unable to retrieve dynamic SystemConfig for mailer: ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  private buildFromAddress(systemConfig: SystemConfigDocument): string {
    const fromEmail = systemConfig.smtpFromEmail?.trim();
    if (!fromEmail) {
      return this.smtpFrom;
    }
    const fromName = systemConfig.smtpFromName?.trim();
    return fromName ? `"${fromName}" <${fromEmail}>` : fromEmail;
  }

  private resolveDynamicSmtp(systemConfig: SystemConfigDocument): ResolvedSmtp {
    const host = systemConfig.smtpHost.trim();
    const port = systemConfig.smtpPort || 587;
    const secure = Boolean(systemConfig.smtpSecure);
    const user = systemConfig.smtpUser?.trim() ?? '';
    const pass = systemConfig.smtpPassword ?? '';
    const from = this.buildFromAddress(systemConfig);

    const signature = `db:${host}:${port}:${secure}:${user}:${pass}`;

    if (!this.transporter || this.currentSignature !== signature) {
      this.resetTransporter();
      this.logger.log(`Initializing dynamic SMTP transporter connecting to ${host}:${port}`);
      this.transporter = nodemailer.createTransport({
        auth: user ? { pass, user } : undefined,
        host,
        maxConnections: 2,
        maxMessages: 100,
        pool: true,
        port,
        rateDelta: 2000,
        rateLimit: 1,
        secure,
      });
      this.currentSignature = signature;
    }

    return { from, transporter: this.transporter };
  }

  private resolveFallbackSmtp(): ResolvedSmtp {
    if (!this.smtpUrl) {
      this.logger.error('Neither dynamic SMTP nor SMTP_URL environment variable is configured.');
      throw new ServiceUnavailableException('Dịch vụ gửi email chưa được cấu hình.');
    }

    const signature = `env:${this.smtpUrl}`;

    if (!this.transporter || this.currentSignature !== signature) {
      this.resetTransporter();
      this.logger.log('Initializing fallback SMTP transporter using SMTP_URL');
      this.transporter = nodemailer.createTransport(this.smtpUrl, {
        maxConnections: 2,
        maxMessages: 100,
        pool: true,
        rateDelta: 2000,
        rateLimit: 1,
      });
      this.currentSignature = signature;
    }

    return { from: this.smtpFrom, transporter: this.transporter };
  }

  /**
   * Resolves SMTP transporter and sender address.
   * Priority:
   * 1. Dynamic DB settings via SystemConfigService (if smtpHost is populated).
   * 2. Environment variables (SMTP_URL & SMTP_FROM).
   * Automatically recreates transporter if configuration signature changes.
   */
  private async resolveSmtp(): Promise<ResolvedSmtp> {
    const systemConfig = await this.fetchSystemConfig();
    const hasDbSmtp = Boolean(systemConfig?.smtpHost && systemConfig.smtpHost.trim().length > 0);

    if (hasDbSmtp && systemConfig) {
      return this.resolveDynamicSmtp(systemConfig);
    }

    return this.resolveFallbackSmtp();
  }

  async sendMail(options: SendMailOptions): Promise<void> {
    const { from, transporter } = await this.resolveSmtp();
    const emailLayout = options.rawLayout
      ? { attachments: [], html: options.html }
      : buildIuhEmailLayout(options.html);

    try {
      await transporter.sendMail({
        from,
        ...options,
        attachments: emailLayout.attachments,
        html: emailLayout.html,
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
