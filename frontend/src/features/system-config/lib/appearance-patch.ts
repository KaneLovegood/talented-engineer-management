import type { AppearanceTheme } from '../types/appearance-theme.types';

export function appearancePatch(
  previous: AppearanceTheme,
  next: AppearanceTheme,
  replaceColors = false,
): Partial<AppearanceTheme> {
  return Object.fromEntries(
    Object.entries(next).filter(
      ([key, value]) =>
        (replaceColors && key !== 'fontFamily' && key !== 'baseFontSize') ||
        previous[key as keyof AppearanceTheme] !== value,
    ),
  );
}

export function retainWantedPatch(
  failed: Partial<AppearanceTheme>,
  latest: AppearanceTheme,
): Partial<AppearanceTheme> {
  return Object.fromEntries(
    Object.entries(failed).filter(([key, value]) => latest[key as keyof AppearanceTheme] === value),
  );
}
