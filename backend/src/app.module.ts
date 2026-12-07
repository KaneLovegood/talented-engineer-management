import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';

import { AcademicUnitsModule } from './academic-units/academic-units.module';
import { AchievementsModule } from './achievements/achievements.module';
import { AiAssistantModule } from './ai-assistant/ai-assistant.module';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { AccessTokenGuard } from './auth/guards/access-token.guard';
import { CsrfGuard } from './auth/guards/csrf.guard';
import { PermissionsGuard } from './auth/guards/permissions.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { ChatModule } from './chat/chat.module';
import { ReferenceCacheModule } from './common/cache/reference-cache.module';
import { UserAwareThrottlerGuard } from './common/guards/user-aware-throttler.guard';
import { validateEnvironment } from './config/environment';
import { RATE_LIMIT_POLICY } from './config/rate-limit-policy';
import { CyclesModule } from './cycles/cycles.module';
import { DatabaseModule } from './database/database.module';
import { EnrollmentsModule } from './enrollments/enrollments.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ProgramClassesModule } from './program-classes/program-classes.module';
import { ProgramsModule } from './programs/programs.module';
import { RolesModule } from './roles/roles.module';
import { ScoringModule } from './scoring/scoring.module';
import { StorageModule } from './storage/storage.module';
import { SystemConfigModule } from './system-config/system-config.module';
import { TemplateLibraryModule } from './template-library/template-library.module';
import { UserWorkspaceModule } from './user-workspace/user-workspace.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        `.env.${process.env.NODE_ENV ?? 'development'}.local`,
        `.env.${process.env.NODE_ENV ?? 'development'}`,
        '.env.local',
        '.env',
      ],
      validate: validateEnvironment,
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ...RATE_LIMIT_POLICY.global,
      },
    ]),
    ScheduleModule.forRoot(),
    ReferenceCacheModule,
    DatabaseModule,
    AcademicUnitsModule,
    AuthModule,
    UsersModule,
    RolesModule,
    ScoringModule,
    AchievementsModule,
    EnrollmentsModule,
    CyclesModule,
    ProgramsModule,
    ProgramClassesModule,
    NotificationsModule,
    UserWorkspaceModule,
    ChatModule,
    AiAssistantModule,
    StorageModule,
    SystemConfigModule,
    TemplateLibraryModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: UserAwareThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: AccessTokenGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule {}
