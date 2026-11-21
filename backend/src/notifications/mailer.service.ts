import { Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

import type { SystemConfigDocument } from '../system-config/schemas/system-config.schema';
import { SystemConfigService } from '../system-config/system-config.service';
import { buildIuhEmailLayout } from './lib/iuh-email-layout';
import { type EffectiveSmtpConfig, resolveEffectiveSmtpConfig } from './lib/smtp-config.util';

export interface SendMailOptions {
  html: string;
  rawLayout?: boolean;
  subject: string;
  text: string;
  to: string;
}

interface ResolvedSmtp {
  from: string;
  host: string;
  source: 'db' | 'env';
  transporter: nodemailer.Transporter;
}

const SMTP_CONNECTION_TIMEOUT_MS = 15_000;
const SMTP_GREETING_TIMEOUT_MS = 15_000;
const SMTP_SOCKET_TIMEOUT_MS = 30_000;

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
    if (typeof this.systemConfigService?.registerUpdateListener === 'function') {
      this.systemConfigService.registerUpdateListener(() => {
        this.resetTransporter();
      });
    }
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

  private createPooledTransporter(config: EffectiveSmtpConfig): nodemailer.Transporter {
    return nodemailer.createTransport({
      auth: config.user ? { pass: config.pass, user: config.user } : undefined,
      connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
      greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
      host: config.host,
      maxConnections: 2,
      maxMessages: 100,
      pool: true,
      port: config.port,
      rateDelta: 2000,
      rateLimit: 1,
      secure: config.secure,
      socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
    });
  }

  /**
   * Resolves SMTP transporter and sender address.
   * Priority:
   * 1. Dynamic DB settings via SystemConfigService (if smtpHost is populated).
   *    If DB has smtpHost/smtpUser without smtpPassword, heals password or falls back to SMTP_URL.
   * 2. Environment variables (SMTP_URL & SMTP_FROM).
   * Automatically recreates transporter if configuration signature changes.
   */
  private async resolveSmtp(): Promise<ResolvedSmtp> {
    const systemConfig = await this.fetchSystemConfig();
    const effective = resolveEffectiveSmtpConfig({
      envSmtpFrom: this.smtpFrom,
      envSmtpUrl: this.smtpUrl,
      systemConfig,
    });

    if (!effective) {
      this.logger.error('Neither dynamic SMTP nor SMTP_URL environment variable is configured.');
      throw new ServiceUnavailableException('Dịch vụ gửi email chưa được cấu hình.');
    }

    if (effective.healedPasswordFromEnv) {
      this.logger.warn(
        `DB SMTP config for ${effective.host} had missing smtpPassword; healed credentials from SMTP_URL fallback (source=${effective.source}).`,
      );
    }

    const signature = `${effective.source}:${effective.host}:${effective.port}:${effective.secure}:${effective.user}:${effective.pass}`;

    if (!this.transporter || this.currentSignature !== signature) {
      this.resetTransporter();
      this.logger.log(
        `Initializing ${effective.source === 'db' ? 'dynamic' : 'fallback'} SMTP transporter connecting to ${effective.host}:${effective.port} (secure=${effective.secure})`,
      );
      this.transporter = this.createPooledTransporter(effective);
      this.currentSignature = signature;
    }

    return {
      from: effective.from,
      host: effective.host,
      source: effective.source,
      transporter: this.transporter,
    };
  }

  private buildLayoutSafe(options: SendMailOptions): {
    attachments: NonNullable<nodemailer.SendMailOptions['attachments']>;
    html: string;
  } {
    if (options.rawLayout) {
      return { attachments: [], html: options.html };
    }
    try {
      return buildIuhEmailLayout(options.html);
    } catch (error) {
      this.logger.warn(
        `Unable to load IUH email layout assets, falling back to raw HTML: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { attachments: [], html: options.html };
    }
  }

  async sendMail(options: SendMailOptions): Promise<void> {
    const { from, host, source, transporter } = await this.resolveSmtp();
    const emailLayout = this.buildLayoutSafe(options);

    try {
      const info = await transporter.sendMail({
        from,
        ...options,
        attachments: emailLayout.attachments,
        html: emailLayout.html,
      });
      this.logger.log(
        `Email sent to ${options.to} via ${host} (source=${source}, messageId=${info?.messageId ?? 'unknown'})`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send email to ${options.to} via ${host} (source=${source})`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }
}
