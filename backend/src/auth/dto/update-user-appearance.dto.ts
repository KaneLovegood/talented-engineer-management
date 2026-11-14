import { IsObject, Validate } from 'class-validator';

import { IsAppearanceThemeConstraint } from '../../system-config/appearance-theme.validator';

export class UpdateUserAppearanceDto {
  @IsObject()
  @Validate(IsAppearanceThemeConstraint)
  appearance!: Record<string, string | number>;
}
