import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';

import { NOTE_COLORS, type NoteColor } from '../user-workspace.types';

export class CreateNoteDto {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(200)
  title?: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  content!: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIn(NOTE_COLORS)
  color?: NoteColor;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean()
  isPinned?: boolean;
}

export class UpdateNoteDto {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(200)
  title?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  content?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIn(NOTE_COLORS)
  color?: NoteColor;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean()
  isPinned?: boolean;
}
