import { IsDateString } from 'class-validator';

export class PublishVersionDto {
  @IsDateString()
  expectedUpdatedAt!: string;
}
