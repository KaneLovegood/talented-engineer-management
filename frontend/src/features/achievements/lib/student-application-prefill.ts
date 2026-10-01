import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';

export function applyEmptyFormDefaults(
  current: Partial<ApplicationFormData>,
  defaults: Partial<ApplicationFormData>,
): Partial<ApplicationFormData> {
  let merged: Partial<ApplicationFormData> | null = null;

  for (const [key, value] of Object.entries(defaults)) {
    if (key === 'commitmentAccepted' || value === undefined || value === null) {
      continue;
    }
    const typedKey = key as keyof ApplicationFormData;
    const existing = current[typedKey];
    const existingIsEmpty =
      existing === undefined ||
      existing === null ||
      (typeof existing === 'string' && !existing.trim());
    const defaultIsUsable = typeof value !== 'string' || value.trim().length > 0;
    if (existingIsEmpty && defaultIsUsable && existing !== value) {
      merged ??= { ...current };
      (merged as Record<string, unknown>)[key] = value;
    }
  }

  return merged ?? current;
}
