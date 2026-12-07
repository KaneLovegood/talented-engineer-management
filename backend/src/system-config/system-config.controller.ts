import { tmpdir } from 'node:os';
import { extname } from 'node:path';

import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { diskStorage } from 'multer';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { TestSmtpDto } from './dto/test-smtp.dto';
import { UpdateSystemConfigDto } from './dto/update-system-config.dto';
import { SystemConfigService } from './system-config.service';
import { type UploadedAssetFile } from './system-config.types';

@ApiTags('System Config')
@Controller('system-config')
export class SystemConfigController {
  constructor(private readonly configService: SystemConfigService) {}

  @Public()
  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'Lấy thông tin cấu hình hệ thống, SEO và hướng dẫn' })
  async getConfig() {
    return this.configService.getPublicConfig();
  }

  @ApiBearerAuth('bearer-auth')
  @Get('admin')
  @RequireAnyPermission(
    'SYSTEM_CONFIG_READ',
    'SYSTEM_CONFIG_UPDATE',
    'SEO_CONFIG_READ',
    'SEO_CONFIG_UPDATE',
  )
  @ApiOperation({ summary: 'Lấy cấu hình quản trị hệ thống đã loại bỏ dữ liệu bí mật' })
  async getAdminConfig() {
    return this.configService.getAdminConfig();
  }

  @ApiBearerAuth('bearer-auth')
  @Put()
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE', 'SEO_CONFIG_UPDATE')
  @ApiOperation({ summary: 'Cập nhật cấu hình hệ thống, SEO và hướng dẫn' })
  async updateConfig(@Body() dto: UpdateSystemConfigDto, @CurrentUser() user?: AuthUser) {
    return this.configService.updateAdminConfig(dto, user);
  }

  @ApiBearerAuth('bearer-auth')
  @Post('test-smtp')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE')
  @ApiOperation({ summary: 'Kiểm tra kết nối máy chủ gửi email (SMTP)' })
  async testSmtp(@Body() dto: TestSmtpDto): Promise<{ message: string; success: boolean }> {
    return this.configService.testSmtp(dto);
  }

  @ApiBearerAuth('bearer-auth')
  @Post('upload-og-image')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE', 'SEO_CONFIG_UPDATE')
  @ApiOperation({ summary: 'Tải lên hình ảnh đại diện mạng xã hội (Open Graph Image)' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
      storage: diskStorage({
        destination: tmpdir(),
        filename: (_req, file, cb) =>
          cb(null, `${uuidv7()}${extname(file.originalname).toLowerCase()}`),
      }),
    }),
  )
  async uploadOgImage(
    @UploadedFile() file: UploadedAssetFile | undefined,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn tệp hình ảnh để tải lên.');
    }
    return this.configService.uploadOgImage(file);
  }

  @ApiBearerAuth('bearer-auth')
  @Post('upload-favicon')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE', 'SEO_CONFIG_UPDATE')
  @ApiOperation({ summary: 'Tải lên biểu tượng favicon của hệ thống (.ico, .png, .svg)' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 2 * 1024 * 1024, files: 1 },
      storage: diskStorage({
        destination: tmpdir(),
        filename: (_req, file, cb) =>
          cb(null, `${uuidv7()}${extname(file.originalname).toLowerCase()}`),
      }),
    }),
  )
  async uploadFavicon(
    @UploadedFile() file: UploadedAssetFile | undefined,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn tệp biểu tượng để tải lên.');
    }
    return this.configService.uploadFavicon(file);
  }

  @ApiBearerAuth('bearer-auth')
  @Post('upload-logo')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE', 'SEO_CONFIG_UPDATE')
  @ApiOperation({ summary: 'Tải lên hình ảnh logo của hệ thống' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
      storage: diskStorage({
        destination: tmpdir(),
        filename: (_req, file, cb) =>
          cb(null, `${uuidv7()}${extname(file.originalname).toLowerCase()}`),
      }),
    }),
  )
  async uploadLogo(
    @UploadedFile() file: UploadedAssetFile | undefined,
  ): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn tệp hình ảnh logo để tải lên.');
    }
    return this.configService.uploadLogo(file);
  }

  @Public()
  @SkipThrottle()
  @Get('asset/:filename')
  @ApiOperation({ summary: 'Truy xuất tài nguyên hệ thống (ảnh Open Graph, logo, favicon)' })
  async getAsset(
    @Param('filename') filename: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { mimeType, stream } = await this.configService.getAssetStream(filename);
    response.setHeader('Content-Type', mimeType);
    response.setHeader('Cache-Control', 'public, max-age=86400');
    return new StreamableFile(stream);
  }
}
