import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthModule } from '../auth/auth.module';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatDirectoryService } from './chat-directory.service';
import { ChatMessageEntity, ChatMessageSchema } from './chat-message.schema';
import { ChatStreamService } from './chat-stream.service';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: ChatMessageEntity.name, schema: ChatMessageSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
    ]),
  ],
  controllers: [ChatController],
  providers: [ChatService, ChatDirectoryService, ChatStreamService],
  exports: [ChatDirectoryService],
})
export class ChatModule {}
