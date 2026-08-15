import { IsString, IsUUID, MaxLength } from 'class-validator';

export class UploadEvidenceDto {
  @IsUUID()
  achievementId!: string;

  @IsString()
  @MaxLength(100)
  documentType!: string;
}
