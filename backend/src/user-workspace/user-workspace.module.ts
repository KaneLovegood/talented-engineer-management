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
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import { CalendarController } from './controllers/calendar.controller';
import { ContactsController } from './controllers/contacts.controller';
import { NotesController } from './controllers/notes.controller';
import { TasksController } from './controllers/tasks.controller';
import { UserContactEntity, UserContactSchema } from './schemas/user-contact.schema';
import { UserEventEntity, UserEventSchema } from './schemas/user-event.schema';
import { UserNoteEntity, UserNoteSchema } from './schemas/user-note.schema';
import { UserTaskEntity, UserTaskSchema } from './schemas/user-task.schema';
import { CalendarService } from './services/calendar.service';
import { ContactsService } from './services/contacts.service';
import { NotesService } from './services/notes.service';
import { TasksService } from './services/tasks.service';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: UserNoteEntity.name, schema: UserNoteSchema },
      { name: UserTaskEntity.name, schema: UserTaskSchema },
      { name: UserEventEntity.name, schema: UserEventSchema },
      { name: UserContactEntity.name, schema: UserContactSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
    ]),
  ],
  controllers: [NotesController, TasksController, CalendarController, ContactsController],
  providers: [NotesService, TasksService, CalendarService, ContactsService],
})
export class UserWorkspaceModule {}
