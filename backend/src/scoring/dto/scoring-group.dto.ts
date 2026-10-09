import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';

export class TierRuleDto {
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) min?: number;
  @IsOptional() @IsBoolean() minInclusive?: boolean;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) max?: number;
  @IsOptional() @IsBoolean() maxInclusive?: boolean;
  @IsOptional() @IsString() optionValue?: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) score!: number;
  @IsOptional() @IsString() mode?: string;
}

export class LinearRuleDto {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) threshold!: number;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) baseScore!: number;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) unitSize!: number;
  /**
   * @deprecated Legacy alias, use `scorePerUnit`.
   */
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) pointsPerUnit?: number;
  /** Canonical alias of `pointsPerUnit`. */
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) scorePerUnit?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) cap?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) bonusThreshold?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) bonusScore?: number;
}

export class MatrixAxisDto {
  @IsOptional() @IsString() optionValue?: string;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) min?: number;
  @IsOptional() @IsBoolean() minInclusive?: boolean;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) max?: number;
  @IsOptional() @IsBoolean() maxInclusive?: boolean;
}

export class MatrixCellDto {
  @ValidateNested() @Type(() => MatrixAxisDto) row!: MatrixAxisDto;
  @ValidateNested() @Type(() => MatrixAxisDto) column!: MatrixAxisDto;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) score!: number;
}

export class ScoringGroupDto {
  @IsString() @Matches(/^[A-Za-z0-9_-]+$/) id!: string;
  @IsOptional() @IsString() label?: string;
  @IsIn(['TIERS', 'LINEAR', 'MATRIX']) method!: 'TIERS' | 'LINEAR' | 'MATRIX';
  @IsString() @Matches(/^[A-Za-z][A-Za-z0-9_]*$/) fieldKey!: string;
  @IsOptional() @IsString() @Matches(/^[A-Za-z][A-Za-z0-9_]*$/) secondaryFieldKey?: string | null;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => TierRuleDto)
  tiers?: TierRuleDto[];
  @IsOptional() @ValidateNested() @Type(() => LinearRuleDto) linear?: LinearRuleDto | null;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => MatrixCellDto)
  matrix?: MatrixCellDto[];
  @IsOptional() @IsBoolean() disqualifyIfUnmatched?: boolean;
}
