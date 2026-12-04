import { createReadStream, existsSync, promises as fsPromises } from 'node:fs';
import { extname, join } from 'node:path';
import { Readable } from 'node:stream';

import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import nodemailer from 'nodemailer';
import { v7 as uuidv7 } from 'uuid';

import {
  REFERENCE_CACHE_KEYS,
  ReferenceCacheService,
} from '../common/cache/reference-cache.service';
import { assertFileMagicBytes } from '../common/utils/file-signature.util';
import {
  isEchoedEnvSmtpHost,
  parseSmtpUrl,
  resolveEffectiveSmtpConfig,
} from '../notifications/lib/smtp-config.util';
import { MinioStorageService } from '../storage/minio-storage.service';
import { DEFAULT_APPEARANCE_THEME } from './appearance-theme.defaults';
import {
  mergeAssistantConfigSecrets,
  sanitizeAssistantConfigForAdmin,
} from './assistant-secret.util';
import { UpdateSystemConfigDto } from './dto/update-system-config.dto';
import { type SystemConfigDocument, SystemConfigEntity } from './schemas/system-config.schema';
import { type UploadedAssetFile } from './system-config.types';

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

  /**
   * Retrieves the current system configuration.
   * If none exists in the database, automatically creates and returns the default config.
   */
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

  /**
   * Updates the system configuration.
   * Creates the default document first if not already initialized.
   */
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
      // An empty password means "keep the existing credential". This prevents
      // the masked admin form from accidentally clearing the stored secret.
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

    // Prevent the admin form (which pre-fills smtpHost/smtpUser from SMTP_URL when DB is empty)
    // from saving an env-derived smtpHost with an empty smtpPassword into MongoDB.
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

  async updateAdminConfig(dto: UpdateSystemConfigDto): Promise<SafeConfigResponse> {
    return this.toAdminConfig(await this.updateConfig(dto));
  }

  /**
   * Tests SMTP server configuration and optionally dispatches a test email.
   */
  async testSmtp(targetEmail?: string): Promise<{ message: string; success: boolean }> {
    const config = await this.getConfig();
    const envSmtpUrl = this.configService?.get<string>('SMTP_URL') || process.env.SMTP_URL;
    const envSmtpFrom = this.configService?.get<string>('SMTP_FROM') || process.env.SMTP_FROM;
    const resolved = resolveEffectiveSmtpConfig({
      envSmtpFrom,
      envSmtpUrl,
      systemConfig: config,
    });

    if (!resolved) {
      throw new BadRequestException('Máy chủ SMTP chưa được cấu hình địa chỉ Host.');
    }

    const { fromEmail, fromName, host, pass, port, secure, user } = resolved;

    try {
      const transporter = nodemailer.createTransport({
        auth: user ? { pass, user } : undefined,
        connectionTimeout: 10000,
        host,
        port,
        secure,
      });

      await transporter.verify();

      if (targetEmail?.trim()) {
        await transporter.sendMail({
          from: `"${fromName}" <${fromEmail}>`,
          html: `<div style="font-family: Arial, sans-serif; padding: 20px; line-height: 1.6; color: #1e293b;">
            <h2 style="color: #1e40af; margin-bottom: 8px;">[KSTN IUH] Kiểm tra kết nối SMTP thành công</h2>
            <p>Xin chào,</p>
            <p>Đây là email kiểm tra kết nối máy chủ gửi thư tự động từ <strong>Hệ thống Quản lý Kỹ sư tài năng - IUH</strong>.</p>
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 14px; border-radius: 8px; margin: 16px 0;">
              <p style="margin: 0;"><strong>Máy chủ (Host):</strong> ${host}:${port}</p>
              <p style="margin: 4px 0 0 0;"><strong>Tài khoản gửi:</strong> ${fromEmail}</p>
              <p style="margin: 4px 0 0 0;"><strong>Thời gian kiểm tra:</strong> ${new Date().toLocaleString('vi-VN')}</p>
            </div>
            <p style="color: #16a34a; font-weight: bold; margin-top: 12px;">✅ Cấu hình SMTP của hệ thống đã sẵn sàng hoạt động!</p>
          </div>`,
          subject: '[KSTN IUH] Thử nghiệm cấu hình máy chủ Email (SMTP)',
          text: `Xin chào,\n\nĐây là email kiểm tra kết nối máy chủ gửi thư (SMTP) từ Hệ thống Quản lý Kỹ sư tài năng - IUH.\nMáy chủ: ${host}:${port}\nThời gian gửi: ${new Date().toLocaleString('vi-VN')}\n\nCấu hình SMTP đã hoạt động chính xác!`,
          to: targetEmail.trim(),
        });
      }

      return {
        message: targetEmail
          ? `Kết nối SMTP thành công và đã gửi thư thử nghiệm đến ${targetEmail}`
          : 'Xác thực kết nối máy chủ SMTP thành công!',
        success: true,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`SMTP connection test failed: ${msg}`);
      throw new BadRequestException(`Kết nối máy chủ SMTP thất bại: ${msg}`);
    }
  }

  private async processAndStoreAsset(
    file: UploadedAssetFile,
    prefix: string,
    oldStorageKey?: string,
  ): Promise<{ filename: string; storageKey: string; url: string }> {
    const extension = extname(file.originalname).toLowerCase() || '.png';
    const filename = `${prefix}-${Date.now()}-${uuidv7().slice(0, 8)}${extension}`;
    const storageKey = `system-assets/${filename}`;

    if (this.minioStorageService.isEnabled()) {
      await this.minioStorageService.uploadFile(storageKey, file.path, file.mimetype);
      if (oldStorageKey) {
        await this.minioStorageService.deleteFile(oldStorageKey);
      }
      try {
        await fsPromises.unlink(file.path);
      } catch {
        // Ignore unlink failure
      }
    } else {
      const localDir = join(process.cwd(), 'uploads', 'system-assets');
      await fsPromises.mkdir(localDir, { recursive: true });
      const destPath = join(localDir, filename);
      await fsPromises.rename(file.path, destPath);

      if (oldStorageKey) {
        const oldPath = join(
          process.cwd(),
          'uploads',
          'system-assets',
          oldStorageKey.replace(/^system-assets\//, ''),
        );
        try {
          await fsPromises.unlink(oldPath);
        } catch {
          // Ignore old file removal error
        }
      }
    }

    const url = `/api/system-config/asset/${filename}`;
    return { filename, storageKey, url };
  }

  /**
   * Uploads an image asset for Open Graph / Social Sharing.
   */
  async uploadOgImage(
    file: UploadedAssetFile,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
      throw new BadRequestException(
        'Chỉ chấp nhận các tệp hình ảnh định dạng JPG, PNG, WEBP hoặc GIF.',
      );
    }

    await assertFileMagicBytes(
      file.path,
      allowedMimeTypes,
      'Nội dung tệp không khớp với định dạng hình ảnh cho phép (Magic Bytes verification failed).',
    );

    const config = await this.getConfig();
    const { storageKey, url } = await this.processAndStoreAsset(
      file,
      'og-image',
      config.ogImageStorageKey,
    );

    await this.updateConfig({
      ogImageUrl: url,
      ogImageStorageKey: storageKey,
    });

    return {
      message: 'Tải ảnh đại diện mạng xã hội thành công.',
      storageKey,
      success: true,
      url,
    };
  }

  /**
   * Uploads an image asset for system favicon.
   */
  async uploadFavicon(
    file: UploadedAssetFile,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    const allowedMimeTypes = [
      'image/x-icon',
      'image/vnd.microsoft.icon',
      'image/ico',
      'image/icon',
      'image/png',
      'image/svg+xml',
      'image/webp',
      'image/jpeg',
    ];
    const allowedExtensions = ['.ico', '.png', '.svg', '.webp', '.jpg', '.jpeg'];
    const extension = extname(file.originalname).toLowerCase();
    const mime = file.mimetype.toLowerCase();

    if (!allowedMimeTypes.includes(mime) && !allowedExtensions.includes(extension)) {
      throw new BadRequestException(
        'Chỉ chấp nhận tệp biểu tượng định dạng ICO, PNG, SVG, WEBP hoặc JPG.',
      );
    }

    await assertFileMagicBytes(
      file.path,
      allowedMimeTypes,
      'Nội dung tệp không khớp với định dạng biểu tượng cho phép (Magic Bytes verification failed).',
    );

    const config = await this.getConfig();
    const { storageKey, url } = await this.processAndStoreAsset(
      file,
      'favicon',
      config.faviconStorageKey,
    );

    await this.updateConfig({
      faviconUrl: url,
      faviconStorageKey: storageKey,
    });

    return {
      message: 'Tải biểu tượng Favicon thành công.',
      storageKey,
      success: true,
      url,
    };
  }

  /**
   * Uploads an image asset for system logo.
   */
  async uploadLogo(
    file: UploadedAssetFile,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    const allowedMimeTypes = [
      'image/png',
      'image/svg+xml',
      'image/webp',
      'image/jpeg',
      'image/gif',
    ];
    const allowedExtensions = ['.png', '.svg', '.webp', '.jpg', '.jpeg', '.gif'];
    const extension = extname(file.originalname).toLowerCase();
    const mime = file.mimetype.toLowerCase();

    if (!allowedMimeTypes.includes(mime) && !allowedExtensions.includes(extension)) {
      throw new BadRequestException(
        'Chỉ chấp nhận tệp hình ảnh logo định dạng PNG, SVG, WEBP, JPG hoặc GIF.',
      );
    }

    await assertFileMagicBytes(
      file.path,
      allowedMimeTypes,
      'Nội dung tệp không khớp với định dạng logo cho phép (Magic Bytes verification failed).',
    );

    const config = await this.getConfig();
    const { storageKey, url } = await this.processAndStoreAsset(
      file,
      'logo',
      config.logoStorageKey,
    );

    await this.updateConfig({
      logoUrl: url,
      logoStorageKey: storageKey,
    });

    return {
      message: 'Tải logo hệ thống thành công.',
      storageKey,
      success: true,
      url,
    };
  }

  /**
   * Retrieves a stream of the stored system asset file.
   */
  async getAssetStream(filename: string): Promise<{ mimeType: string; stream: Readable }> {
    if (!/^[\w.-]+$/.test(filename) || filename.includes('..')) {
      throw new BadRequestException('Tên tệp không hợp lệ.');
    }

    const ext = extname(filename).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.gif': 'image/gif',
      '.ico': 'image/x-icon',
      '.jpeg': 'image/jpeg',
      '.jpg': 'image/jpeg',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.webp': 'image/webp',
    };
    const mimeType = mimeMap[ext] ?? 'application/octet-stream';
    const storageKey = `system-assets/${filename}`;

    if (this.minioStorageService.isEnabled()) {
      try {
        const stream = await this.minioStorageService.getFileStream(storageKey);
        return { mimeType, stream };
      } catch (error) {
        if (error instanceof NotFoundException) {
          const localPath = join(process.cwd(), 'uploads', 'system-assets', filename);
          if (existsSync(localPath)) {
            return { mimeType, stream: createReadStream(localPath) };
          }
        }
        throw error;
      }
    }

    const localPath = join(process.cwd(), 'uploads', 'system-assets', filename);
    if (!existsSync(localPath)) {
      throw new NotFoundException('Không tìm thấy tệp tài nguyên.');
    }

    return { mimeType, stream: createReadStream(localPath) };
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
