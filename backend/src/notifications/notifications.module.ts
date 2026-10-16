import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ApplicationEntity, ApplicationSchema } from '../achievements/schemas/application.schema';
import {
  EvaluationCycleEntity,
  EvaluationCycleSchema,
} from '../achievements/schemas/program-cycle.schema';
import { AuthModule } from '../auth/auth.module';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { MajorEntity, MajorSchema } from '../programs/schemas/major.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import { SystemConfigModule } from '../system-config/system-config.module';
import { MailerService } from './mailer.service';
import { NotificationEntity, NotificationSchema } from './notification.schema';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [
    AuthModule,
    SystemConfigModule,
    MongooseModule.forFeature([
      { name: NotificationEntity.name, schema: NotificationSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: MajorEntity.name, schema: MajorSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      {
        name: ProgramEnrollmentEntity.name,
        schema: ProgramEnrollmentSchema,
      },
    ]),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, MailerService],
  exports: [NotificationsService, MailerService],
})
export class NotificationsModule {}
