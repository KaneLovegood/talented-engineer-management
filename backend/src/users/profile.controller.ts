import { createReadStream } from 'node:fs';

import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { ROLE_CODES, type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UpdateOwnProfileDto } from './dto/update-own-profile.dto';
import { ProfileService } from './profile.service';
import type { OwnProfile } from './profile.types';

const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

@ApiTags('Own Profile')
@ApiBearerAuth('bearer-auth')
@Roles(...ROLE_CODES)
@Controller('users/me/profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  getOwnProfile(@CurrentUser() user: AuthUser): Promise<OwnProfile> {
    return this.profileService.getOwnProfile(user);
  }

  @Patch()
  updateOwnProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateOwnProfileDto,
  ): Promise<OwnProfile> {
    return this.profileService.updateOwnProfile(user, dto);
  }

  @Post('avatar')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_AVATAR_SIZE_BYTES, files: 1 } }))
  updateAvatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ): Promise<OwnProfile> {
    return this.profileService.updateAvatar(user, file);
  }

  @Delete('avatar')
  deleteAvatar(@CurrentUser() user: AuthUser): Promise<OwnProfile> {
    return this.profileService.deleteAvatar(user);
  }

  @Get('avatar')
  async getAvatar(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const path = await this.profileService.getAvatar(user);
    response.setHeader('Content-Type', 'image/webp');
    return new StreamableFile(createReadStream(path));
  }
}
