import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthModule } from '../auth/auth.module';
import { SystemConfigEntity, SystemConfigSchema } from './schemas/system-config.schema';
import { SystemConfigController } from './system-config.controller';
import { SystemConfigService } from './system-config.service';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([{ name: SystemConfigEntity.name, schema: SystemConfigSchema }]),
  ],
  controllers: [SystemConfigController],
  providers: [SystemConfigService],
  exports: [SystemConfigService],
})
export class SystemConfigModule {}
