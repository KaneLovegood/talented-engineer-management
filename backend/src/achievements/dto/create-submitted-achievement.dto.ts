import { IsUUID } from 'class-validator';

import { CreateAchievementDto } from './create-achievement.dto';

export class CreateSubmittedAchievementDto extends CreateAchievementDto {
  @IsUUID('7')
  attachmentId!: string;
}
