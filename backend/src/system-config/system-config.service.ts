import { Readable } from 'node:stream';

import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import nodemailer from 'nodemailer';

import type { AuthUser } from '../auth/auth.types';
import {
  REFERENCE_CACHE_KEYS,
  ReferenceCacheService,
} from '../common/cache/reference-cache.service';
import {
  isEchoedEnvSmtpHost,
  normalizeSmtpSecure,
  parseSmtpUrl,
  resolveEffectiveSmtpConfig,
} from '../notifications/lib/smtp-config.util';
import { MinioStorageService } from '../storage/minio-storage.service';
import { DEFAULT_APPEARANCE_THEME } from './appearance-theme.defaults';
import {
  mergeAssistantConfigSecrets,
  sanitizeAssistantConfigForAdmin,
} from './assistant-secret.util';
import { buildSmtpTestMailOptions, TestSmtpDto } from './dto/test-smtp.dto';
import { UpdateSystemConfigDto } from './dto/update-system-config.dto';
import { type SystemConfigDocument, SystemConfigEntity } from './schemas/system-config.schema';
import { type UploadedAssetFile } from './system-config.types';
import {
  processAndStoreSystemAsset,
  resolveSystemAssetStream,
  validateFaviconAsset,
  validateLogoAsset,
  validateOgImageAsset,
} from './system-config-assets.helper';

const PUBLIC_CONFIG_FIELDS = [
  'appearance',
  'systemName',
  'institutionName',
  'facultyName',
  'shortName',
  'description',
  'logoUrl',
  'faviconUrl',
  'contactEmail',
  'admissionZaloGroupUrl',
  'admissionFanpageUrl',
  'admissionHandbookUrl',
  'maxEvidenceFileSizeMb',
  'allowedEvidenceExtensions',
  'announcementBanner',
  'announcementEnabled',
  'maintenanceMode',
  'contactPhone',
  'address',
  'copyrightText',
  'metaTitle',
  'metaDescription',
  'metaKeywords',
  'canonicalUrl',
  'ogTitle',
  'ogDescription',
  'ogImageUrl',
  'robotsIndexing',
  'sitemapEnabled',
  'sitemapChangeFreq',
  'sitemapPriority',
  'sitemapCustomUrls',
  'googleAnalyticsId',
  'studentGuide',
  'staffGuide',
  'assistantConfig',
] as const;

const SEO_ALLOWED_UPDATE_FIELDS = new Set<string>([
  'metaTitle',
  'metaDescription',
  'metaKeywords',
  'canonicalUrl',
  'robotsIndexing',
  'ogTitle',
  'ogDescription',
  'ogImageUrl',
  'ogImageStorageKey',
  'admissionZaloGroupUrl',
  'admissionFanpageUrl',
  'admissionHandbookUrl',
  'sitemapEnabled',
  'sitemapChangeFreq',
  'sitemapPriority',
  'sitemapCustomUrls',
  'googleAnalyticsId',
]);

const BLOCKED_SMTP_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  '100.100.100.200',
]);

type SafeConfigResponse = Record<string, unknown> & {
  smtpPasswordConfigured?: boolean;
};

@Injectable()
export class SystemConfigService {
  private readonly logger = new Logger(SystemConfigService.name);
  private readonly updateListeners = new Set<() => void>();

  constructor(
    @InjectModel(SystemConfigEntity.name)
    private readonly configModel: Model<SystemConfigDocument>,
    private readonly minioStorageService: MinioStorageService,
    @Optional()
    private readonly configService?: ConfigService,
    @Optional()
    private readonly referenceCache?: ReferenceCacheService,
  ) {}

  registerUpdateListener(listener: () => void): () => void {
    this.updateListeners.add(listener);
    return () => {
      this.updateListeners.delete(listener);
    };
  }

  private notifyUpdateListeners(): void {
    void this.referenceCache?.invalidate(REFERENCE_CACHE_KEYS.SYSTEM_CONFIG_PUBLIC);
    for (const listener of this.updateListeners) {
      try {
        listener();
      } catch (error) {
        this.logger.warn(
          `Config update listener failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }

  async getConfig(): Promise<SystemConfigDocument> {
    let config = await this.configModel.findOne().exec();
    if (!config) {
      this.logger.log('No system configuration found, initializing default configuration...');
      config = await this.configModel.create({});
    }
    return config;
  }

  private toPublicAssistantConfig(raw: unknown): Record<string, unknown> | undefined {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return undefined;
    }
    const conf = raw as Record<string, unknown>;
    return {
      assistantName: typeof conf.assistantName === 'string' ? conf.assistantName : '',
      enabled: conf.enabled !== false,
      welcomeGreeting: typeof conf.welcomeGreeting === 'string' ? conf.welcomeGreeting : '',
    };
  }

  async getPublicConfig(): Promise<SafeConfigResponse> {
    const loader = async (): Promise<SafeConfigResponse> => {
      const config = await this.getConfig();
      const plain = this.toPlainConfig(config);

      return Object.fromEntries(
        PUBLIC_CONFIG_FIELDS.filter((field) => plain[field] !== undefined).map((field) => {
          if (field === 'appearance') {
            return [field, DEFAULT_APPEARANCE_THEME];
          }
          if (field === 'assistantConfig') {
            return [field, this.toPublicAssistantConfig(plain[field])];
          }
          return [field, plain[field]];
        }),
      );
    };

    if (this.referenceCache) {
      return this.referenceCache.getOrSet(REFERENCE_CACHE_KEYS.SYSTEM_CONFIG_PUBLIC, loader);
    }
    return loader();
  }

  async getAdminConfig(): Promise<SafeConfigResponse> {
    return this.toAdminConfig(await this.getConfig());
  }

  async updateConfig(dto: UpdateSystemConfigDto): Promise<SystemConfigDocument> {
    const {
      _id: _ignoredMongoId,
      id: _ignoredId,
      createdAt: _ignoredCreatedAt,
      updatedAt: _ignoredUpdatedAt,
      __v: _ignoredVersion,
      ...updateData
    } = dto as Record<string, unknown>;

    const cleanedUpdate: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(updateData)) {
      if (key === 'smtpPassword' && (typeof val !== 'string' || val.trim() === '')) {
        continue;
      }
      if (val !== undefined) {
        cleanedUpdate[key] = val;
      }
    }

    let config = await this.configModel.findOne().exec();
    const envSmtpUrl = this.configService?.get<string>('SMTP_URL') || process.env.SMTP_URL;
    const hasIncomingPassword =
      typeof cleanedUpdate.smtpPassword === 'string' && cleanedUpdate.smtpPassword.trim() !== '';
    const hasStoredPassword =
      typeof config?.smtpPassword === 'string' && config.smtpPassword.trim() !== '';

    if (
      !hasIncomingPassword &&
      !hasStoredPassword &&
      !config?.smtpHost?.trim() &&
      isEchoedEnvSmtpHost(
        cleanedUpdate.smtpHost as string | undefined,
        cleanedUpdate.smtpUser as string | undefined,
        envSmtpUrl,
      )
    ) {
      delete cleanedUpdate.smtpHost;
      delete cleanedUpdate.smtpPort;
      delete cleanedUpdate.smtpSecure;
      delete cleanedUpdate.smtpUser;
    }

    const secretSeed =
      this.configService?.get<string>('AI_SECRET_ENCRYPTION_KEY') ||
      this.configService?.get<string>('JWT_SECRET');
    if (cleanedUpdate.assistantConfig !== undefined) {
      cleanedUpdate.assistantConfig = mergeAssistantConfigSecrets(
        cleanedUpdate.assistantConfig,
        config?.assistantConfig,
        secretSeed,
      );
    }

    if (!config) {
      config = await this.configModel.create(cleanedUpdate);
      this.notifyUpdateListeners();
      return config;
    }

    Object.assign(config, cleanedUpdate);
    if (cleanedUpdate.assistantConfig !== undefined && typeof config.markModified === 'function') {
      config.markModified('assistantConfig');
    }
    await config.save();
    this.notifyUpdateListeners();
    return config;
  }

  async updateAdminConfig(
    dto: UpdateSystemConfigDto,
    user?: AuthUser,
  ): Promise<SafeConfigResponse> {
    const canUpdateFullSystem =
      !user ||
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      Boolean(user.permissions?.includes('SYSTEM_CONFIG_UPDATE'));

    let effectiveDto = dto;
    if (!canUpdateFullSystem) {
      const filtered: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(dto as Record<string, unknown>)) {
        if (SEO_ALLOWED_UPDATE_FIELDS.has(key) && value !== undefined) {
          filtered[key] = value;
        }
      }
      effectiveDto = filtered as UpdateSystemConfigDto;
    }

    return this.toAdminConfig(await this.updateConfig(effectiveDto));
  }

  private resolveSmtpTestTarget(
    config: SystemConfigDocument,
    overrides?: TestSmtpDto,
  ): {
    fromEmail: string;
    fromName: string;
    host: string;
    pass: string;
    port: number;
    secure: boolean;
    user: string;
  } {
    const envSmtpUrl = this.configService?.get<string>('SMTP_URL') || process.env.SMTP_URL;
    const envSmtpFrom = this.configService?.get<string>('SMTP_FROM') || process.env.SMTP_FROM;

    if (overrides?.smtpHost !== undefined) {
      const host = overrides.smtpHost.trim();
      if (!host) {
        throw new BadRequestException('Máy chủ SMTP chưa được cấu hình địa chỉ Host.');
      }
      if (BLOCKED_SMTP_HOSTS.has(host.toLowerCase())) {
        throw new BadRequestException('Địa chỉ máy chủ SMTP không hợp lệ.');
      }

      const port = overrides.smtpPort || config?.smtpPort || 587;
      const secure = normalizeSmtpSecure(port, overrides.smtpSecure ?? config?.smtpSecure);
      const user = (
        overrides.smtpUser !== undefined ? overrides.smtpUser : (config?.smtpUser ?? '')
      ).trim();

      let pass = '';
      if (overrides.smtpPassword?.trim()) {
        pass = overrides.smtpPassword.trim();
      } else if (
        config?.smtpPassword &&
        host.toLowerCase() === (config.smtpHost ?? '').trim().toLowerCase() &&
        (!user ||
          !config.smtpUser?.trim() ||
          user.toLowerCase() === config.smtpUser.trim().toLowerCase())
      ) {
        pass = config.smtpPassword;
      } else if (isEchoedEnvSmtpHost(host, user, envSmtpUrl)) {
        pass = parseSmtpUrl(envSmtpUrl)?.pass ?? '';
      }

      const fromEmail =
        overrides.smtpFromEmail?.trim() ||
        config?.smtpFromEmail?.trim() ||
        user ||
        'kstn.fit@iuh.edu.vn';
      const fromName =
        overrides.smtpFromName?.trim() ||
        config?.smtpFromName?.trim() ||
        config?.shortName?.trim() ||
        'KSTN IUH';

      return { fromEmail, fromName, host, pass, port, secure, user };
    }

    const resolved = resolveEffectiveSmtpConfig({
      envSmtpFrom,
      envSmtpUrl,
      systemConfig: config,
    });

    if (!resolved) {
      throw new BadRequestException('Máy chủ SMTP chưa được cấu hình địa chỉ Host.');
    }
    if (BLOCKED_SMTP_HOSTS.has(resolved.host.toLowerCase())) {
      throw new BadRequestException('Địa chỉ máy chủ SMTP không hợp lệ.');
    }

    return resolved;
  }

  async testSmtp(input?: string | TestSmtpDto): Promise<{ message: string; success: boolean }> {
    const targetEmail = typeof input === 'string' ? input : input?.toEmail;
    const overrides = typeof input === 'object' && input !== null ? input : undefined;
    const config = await this.getConfig();
    const { fromEmail, fromName, host, pass, port, secure, user } = this.resolveSmtpTestTarget(
      config,
      overrides,
    );

    try {
      const transporter = nodemailer.createTransport({
        auth: user ? { pass, user } : undefined,
        connectionTimeout: 7000,
        greetingTimeout: 7000,
        host,
        port,
        secure,
        socketTimeout: 10000,
      });

      await transporter.verify();

      if (targetEmail?.trim()) {
        await transporter.sendMail(
          buildSmtpTestMailOptions({ fromEmail, fromName, host, port, targetEmail }),
        );
      }

      return {
        message: targetEmail
          ? `Kết nối SMTP thành công và đã gửi thư thử nghiệm đến ${targetEmail}`
          : 'Xác thực kết nối máy chủ SMTP thành công!',
        success: true,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`SMTP connection test failed (${host}:${port}): ${msg}`);
      throw new BadRequestException(`Kết nối máy chủ SMTP thất bại: ${msg}`);
    }
  }

  async uploadOgImage(
    file: UploadedAssetFile,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    await validateOgImageAsset(file);
    const config = await this.getConfig();
    const { storageKey, url } = await processAndStoreSystemAsset(
      this.minioStorageService,
      file,
      'og-image',
      config.ogImageStorageKey,
    );
    await this.updateConfig({ ogImageStorageKey: storageKey, ogImageUrl: url });
    return { message: 'Tải ảnh đại diện mạng xã hội thành công.', storageKey, success: true, url };
  }

  async uploadFavicon(
    file: UploadedAssetFile,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    await validateFaviconAsset(file);
    const config = await this.getConfig();
    const { storageKey, url } = await processAndStoreSystemAsset(
      this.minioStorageService,
      file,
      'favicon',
      config.faviconStorageKey,
    );
    await this.updateConfig({ faviconStorageKey: storageKey, faviconUrl: url });
    return { message: 'Tải biểu tượng Favicon thành công.', storageKey, success: true, url };
  }

  async uploadLogo(
    file: UploadedAssetFile,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    await validateLogoAsset(file);
    const config = await this.getConfig();
    const { storageKey, url } = await processAndStoreSystemAsset(
      this.minioStorageService,
      file,
      'logo',
      config.logoStorageKey,
    );
    await this.updateConfig({ logoStorageKey: storageKey, logoUrl: url });
    return { message: 'Tải logo hệ thống thành công.', storageKey, success: true, url };
  }

  async getAssetStream(filename: string): Promise<{ mimeType: string; stream: Readable }> {
    return resolveSystemAssetStream(this.minioStorageService, filename);
  }

  private toAdminConfig(config: SystemConfigDocument): SafeConfigResponse {
    const plain = this.toPlainConfig(config);
    const { smtpPassword, ...safeConfig } = plain;

    let isConfigured = typeof smtpPassword === 'string' && smtpPassword.length > 0;
    const envSmtp = parseSmtpUrl(
      this.configService?.get<string>('SMTP_URL') || process.env.SMTP_URL,
    );
    if (!safeConfig.smtpHost && envSmtp) {
      safeConfig.smtpHost = envSmtp.host;
      safeConfig.smtpPort = envSmtp.port;
      safeConfig.smtpSecure = envSmtp.secure;
      safeConfig.smtpUser = envSmtp.user;
      safeConfig.smtpFromEmail =
        safeConfig.smtpFromEmail || safeConfig.smtpUser || 'kstn.fit@iuh.edu.vn';
      safeConfig.smtpFromName = safeConfig.smtpFromName || 'KSTN IUH';
      isConfigured = isConfigured || Boolean(envSmtp.pass);
    } else if (!isConfigured && envSmtp?.pass) {
      isConfigured = isEchoedEnvSmtpHost(
        safeConfig.smtpHost as string | undefined,
        safeConfig.smtpUser as string | undefined,
        this.configService?.get<string>('SMTP_URL') || process.env.SMTP_URL,
      );
    }

    const secretSeed =
      this.configService?.get<string>('AI_SECRET_ENCRYPTION_KEY') ||
      this.configService?.get<string>('JWT_SECRET');

    return {
      ...safeConfig,
      ...(safeConfig.appearance !== undefined ? { appearance: DEFAULT_APPEARANCE_THEME } : {}),
      ...(safeConfig.assistantConfig !== undefined
        ? {
            assistantConfig: sanitizeAssistantConfigForAdmin(
              safeConfig.assistantConfig,
              secretSeed,
            ),
          }
        : {}),
      smtpPasswordConfigured: isConfigured,
    };
  }

  private toPlainConfig(config: SystemConfigDocument): Record<string, unknown> {
    if (typeof config.toObject === 'function') {
      return config.toObject() as unknown as Record<string, unknown>;
    }

    return { ...(config as unknown as Record<string, unknown>) };
  }
}
