import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID, ValidateNested } from 'class-validator';

import { CreateAchievementDto } from '../dto/create-achievement.dto';

export class ConfirmAiJobDto extends CreateAchievementDto {}

export class ConfirmAiBatchItemDto {
  @IsUUID('7')
  jobId!: string;

  @ValidateNested()
  @Type(() => ConfirmAiJobDto)
  achievement!: ConfirmAiJobDto;
}

export class ConfirmAiBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => ConfirmAiBatchItemDto)
  items!: ConfirmAiBatchItemDto[];
}
