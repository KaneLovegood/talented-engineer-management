import { IsObject } from 'class-validator';

export class UpdateRuleSetFormTemplateDto {
  @IsObject()
  applicationFormTemplate!: Record<string, unknown>;
}
