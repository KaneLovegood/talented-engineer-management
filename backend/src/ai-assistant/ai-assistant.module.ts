import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AchievementsModule } from '../achievements/achievements.module';
import { AuthModule } from '../auth/auth.module';
import { RoleEntity, RoleSchema } from '../auth/schemas/role.schema';
import { ChatModule } from '../chat/chat.module';
import { CyclesModule } from '../cycles/cycles.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProgramClassesModule } from '../program-classes/program-classes.module';
import { ProgramsModule } from '../programs/programs.module';
import { ScoringModule } from '../scoring/scoring.module';
import { SystemConfigModule } from '../system-config/system-config.module';
import { UserWorkspaceModule } from '../user-workspace/user-workspace.module';
import { AiAdminOpsService } from './ai-admin-ops.service';
import { AiAgentToolsService } from './ai-agent-tools.service';
import { AiAssistantController } from './ai-assistant.controller';
import { AiAssistantService } from './ai-assistant.service';
import { AiCacheService } from './ai-cache.service';
import { AiKnowledgeBaseService } from './ai-knowledge-base.service';
import { AiLocalFallbackService } from './ai-local-fallback.service';
import { AiProviderClient } from './ai-provider.client';
import { AiRagStoreService } from './ai-rag-store.service';
import { AiWarmupService } from './ai-warmup.service';
import { AiChatMessageEntity, AiChatMessageSchema } from './schemas/ai-chat-message.schema';
import { AiRagChunkEntity, AiRagChunkSchema } from './schemas/ai-rag-chunk.schema';

@Module({
  controllers: [AiAssistantController],
  imports: [
    AuthModule,
    SystemConfigModule,
    AchievementsModule,
    ProgramsModule,
    CyclesModule,
    ProgramClassesModule,
    ScoringModule,
    UserWorkspaceModule,
    ChatModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: AiRagChunkEntity.name, schema: AiRagChunkSchema },
      { name: AiChatMessageEntity.name, schema: AiChatMessageSchema },
      { name: RoleEntity.name, schema: RoleSchema },
    ]),
  ],
  providers: [
    AiRagStoreService,
    AiCacheService,
    AiKnowledgeBaseService,
    AiAgentToolsService,
    AiProviderClient,
    AiLocalFallbackService,
    AiAssistantService,
    AiAdminOpsService,
    AiWarmupService,
  ],
})
export class AiAssistantModule {}
