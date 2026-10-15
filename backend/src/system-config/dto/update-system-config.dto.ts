import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateSystemConfigDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  systemName?: string;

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
  faviconUrl?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  contactEmail?: string;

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
  @MaxLength(50)
  robotsIndexing?: string;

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
}
