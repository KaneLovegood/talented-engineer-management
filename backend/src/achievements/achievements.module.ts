import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AchievementsController } from './achievements.controller';
import { AchievementsService } from './achievements.service';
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

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AchievementTypeEntity.name, schema: AchievementTypeSchema },
      { name: StudentAchievementEntity.name, schema: StudentAchievementSchema },
      { name: FileEntity.name, schema: FileSchema },
      { name: AchievementFileEntity.name, schema: AchievementFileSchema },
      { name: AchievementHistoryEntity.name, schema: AchievementHistorySchema },
    ]),
  ],
  controllers: [AchievementsController],
  providers: [AchievementsService],
})
export class AchievementsModule {}
