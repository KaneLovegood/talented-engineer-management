import { ValidatorConstraint, type ValidatorConstraintInterface } from 'class-validator';

export const COMPONENT_COLOR_SOURCES = {
  buttonBackground: 'primary',
  buttonHover: 'primaryHover',
  buttonBorder: 'primary',
  secondaryHover: 'secondary',
  secondaryBorder: 'secondary',
  sidebarBackground: 'surfaceMuted',
  sidebarText: 'textMuted',
  sidebarHeading: 'primary',
  sidebarActiveBackground: 'primarySoft',
  sidebarActiveText: 'primary',
  sidebarHover: 'surfaceMuted',
  headingColor: 'primary',
  linkColor: 'primary',
} as const;

export const APPEARANCE_COLOR_KEYS = [
  'primary',
  'primaryForeground',
  'primaryHover',
  'primarySoft',
  'secondary',
  'secondaryForeground',
  'background',
  'surface',
  'surfaceMuted',
  'text',
  'textMuted',
  'border',
  'tableHeader',
  'tableHeaderText',
  'tableRowHover',
  'toastSuccessBackground',
  'toastSuccessText',
  'toastSuccessBorder',
  'toastInfoBackground',
  'toastInfoText',
  'toastInfoBorder',
  'toastWarningBackground',
  'toastWarningText',
  'toastWarningBorder',
  'toastErrorBackground',
  'toastErrorText',
  'toastErrorBorder',
] as const;

export const APPEARANCE_THEME_KEYS = new Set<string>([
  ...APPEARANCE_COLOR_KEYS,
  ...Object.keys(COMPONENT_COLOR_SOURCES),
  'fontFamily',
  'baseFontSize',
]);

const isSupportedFontFamily = (value: unknown) =>
  typeof value === 'string' && value.length <= 80 && /^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(value);

export function isValidAppearanceTheme(value: unknown): value is Record<string, string | number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const theme = value as Record<string, unknown>;
  return (
    APPEARANCE_COLOR_KEYS.every(
      (key) => typeof theme[key] === 'string' && /^#[\da-f]{6}$/i.test(theme[key] as string),
    ) &&
    Object.keys(COMPONENT_COLOR_SOURCES).every(
      (key) =>
        theme[key] === undefined ||
        (typeof theme[key] === 'string' && /^#[\da-f]{6}$/i.test(theme[key] as string)),
    ) &&
    isSupportedFontFamily(theme.fontFamily) &&
    typeof theme.baseFontSize === 'number' &&
    theme.baseFontSize >= 12 &&
    theme.baseFontSize <= 20 &&
    Object.keys(theme).every((key) => APPEARANCE_THEME_KEYS.has(key))
  );
}

@ValidatorConstraint({ name: 'isAppearanceTheme', async: false })
export class IsAppearanceThemeConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    return isValidAppearanceTheme(value);
  }

  defaultMessage() {
    return 'Appearance contains invalid colors, font settings, or unsupported fields.';
  }
}
