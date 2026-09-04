import {
  Body,
  Controller,
  Get,
  GoneException,
  Headers,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';

import { RATE_LIMIT_POLICY } from '../config/rate-limit-policy';
import { ConcurrentRefreshException } from './auth.errors';
import { AuthService } from './auth.service';
import { type AuthUser, ROLE_CODES } from './auth.types';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { Roles } from './decorators/roles.decorator';
import { LoginDto } from './dto/login.dto';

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
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: RATE_LIMIT_POLICY.loginIp })
  @Post('login')
  login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: AuthUser }> {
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
  @Roles(...ROLE_CODES)
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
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
