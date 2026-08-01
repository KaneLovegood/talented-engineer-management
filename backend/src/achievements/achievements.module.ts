import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  CriteriaProfileEntity,
  CriteriaProfileSchema,
} from '../programs/schemas/criteria-profile.schema';

import { AchievementsController } from './achievements.controller';
import { AchievementsService } from './achievements.service';
import { StudentApplicationsController } from './student-applications.controller';
import {
  AchievementFileEntity,
  AchievementFileSchema,
} from './schemas/achievement-file.schema';
import {
  AchievementHistoryEntity,
  AchievementHistorySchema,
} from './schemas/achievement-history.schema';
import {
  AchievementTypeEntity,
  AchievementTypeSchema,
} from './schemas/achievement-type.schema';
import { FileEntity, FileSchema } from './schemas/file.schema';
import {
  StudentAchievementEntity,
  StudentAchievementSchema,
} from './schemas/student-achievement.schema';
import {
  ApplicationAchievementEntity,
  ApplicationAchievementSchema,
} from './schemas/application-achievement.schema';
import { ApplicationEntity, ApplicationSchema } from './schemas/application.schema';
import { EvaluationCycleEntity, EvaluationCycleSchema } from './schemas/evaluation-cycle.schema';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { NotificationEntity, NotificationSchema } from './schemas/notification.schema';
import { ReviewerReviewsController } from './reviewer-reviews.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AchievementTypeEntity.name, schema: AchievementTypeSchema },
      { name: StudentAchievementEntity.name, schema: StudentAchievementSchema },
      { name: FileEntity.name, schema: FileSchema },
      { name: AchievementFileEntity.name, schema: AchievementFileSchema },
      { name: AchievementHistoryEntity.name, schema: AchievementHistorySchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: ApplicationAchievementEntity.name, schema: ApplicationAchievementSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: CriteriaProfileEntity.name, schema: CriteriaProfileSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: NotificationEntity.name, schema: NotificationSchema },
    ]),
  ],
  controllers: [
    AchievementsController,
    StudentApplicationsController,
    ReviewerReviewsController,
  ],
  providers: [AchievementsService],
})
export class AchievementsModule {}
