import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

import {
  TEMPLATE_LIBRARY_TYPES,
  TEMPLATE_PUBLICATION_SCOPES,
  type TemplateLibraryType,
  type TemplatePublicationScope,
} from '../schemas/template-library.schema';

export class TemplateScopeDto {
  @IsIn(TEMPLATE_PUBLICATION_SCOPES)
  publicationScope!: TemplatePublicationScope;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  facultyCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  majorCode?: string;
}

export class CreateTemplateLibraryDto extends TemplateScopeDto {
  @IsIn(TEMPLATE_LIBRARY_TYPES)
  templateType!: TemplateLibraryType;

  @IsString()
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsObject()
  content!: Record<string, unknown>;
}

export class UpdateTemplateLibraryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsObject()
  content?: Record<string, unknown>;

  @IsOptional()
  @IsIn([true, false])
  isActive?: boolean;
}

export class CopyTemplateLibraryDto extends TemplateScopeDto {
  @IsString()
  @MaxLength(200)
  name!: string;
}
