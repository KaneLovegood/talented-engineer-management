import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { SystemConfigModule } from '../system-config/system-config.module';
import { MailerService } from './mailer.service';

@Module({
  imports: [ConfigModule, SystemConfigModule],
  providers: [MailerService],
  exports: [MailerService],
})
export class MailerModule {}
