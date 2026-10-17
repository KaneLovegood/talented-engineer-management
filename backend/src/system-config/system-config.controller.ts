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
import type { Response } from 'express';
import { diskStorage } from 'multer';
import { v7 as uuidv7 } from 'uuid';

import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { UpdateSystemConfigDto } from './dto/update-system-config.dto';
import { SystemConfigService } from './system-config.service';
import { type UploadedAssetFile } from './system-config.types';

@ApiTags('System Config')
@Controller('system-config')
export class SystemConfigController {
  constructor(private readonly configService: SystemConfigService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Lấy thông tin cấu hình hệ thống, SEO và hướng dẫn' })
  async getConfig() {
    return this.configService.getConfig();
  }

  @ApiBearerAuth('bearer-auth')
  @Put()
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE', 'SEO_CONFIG_UPDATE')
  @ApiOperation({ summary: 'Cập nhật cấu hình hệ thống, SEO và hướng dẫn' })
  async updateConfig(@Body() dto: UpdateSystemConfigDto) {
    return this.configService.updateConfig(dto);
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

  @Public()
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
