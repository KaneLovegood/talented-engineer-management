import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { UpdateSystemConfigDto } from './dto/update-system-config.dto';
import { SystemConfigService } from './system-config.service';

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
}
