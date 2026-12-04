import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  Validate,
} from 'class-validator';

import { IsAppearanceThemeConstraint } from '../appearance-theme.validator';
import { IsAssistantConfigConstraint } from '../assistant-config.validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

const toOptionalNumber = ({ value }: { value: unknown }) => {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

export class UpdateSystemConfigDto {
  @IsOptional()
  @IsObject()
  @Validate(IsAppearanceThemeConstraint)
  appearance?: Record<string, string | number>;

  @IsOptional()
  @IsObject()
  @Validate(IsAssistantConfigConstraint)
  assistantConfig?: Record<string, unknown>;

  @IsOptional()
  _id?: string;

  @IsOptional()
  id?: string;

  @IsOptional()
  createdAt?: string | Date;

  @IsOptional()
  updatedAt?: string | Date;

  @IsOptional()
  __v?: number;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  systemName?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  institutionName?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  facultyName?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  shortName?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  logoUrl?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  logoStorageKey?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  faviconUrl?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  faviconStorageKey?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  contactEmail?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  admissionZaloGroupUrl?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  admissionFanpageUrl?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  admissionHandbookUrl?: string;

  @Transform(toOptionalNumber)
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  maxEvidenceFileSizeMb?: number;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  allowedEvidenceExtensions?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  announcementBanner?: string;

  @IsOptional()
  @IsBoolean()
  announcementEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  maintenanceMode?: boolean;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  contactPhone?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  copyrightText?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  metaTitle?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  metaDescription?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  metaKeywords?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  canonicalUrl?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  ogTitle?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  ogDescription?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  ogImageUrl?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  ogImageStorageKey?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'boolean') {
      return value ? 'INDEX_FOLLOW' : 'NOINDEX_NOFOLLOW';
    }
    return typeof value === 'string' ? value.trim() : value;
  })
  @IsString()
  @MaxLength(50)
  robotsIndexing?: string;

  @IsOptional()
  @IsBoolean()
  sitemapEnabled?: boolean;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sitemapChangeFreq?: string;

  @Transform(toOptionalNumber)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  sitemapPriority?: number;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  sitemapCustomUrls?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  googleAnalyticsId?: string;

  @IsOptional()
  @IsString()
  studentGuide?: string;

  @IsOptional()
  @IsString()
  staffGuide?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  smtpHost?: string;

  @Transform(toOptionalNumber)
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(65535)
  smtpPort?: number;

  @IsOptional()
  @IsBoolean()
  smtpSecure?: boolean;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  smtpUser?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  smtpPassword?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  smtpFromEmail?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  smtpFromName?: string;
}
