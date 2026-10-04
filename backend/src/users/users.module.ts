import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthModule } from '../auth/auth.module';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { RolePermissionEntity, RolePermissionSchema } from '../auth/schemas/role-permission.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProgramsModule } from '../programs/programs.module';
import { ScoringModule } from '../scoring/scoring.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [
    AuthModule,
    NotificationsModule,
    forwardRef(() => ProgramsModule),
    forwardRef(() => ScoringModule),
    MongooseModule.forFeature([
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: RolePermissionEntity.name, schema: RolePermissionSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
    ]),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
