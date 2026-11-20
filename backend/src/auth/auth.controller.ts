import { tmpdir } from 'node:os';
import { extname } from 'node:path';

import {
  BadRequestException,
  Body,
  Controller,
  Get,
  GoneException,
  Headers,
  Ip,
  Param,
  Post,
  Res,
  StreamableFile,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { diskStorage } from 'multer';
import { v7 as uuidv7 } from 'uuid';

import { RATE_LIMIT_POLICY } from '../config/rate-limit-policy';
import { ConcurrentRefreshException } from './auth.errors';
import { AuthService } from './auth.service';
import { type AuthUser, type UploadedAvatarFile } from './auth.types';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { TurnstileService } from './turnstile.service';

function readCookie(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }

  for (const cookie of cookieHeader.split(';')) {
    const separatorIndex = cookie.indexOf('=');

    if (separatorIndex === -1) {
      continue;
    }

    if (cookie.slice(0, separatorIndex).trim() === name) {
      return decodeURIComponent(cookie.slice(separatorIndex + 1).trim());
    }
  }

  return undefined;
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly turnstileService: TurnstileService,
  ) {}

  @Public()
  @Throttle({ default: RATE_LIMIT_POLICY.loginIp })
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
    @Ip() clientIp: string,
  ): Promise<{ user: AuthUser }> {
    await this.turnstileService.verifyToken(dto.captchaToken, clientIp);
    return this.authService.login(dto, response);
  }

  @Public()
  @Throttle({ default: RATE_LIMIT_POLICY.refreshToken })
  @Post('refresh-token')
  async refresh(
    @Headers('cookie') cookieHeader: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: AuthUser }> {
    try {
      return await this.authService.refresh(readCookie(cookieHeader, 'refresh_token'), response);
    } catch (error) {
      if (
        error instanceof UnauthorizedException &&
        !(error instanceof ConcurrentRefreshException)
      ) {
        await this.authService.logout(undefined, response);
      }

      throw error;
    }
  }

  @ApiBearerAuth('bearer-auth')
  @Get('me')
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  @ApiBearerAuth('bearer-auth')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('change-password')
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<{ message: string; success: boolean }> {
    return this.authService.changePassword(user.id, dto);
  }

  @ApiBearerAuth('bearer-auth')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('avatar')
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
  uploadAvatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: UploadedAvatarFile | undefined,
  ): Promise<{ avatarUrl: string; message: string; success: boolean }> {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn hình ảnh để tải lên.');
    }
    return this.authService.uploadAvatar(user.id, file);
  }

  @Public()
  @Get('avatar/:userId')
  async getAvatar(
    @Param('userId') userId: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { mimeType, stream } = await this.authService.getAvatarStream(userId);
    response.setHeader('Content-Type', mimeType);
    response.setHeader('Cache-Control', 'public, max-age=86400');
    return new StreamableFile(stream);
  }

  @Public()
  @Post('logout')
  logout(
    @Headers('cookie') cookieHeader: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<null> {
    return this.authService.logout(readCookie(cookieHeader, 'refresh_token'), response);
  }

  @Public()
  @Post('register')
  register(): never {
    throw new GoneException(
      'Đăng ký công khai tạm thời bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.',
    );
  }
}
