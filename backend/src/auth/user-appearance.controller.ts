import { Body, Controller, Delete, Get, Patch, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsObject } from 'class-validator';

import type { AuthUser } from './auth.types';
import { CurrentUser } from './decorators/current-user.decorator';
import { UpdateUserAppearanceDto } from './dto/update-user-appearance.dto';
import { type UserAppearanceResponse, UserAppearanceService } from './user-appearance.service';

class PatchUserAppearanceDto {
  @IsObject()
  appearance!: Record<string, string | number>;
}

@ApiTags('Authentication')
@ApiBearerAuth('bearer-auth')
@Controller('auth/me/appearance')
export class UserAppearanceController {
  constructor(private readonly userAppearanceService: UserAppearanceService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy giao diện cá nhân của tài khoản hiện tại' })
  getMyAppearance(@CurrentUser() user: AuthUser): Promise<UserAppearanceResponse> {
    return this.userAppearanceService.getAppearance(user.id);
  }

  @Put()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Lưu giao diện cá nhân cho tài khoản hiện tại' })
  updateMyAppearance(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateUserAppearanceDto,
  ): Promise<UserAppearanceResponse> {
    return this.userAppearanceService.updateAppearance(user.id, dto.appearance);
  }

  @Delete()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Đặt lại giao diện cá nhân về mặc định hệ thống' })
  resetMyAppearance(@CurrentUser() user: AuthUser): Promise<UserAppearanceResponse> {
    return this.userAppearanceService.resetAppearance(user.id);
  }

  @Patch()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  patchMyAppearance(
    @CurrentUser() user: AuthUser,
    @Body() dto: PatchUserAppearanceDto,
  ): Promise<UserAppearanceResponse> {
    return this.userAppearanceService.patchAppearance(user.id, dto.appearance);
  }
}
