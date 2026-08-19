import { Type } from 'class-transformer';
import {
  Allow,
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class EnqueueExtractionDto {
  @IsUUID('7')
  fileId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  idempotencyKey!: string;

  @IsInt()
  @Min(-100)
  @Max(100)
  @IsOptional()
  priority?: number;
}

export class AcquireExtractionJobDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  workerId!: string;
}

export class LeaseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  workerId!: string;

  @IsUUID()
  leaseToken!: string;
}

export class RelativeBBoxDto {
  @IsInt()
  @Min(1)
  page!: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  ymin!: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  xmin!: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  ymax!: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  xmax!: number;
}

export class ExtractionProvenanceDto {
  @IsArray()
  @IsOptional()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  chunkIds?: string[];

  @IsInt()
  @Min(1)
  sourcePage!: number;

  @IsString()
  @MaxLength(2_000)
  sourceText!: string;

  @IsIn(['REGEX', 'OCR', 'NATIVE_PDF', 'LAYOUT_PRIMITIVE'])
  method!: 'REGEX' | 'OCR' | 'NATIVE_PDF' | 'LAYOUT_PRIMITIVE';

  @IsOptional()
  @ValidateNested()
  @Type(() => RelativeBBoxDto)
  bbox?: RelativeBBoxDto;

  @IsOptional()
  @IsString()
  primitive?: string;

  @IsOptional()
  @IsString()
  anchor?: string;
}

export class ExtractedFieldDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  key!: string;

  @Allow()
  extractedValue!: unknown | null;

  @IsNumber()
  @Min(0)
  @Max(1)
  qualityScore!: number;

  @IsIn(['HIGH', 'MEDIUM', 'LOW'])
  confidenceLevel!: 'HIGH' | 'MEDIUM' | 'LOW';

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ExtractionProvenanceDto)
  provenance!: ExtractionProvenanceDto[];
}

export class ManifestDto {
  @IsString()
  @IsNotEmpty()
  inputSha256!: string;

  @IsString()
  @IsNotEmpty()
  catalogSnapshotId!: string;

  @IsOptional()
  @IsString()
  workerImageDigest?: string;

  @IsOptional()
  @IsString()
  pythonVersion?: string;

  @IsOptional()
  @IsString()
  ocrEngine?: string;

  @IsOptional()
  @IsString()
  ocrModelHash?: string;

  @IsOptional()
  @IsString()
  nativeParserEngine?: string;
}

export class ClassificationCandidateDto {
  @IsString()
  definitionId!: string;

  @IsOptional()
  @IsString()
  achievementTypeId?: string;

  @IsNumber()
  score!: number;
}

export class OcrPageOutputDto {
  @IsInt()
  @Min(1)
  page!: number;

  @IsString()
  @MaxLength(20_000)
  text!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  averageConfidence?: number | null;

  @IsInt()
  @Min(0)
  discardedLineCount!: number;

  @IsBoolean()
  truncated!: boolean;
}

export class OcrOutputDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OcrPageOutputDto)
  pages!: OcrPageOutputDto[];

  @IsBoolean()
  truncated!: boolean;
}

export class CompleteExtractionJobDto extends LeaseDto {
  @IsIn(['COMPLETED', 'NEEDS_REVIEW'])
  finalStatus!: 'COMPLETED' | 'NEEDS_REVIEW';

  @IsIn(['MATCH', 'UNKNOWN', 'AMBIGUOUS', 'UNSUPPORTED'])
  classificationResult!: 'MATCH' | 'UNKNOWN' | 'AMBIGUOUS' | 'UNSUPPORTED';

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ClassificationCandidateDto)
  candidates!: ClassificationCandidateDto[];

  @IsOptional()
  @IsString()
  selectedDefinitionId?: string;

  @IsOptional()
  @IsInt()
  selectedDefinitionVersion?: number;

  @IsOptional()
  @IsString()
  selectedAchievementTypeId?: string;

  @IsOptional()
  @IsString()
  definitionHash?: string;

  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ExtractedFieldDto)
  fields!: ExtractedFieldDto[];

  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  warnings!: string[];

  @IsNumber()
  @Min(0)
  @Max(1)
  @IsOptional()
  overallConfidence?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => OcrOutputDto)
  ocrOutput?: OcrOutputDto;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  pipelineVersion!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ManifestDto)
  manifest?: ManifestDto;
}

export class FailExtractionJobDto extends LeaseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  code!: string;

  @IsIn(['TRANSIENT', 'PERMANENT', 'REVIEW_REQUIRED', 'SECURITY', 'SYSTEM'])
  category!: 'TRANSIENT' | 'PERMANENT' | 'REVIEW_REQUIRED' | 'SECURITY' | 'SYSTEM';

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  safeMessage!: string;

  @IsOptional()
  retryable?: boolean;
}

export class ConfirmExtractionFieldDto {
  @Allow()
  confirmedValue!: unknown | null;

  @IsIn(['ACCEPTED', 'EDITED', 'REJECTED'])
  status!: 'ACCEPTED' | 'EDITED' | 'REJECTED';
}

export class FieldCorrectionDto {
  @IsString()
  fieldKey!: string;

  @Allow()
  originalValue!: unknown | null;

  @Allow()
  correctedValue!: unknown | null;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class SubmitVerificationRevisionDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldCorrectionDto)
  corrections!: FieldCorrectionDto[];

  @IsOptional()
  @IsString()
  notes?: string;
}
