import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class ListProgramsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  facultyCode?: string;

  @IsOptional()
  @IsString()
  majorCode?: string;

  @IsOptional()
  @IsString()
  status?: string;

  /** @deprecated Use `entryCohortCode` instead. Kept for backward compatibility. */
  @IsOptional()
  @IsString()
  cohort?: string;

  /** @deprecated Use `entryYear` instead. Kept for backward compatibility. */
  @IsOptional()
  @IsString()
  year?: string;

  /** Canonical filter for the program entry cohort code (e.g. `K18`). Alias of legacy `cohort`. */
  @IsOptional()
  @IsString()
  entryCohortCode?: string;

  /** Canonical filter for the program entry year (e.g. `2022`). Alias of legacy `year`. */
  @IsOptional()
  @IsString()
  entryYear?: string;
}
