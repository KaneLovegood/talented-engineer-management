import { IsArray, IsBoolean, IsInt, IsOptional, IsUUID, Min } from 'class-validator';

/**
 * Payload nộp hồ sơ (lần đầu và nộp lại). Các ID trong `resubmitAchievementIds`
 * phải thuộc hồ sơ; server không tin danh sách ảnh hưởng do client tính mà tự
 * diff bằng fingerprint.
 */
export class SubmitApplicationDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  expectedDraftRevision?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  expectedSubmissionRevision?: number;

  @IsOptional()
  @IsArray()
  @IsUUID('7', { each: true })
  resubmitAchievementIds?: string[];

  @IsOptional()
  @IsBoolean()
  acknowledgeInvalidation?: boolean;
}
