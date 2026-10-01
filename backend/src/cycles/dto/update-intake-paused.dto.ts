import { IsBoolean } from 'class-validator';

export class UpdateIntakePausedDto {
  @IsBoolean()
  intakePaused!: boolean;
}
