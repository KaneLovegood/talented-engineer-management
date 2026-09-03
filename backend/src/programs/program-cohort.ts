export const ENTRY_COHORT_CODE_PATTERN = /^K([1-9][0-9]*)$/;

export function parseEntryCohortCode(value: string) {
  const entryCohortCode = value.trim().toUpperCase();
  const match = ENTRY_COHORT_CODE_PATTERN.exec(entryCohortCode);
  if (!match) {
    throw new Error('ENTRY_COHORT_CODE_INVALID');
  }

  const entryYear = 2004 + Number(match[1]);
  if (!Number.isSafeInteger(entryYear)) {
    throw new Error('ENTRY_COHORT_CODE_INVALID');
  }

  return {
    entryCohortCode,
    entryYear,
  };
}
