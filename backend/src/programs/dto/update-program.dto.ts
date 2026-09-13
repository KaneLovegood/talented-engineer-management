import { PartialType, PickType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

import { CreateProgramDto } from './create-program.dto';

const uppercase = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class UpdateProgramDto extends PartialType(
  PickType(CreateProgramDto, [
    'code',
    'description',
    'name',
    'majorCode',
    'entryCohortCode',
  ] as const),
) {
  @Transform(uppercase)
  @IsOptional()
  @IsString()
  @Length(2, 30)
  facultyCode?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  talentedEngineerYear?: number;
}
