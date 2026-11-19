import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AchievementsModule } from '../achievements/achievements.module';
import { AuthModule } from '../auth/auth.module';
import { ChatModule } from '../chat/chat.module';
import { CyclesModule } from '../cycles/cycles.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProgramClassesModule } from '../program-classes/program-classes.module';
import { ProgramsModule } from '../programs/programs.module';
import { SystemConfigModule } from '../system-config/system-config.module';
import { AiAgentToolsService } from './ai-agent-tools.service';
import { AiAssistantController } from './ai-assistant.controller';
import { AiAssistantService } from './ai-assistant.service';
import { AiKnowledgeBaseService } from './ai-knowledge-base.service';
import { AiLocalFallbackService } from './ai-local-fallback.service';
import { AiProviderClient } from './ai-provider.client';
import { AiChatMessageEntity, AiChatMessageSchema } from './schemas/ai-chat-message.schema';

@Module({
  controllers: [AiAssistantController],
  imports: [
    AuthModule,
    SystemConfigModule,
    AchievementsModule,
    ProgramsModule,
    CyclesModule,
    ProgramClassesModule,
    ChatModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: AiChatMessageEntity.name, schema: AiChatMessageSchema },
    ]),
  ],
  providers: [
    AiKnowledgeBaseService,
    AiAgentToolsService,
    AiProviderClient,
    AiLocalFallbackService,
    AiAssistantService,
  ],
})
export class AiAssistantModule {}
